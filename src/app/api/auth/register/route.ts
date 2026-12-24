import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  createUserSession,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { createNotification, logAudit, notifyAllSuperAdmins } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateLicenseKey, generateTenantSlug } from "@/lib/utils";
import { registerTeacherSchema } from "@/lib/validations";
import { verifyUploadToken } from "@/lib/server-secret";
import {
  FOUNDER_DURATION_MS,
  FOUNDER_LIMIT,
  FOUNDER_NOTE,
} from "@/lib/founder";

export const FREE_TRIAL_DAYS = 3;

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "تم إرسال طلبات تسجيل كتير من نفس الجهاز. جرب تاني بعد شوية." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerTeacherSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message || "البيانات المدخلة غير صحيحة",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const uploadToken =
      typeof body.avatarUploadToken === "string" ? body.avatarUploadToken : null;

    // Check existing email or phone
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: data.email }, { phone: data.phone }],
      },
      select: { email: true, phone: true },
    });

    if (existingUser) {
      if (existingUser.email === data.email) {
        return NextResponse.json(
          { error: "البريد الإلكتروني ده مسجل قبل كده" },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "رقم الموبايل ده مسجل قبل كده" },
        { status: 409 }
      );
    }

    // Verify uploaded profile picture if attached
    let resolvedAvatarFileId: string | null = null;
    let resolvedAvatarUrl: string | null = null;

    if (data.avatarFileId) {
      const file = await prisma.uploadedFile.findUnique({
        where: { id: data.avatarFileId },
      });
      if (
        !file ||
        file.isDeleted ||
        file.ownerUserId !== null ||
        file.category !== "TEACHER_AVATAR" ||
        !(await verifyUploadToken(file.id, uploadToken))
      ) {
        return NextResponse.json(
          { error: "الصورة الشخصية غير صالحة، ارفع الصورة تاني" },
          { status: 400 }
        );
      }
      resolvedAvatarFileId = file.id;
      resolvedAvatarUrl = file.blobUrl.startsWith("https://")
        ? file.access === "PRIVATE"
          ? `/api/files/${file.id}`
          : file.blobUrl
        : `/api/files/${file.id}`;
    }

    const passwordHash = await hashPassword(data.password);
    const tenantSlug = generateTenantSlug(data.centerName);

    // Fetch BASIC package (fallback to first active package) — first 100 teachers get it free permanently!
    const basicPackage =
      (await prisma.package.findUnique({ where: { code: "BASIC" } })) ||
      (await prisma.package.findFirst({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }));

    const startsAt = new Date();
    const founderExpiresAt = new Date(startsAt.getTime() + FOUNDER_DURATION_MS);

    const created = await prisma.$transaction(async (tx) => {
      const existingTeachersCount = await tx.teacher.count();
      const qualifiesForFreeFounder = existingTeachersCount < FOUNDER_LIMIT;
      const seatNumber = existingTeachersCount + 1;

      const user = await tx.user.create({
        data: {
          email: data.email,
          phone: data.phone,
          fullName: data.fullName,
          passwordHash,
          role: "TEACHER",
          isActive: true,
        },
      });

      const tenant = await tx.tenant.create({
        data: {
          name: data.centerName,
          slug: tenantSlug,
          status: qualifiesForFreeFounder ? "ACTIVE" : "PENDING",
        },
      });

      const teacher = await tx.teacher.create({
        data: {
          userId: user.id,
          tenantId: tenant.id,
          status: qualifiesForFreeFounder ? "APPROVED" : "PENDING_APPROVAL",
          approvedAt: qualifiesForFreeFounder ? startsAt : null,
          allowResubmission: true,
        },
      });

      if (resolvedAvatarFileId) {
        await tx.uploadedFile.update({
          where: { id: resolvedAvatarFileId },
          data: {
            ownerUserId: user.id,
            tenantId: tenant.id,
          },
        });
      }

      const profile = await tx.teacherProfile.create({
        data: {
          teacherId: teacher.id,
          tenantId: tenant.id,
          fullName: data.fullName,
          phone: data.phone,
          email: data.email,
          avatarFileId: resolvedAvatarFileId,
          avatarUrl: resolvedAvatarUrl,
          centerName: data.centerName,
          subject: data.subject,
          educationalStage: data.educationalStage,
          governorate: data.governorate,
          city: data.city,
          centerAddress: data.centerAddress,
          bio: data.bio || null,
        },
      });

      const registrationRequest = await tx.teacherRegistrationRequest.create({
        data: {
          teacherId: teacher.id,
          tenantId: tenant.id,
          status: qualifiesForFreeFounder ? "APPROVED" : "PENDING_APPROVAL",
          reviewedAt: qualifiesForFreeFounder ? startsAt : null,
          adminNotes: qualifiesForFreeFounder
            ? `تم التفعيل المجاني الدائم تلقائياً — المقعد #${seatNumber} من أول ${FOUNDER_LIMIT} مدرس`
            : null,
          snapshotJson: {
            fullName: data.fullName,
            phone: data.phone,
            email: data.email,
            centerName: data.centerName,
            subject: data.subject,
            educationalStage: data.educationalStage,
            governorate: data.governorate,
            city: data.city,
            centerAddress: data.centerAddress,
            bio: data.bio || null,
            avatarUrl: resolvedAvatarUrl,
            isFreeFounder: qualifiesForFreeFounder,
            founderSeatNumber: qualifiesForFreeFounder ? seatNumber : null,
          },
        },
      });

      let subscription = null;
      let license = null;
      if (qualifiesForFreeFounder && basicPackage) {
        subscription = await tx.subscription.create({
          data: {
            tenantId: tenant.id,
            teacherId: teacher.id,
            packageId: basicPackage.id,
            status: "ACTIVE",
            priceEgp: 0,
            startsAt,
            expiresAt: founderExpiresAt,
            maxDevices: Math.max(3, basicPackage.maxDevices),
            maxStudents: Math.max(5000, basicPackage.maxStudents),
            enabledAddonKeys: [],
            notes: FOUNDER_NOTE,
          },
        });

        license = await tx.license.create({
          data: {
            tenantId: tenant.id,
            teacherId: teacher.id,
            subscriptionId: subscription.id,
            licenseKey: generateLicenseKey(),
            status: "ACTIVE",
            maxDevices: Math.max(3, basicPackage.maxDevices),
            issuedAt: startsAt,
            expiresAt: founderExpiresAt,
          },
        });
      }

      return {
        user,
        tenant,
        teacher,
        profile,
        registrationRequest,
        subscription,
        license,
        qualifiesForFreeFounder,
        seatNumber,
      };
    });

    if (!created.qualifiesForFreeFounder) {
      await Promise.all([
        logAudit({
          actorUserId: created.user.id,
          tenantId: created.tenant.id,
          action: "TEACHER_REGISTERED_PENDING",
          entityType: "TeacherRegistrationRequest",
          entityId: created.registrationRequest.id,
          ipAddress: ip,
          userAgent: request.headers.get("user-agent"),
          details: {
            email: data.email,
            centerName: data.centerName,
            subject: data.subject,
          },
        }),
        notifyAllSuperAdmins({
          type: "NEW_TEACHER_REQUEST",
          title: "طلب تسجيل مدرس جديد (بانتظار الموافقة)",
          body: `سجّل أ/ ${data.fullName} (${data.subject} - ${data.centerName}) ومحتاج مراجعة وتفعيل.`,
          linkUrl: "/admin/teacher-requests",
          metadata: {
            teacherId: created.teacher.id,
            requestId: created.registrationRequest.id,
          },
        }),
      ]);

      return NextResponse.json(
        {
          ok: true,
          status: "PENDING_APPROVAL",
          isFreeFounder: false,
          redirectTo: "/register/status",
          teacherId: created.teacher.id,
          requestId: created.registrationRequest.id,
          message:
            "تم استلام طلب تسجيلك بنجاح! اكتملت مقاعد العرض المجاني (أول ١٠٠ مدرس)، وطلبك دلوقتي تحت مراجعة إدارة RWN Tech.",
        },
        { status: 202 }
      );
    }

    // Auto sign-in the teacher so they start using RWN Teacher OS immediately for free!
    const deviceFingerprint =
      typeof body.deviceFingerprint === "string" && body.deviceFingerprint.trim()
        ? body.deviceFingerprint.trim().slice(0, 120)
        : undefined;

    let deviceId: string | null = null;
    if (deviceFingerprint && created.license) {
      const device = await prisma.device.create({
        data: {
          tenantId: created.tenant.id,
          teacherId: created.teacher.id,
          licenseId: created.license.id,
          deviceFingerprint,
          deviceName:
            typeof body.deviceName === "string" && body.deviceName.trim()
              ? body.deviceName.trim().slice(0, 100)
              : "تطبيق RWN Teacher OS",
          platform: "WEB",
          status: "ACTIVE",
        },
      });
      deviceId = device.id;
    }

    const session = await createUserSession({
      userId: created.user.id,
      role: "TEACHER",
      tenantId: created.tenant.id,
      deviceId,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });
    await setSessionCookie(session.token, session.expiresAt);

    await Promise.all([
      createNotification({
        userId: created.user.id,
        tenantId: created.tenant.id,
        type: "FOUNDER_ACTIVATED",
        title: "مبروك! حسابك اتفعّل مجاناً مدى الحياة (أول ١٠٠ مدرس)",
        body: "أنت ضمن أول ١٠٠ مدرس على RWN Teacher OS — المنصة مفتوحة لك مجاناً بالكامل بكل مميزات الباقة الأساسية!",
        linkUrl: "/dashboard",
      }),
      logAudit({
        actorUserId: created.user.id,
        tenantId: created.tenant.id,
        action: "TEACHER_REGISTERED_FREE_FOUNDER",
        entityType: "TeacherRegistrationRequest",
        entityId: created.registrationRequest.id,
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
        details: {
          email: data.email,
          centerName: data.centerName,
          subject: data.subject,
          seatNumber: created.seatNumber,
          founderLimit: FOUNDER_LIMIT,
        },
      }),
      notifyAllSuperAdmins({
        type: "NEW_FREE_FOUNDER_TEACHER",
        title: `مدرس جديد سجّل في العرض المجاني (#${created.seatNumber}/${FOUNDER_LIMIT})`,
        body: `سجّل أ/ ${data.fullName} (${data.subject} - ${data.centerName}) وحصل على التفعيل المجاني الدائم.`,
        linkUrl: "/admin/teachers",
        metadata: {
          teacherId: created.teacher.id,
          requestId: created.registrationRequest.id,
        },
      }),
    ]);

    return NextResponse.json(
      {
        ok: true,
        status: "APPROVED",
        isFreeFounder: true,
        isTrial: false,
        founderSeatNumber: created.seatNumber,
        founderLimit: FOUNDER_LIMIT,
        expiresAt: founderExpiresAt.toISOString(),
        redirectTo: "/dashboard",
        token: session.token,
        teacherId: created.teacher.id,
        requestId: created.registrationRequest.id,
        message:
          "مبروك! أنت ضمن أول ١٠٠ مدرس — حسابك اتفعّل فوراً مجاناً بالكامل مدى الحياة.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[auth/register POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء تسجيل الحساب، جرب تاني" },
      { status: 500 }
    );
  }
}
