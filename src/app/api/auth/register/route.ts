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

    // Fetch BASIC package (fallback to first active package) to power the 3-day free trial features
    const trialPackage =
      (await prisma.package.findUnique({ where: { code: "BASIC" } })) ||
      (await prisma.package.findFirst({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }));

    const startsAt = new Date();
    const expiresAt = new Date(
      startsAt.getTime() + FREE_TRIAL_DAYS * 24 * 60 * 60 * 1000
    );

    const created = await prisma.$transaction(async (tx) => {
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
          status: "ACTIVE",
        },
      });

      const teacher = await tx.teacher.create({
        data: {
          userId: user.id,
          tenantId: tenant.id,
          status: "APPROVED",
          approvedAt: startsAt,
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
          status: "APPROVED",
          reviewedAt: startsAt,
          adminNotes: "تم تفعيل التجربة المجانية لمدة ٣ أيام تلقائياً",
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
            trialDays: FREE_TRIAL_DAYS,
          },
        },
      });

      let subscription = null;
      let license = null;
      if (trialPackage) {
        subscription = await tx.subscription.create({
          data: {
            tenantId: tenant.id,
            teacherId: teacher.id,
            packageId: trialPackage.id,
            status: "ACTIVE",
            priceEgp: 0,
            startsAt,
            expiresAt,
            maxDevices: Math.max(2, trialPackage.maxDevices),
            maxStudents: Math.min(100, trialPackage.maxStudents),
            enabledAddonKeys: [],
            notes: "TRIAL_3_DAYS",
          },
        });

        license = await tx.license.create({
          data: {
            tenantId: tenant.id,
            teacherId: teacher.id,
            subscriptionId: subscription.id,
            licenseKey: generateLicenseKey(),
            status: "ACTIVE",
            maxDevices: Math.max(2, trialPackage.maxDevices),
            issuedAt: startsAt,
            expiresAt,
          },
        });
      }

      return { user, tenant, teacher, profile, registrationRequest, subscription, license };
    });

    // Auto sign-in the teacher so they start their 3-day free trial immediately!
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
          deviceName: "متصفح الويب",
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

    await createNotification({
      userId: created.user.id,
      tenantId: created.tenant.id,
      type: "TRIAL_ACTIVATED",
      title: "أهلاً بيك في عرض التجربة المجانية (٣ أيام)!",
      body: "حسابك اتفعّل فوراً مجاناً لمدة ٣ أيام بكل المميزات الأساسية. جرّب إضافة طلابك والحضور بالباركود دلوقتي!",
      linkUrl: "/dashboard",
    });

    await logAudit({
      actorUserId: created.user.id,
      tenantId: created.tenant.id,
      action: "TEACHER_REGISTERED_TRIAL",
      entityType: "TeacherRegistrationRequest",
      entityId: created.registrationRequest.id,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
      details: {
        email: data.email,
        centerName: data.centerName,
        subject: data.subject,
        trialDays: FREE_TRIAL_DAYS,
        expiresAt: expiresAt.toISOString(),
      },
    });

    await notifyAllSuperAdmins({
      type: "NEW_TRIAL_TEACHER",
      title: "مدرس جديد بدأ التجربة المجانية (٣ أيام)",
      body: `سجّل أ/ ${data.fullName} (${data.subject} - ${data.centerName}) وبدأ تجربته المجانية لمدة ٣ أيام.`,
      linkUrl: "/admin/teachers",
      metadata: {
        teacherId: created.teacher.id,
        requestId: created.registrationRequest.id,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        status: "APPROVED",
        isTrial: true,
        trialDays: FREE_TRIAL_DAYS,
        expiresAt: expiresAt.toISOString(),
        redirectTo: "/dashboard",
        token: session.token,
        teacherId: created.teacher.id,
        requestId: created.registrationRequest.id,
        message:
          "مبروك! حسابك اتفعّل فوراً لمدة ٣ أيام مجاناً.\nتقدر تبدأ استخدام RWN Teacher OS دلوقتي بكل المميزات.",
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
