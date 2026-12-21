import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  createUserSession,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "محاولات دخول كتير، استنى شوية وجرب تاني" },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات الدخول غير صحيحة" },
        { status: 400 }
      );
    }

    const { identifier, password, deviceFingerprint, deviceName, platform, osVersion, appVersion } =
      parsed.data;
    const normalized = identifier.trim().toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalized }, { phone: identifier.trim() }],
      },
      include: {
        teacher: {
          include: {
            tenant: true,
            profile: true,
            subscriptions: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { package: true },
            },
            licenses: {
              where: { status: "ACTIVE" },
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
        },
        assistant: {
          include: {
            teacher: {
              include: {
                tenant: true,
                profile: true,
                subscriptions: {
                  orderBy: { createdAt: "desc" },
                  take: 1,
                  include: { package: true },
                },
                licenses: {
                  where: { status: "ACTIVE" },
                  orderBy: { createdAt: "desc" },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "البريد الإلكتروني أو رقم الموبايل أو كلمة المرور غلط" },
        { status: 401 }
      );
    }

    const validPassword = await verifyPassword(password, user.passwordHash);
    if (!validPassword) {
      await logAudit({
        actorUserId: user.id,
        tenantId: user.teacher?.tenantId ?? null,
        action: "LOGIN_FAILED_PASSWORD",
        entityType: "User",
        entityId: user.id,
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
      });
      return NextResponse.json(
        { error: "البريد الإلكتروني أو رقم الموبايل أو كلمة المرور غلط" },
        { status: 401 }
      );
    }

    // Super Admin login flow
    if (user.role === "SUPER_ADMIN") {
      if (!user.isActive) {
        return NextResponse.json(
          { error: "حساب الإدارة ده غير مفعل" },
          { status: 403 }
        );
      }

      const session = await createUserSession({
        userId: user.id,
        role: user.role,
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
      });
      await setSessionCookie(session.token, session.expiresAt);
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
      await logAudit({
        actorUserId: user.id,
        action: "ADMIN_LOGIN",
        entityType: "User",
        entityId: user.id,
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
      });

      return NextResponse.json({
        ok: true,
        role: "SUPER_ADMIN",
        redirectTo: "/admin",
        token: session.token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
        },
      });
    }

    // Teacher & Assistant login flow — strictly enforce server-side approval & suspension gates
    if (user.role === "ASSISTANT" && (!user.assistant || !user.assistant.isActive)) {
      return NextResponse.json(
        { error: "حساب المساعد ده موقوف حالياً من المدرس" },
        { status: 403 }
      );
    }

    const teacher = user.teacher ?? user.assistant?.teacher ?? null;
    if (!teacher) {
      return NextResponse.json(
        { error: "بيانات الحساب غير مكتملة" },
        { status: 403 }
      );
    }

    if (!user.isActive || teacher.status === "SUSPENDED" || teacher.tenant.status === "SUSPENDED") {
      await logAudit({
        actorUserId: user.id,
        tenantId: teacher.tenantId,
        action: "LOGIN_BLOCKED_SUSPENDED",
        entityType: "Teacher",
        entityId: teacher.id,
        ipAddress: ip,
      });
      return NextResponse.json(
        {
          error: teacher.suspensionReason
            ? `حسابك موقوف من إدارة RWN Tech: ${teacher.suspensionReason}`
            : "حسابك موقوف حالياً من إدارة RWN Tech. تواصل مع الدعم الفني للمساعدة.",
          code: "ACCOUNT_SUSPENDED",
          status: "SUSPENDED",
        },
        { status: 403 }
      );
    }

    if (teacher.status === "PENDING_APPROVAL") {
      return NextResponse.json(
        {
          error: "حسابك مستني موافقة إدارة RWN Tech",
          code: "PENDING_APPROVAL",
          status: "PENDING_APPROVAL",
        },
        { status: 403 }
      );
    }

    if (teacher.status === "NEEDS_INFORMATION") {
      return NextResponse.json(
        {
          error: "إدارة RWN Tech طالبة منك استكمال بيانات إضافية قبل قبول حسابك",
          code: "NEEDS_INFORMATION",
          status: "NEEDS_INFORMATION",
          infoRequestMessage: teacher.infoRequestMessage,
          canResubmit: true,
        },
        { status: 403 }
      );
    }

    if (teacher.status === "REJECTED") {
      return NextResponse.json(
        {
          error: teacher.rejectionReason
            ? `تم رفض طلب تسجيلك: ${teacher.rejectionReason}`
            : "تم رفض طلب تسجيلك من إدارة RWN Tech.",
          code: "ACCOUNT_REJECTED",
          status: "REJECTED",
          rejectionReason: teacher.rejectionReason,
          canResubmit: teacher.allowResubmission,
        },
        { status: 403 }
      );
    }

    if (teacher.status !== "APPROVED" || teacher.tenant.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "حسابك غير مفعل حالياً", code: "ACCOUNT_INACTIVE" },
        { status: 403 }
      );
    }

    const latestSub = teacher.subscriptions[0];
    if (!latestSub || latestSub.status !== "ACTIVE" || latestSub.expiresAt <= new Date()) {
      return NextResponse.json(
        {
          error: "اشتراكك انتهى أو غير مفعل حالياً. تواصل مع إدارة RWN Tech لتجديد الباقة.",
          code: "SUBSCRIPTION_EXPIRED",
        },
        { status: 403 }
      );
    }

    // Device registration & limit check
    let boundDeviceId: string | null = null;
    if (deviceFingerprint) {
      const existingDevice = await prisma.device.findUnique({
        where: {
          teacherId_deviceFingerprint: {
            teacherId: teacher.id,
            deviceFingerprint,
          },
        },
      });

      if (existingDevice) {
        if (existingDevice.status !== "ACTIVE") {
          return NextResponse.json(
            {
              error:
                existingDevice.status === "BLOCKED"
                  ? "الجهاز ده محظور من إدارة RWN Tech"
                  : "تم إلغاء تفعيل الجهاز ده من إدارة RWN Tech",
              code: "DEVICE_BLOCKED",
            },
            { status: 403 }
          );
        }
        boundDeviceId = existingDevice.id;
        // Update device lastSeenAt in parallel with session creation below
        void prisma.device
          .update({
            where: { id: existingDevice.id },
            data: {
              lastSeenAt: new Date(),
              osVersion: osVersion ?? existingDevice.osVersion,
              appVersion: appVersion ?? existingDevice.appVersion,
            },
          })
          .catch(() => {});
      } else {
        const activeDeviceCount = await prisma.device.count({
          where: { teacherId: teacher.id, status: "ACTIVE" },
        });
        if (activeDeviceCount >= latestSub.maxDevices) {
          return NextResponse.json(
            {
              error: `وصلت للحد الأقصى للأجهزة المسموحة (${latestSub.maxDevices}). تواصل مع إدارة RWN Tech لترقية الباقة أو استبدال جهاز.`,
              code: "DEVICE_LIMIT_EXCEEDED",
            },
            { status: 403 }
          );
        }
        const createdDevice = await prisma.device.create({
          data: {
            tenantId: teacher.tenantId,
            teacherId: teacher.id,
            licenseId: teacher.licenses[0]?.id ?? null,
            deviceFingerprint,
            deviceName: deviceName || (platform === "WINDOWS_DESKTOP" ? "جهاز ويندوز" : "متصفح ويب"),
            platform: platform || "WEB",
            osVersion: osVersion || null,
            appVersion: appVersion || null,
            status: "ACTIVE",
          },
        });
        boundDeviceId = createdDevice.id;
      }
    }

    const [session] = await Promise.all([
      createUserSession({
        userId: user.id,
        role: user.role,
        tenantId: teacher.tenantId,
        deviceId: boundDeviceId,
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      logAudit({
        actorUserId: user.id,
        tenantId: teacher.tenantId,
        action: "TEACHER_LOGIN",
        entityType: "Teacher",
        entityId: teacher.id,
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
        details: { deviceId: boundDeviceId, platform: platform || "WEB" },
      }),
    ]);
    await setSessionCookie(session.token, session.expiresAt);

    return NextResponse.json({
      ok: true,
      role: "TEACHER",
      redirectTo: "/dashboard",
      token: session.token,
      deviceId: boundDeviceId,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
      teacher: {
        id: teacher.id,
        tenantId: teacher.tenantId,
        centerName: teacher.profile?.centerName,
        avatarUrl: teacher.profile?.avatarUrl,
        packageCode: latestSub.package.code,
        packageNameAr: latestSub.package.nameAr,
      },
    });
  } catch (error) {
    console.error("[auth/login POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء تسجيل الدخول، جرب تاني" },
      { status: 500 }
    );
  }
}
