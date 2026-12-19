import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { createNotification, logAudit } from "@/lib/audit";
import { generateLicenseKey } from "@/lib/utils";
import {
  approveTeacherSchema,
  rejectTeacherSchema,
  requestInfoTeacherSchema,
} from "@/lib/validations";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const ip = getClientIp(request);

  try {
    const body = await request.json();
    const action = String(body.action || "").toUpperCase();

    const regRequest = await prisma.teacherRegistrationRequest.findUnique({
      where: { id },
      include: {
        teacher: {
          include: {
            user: true,
            profile: true,
          },
        },
      },
    });

    if (!regRequest) {
      return NextResponse.json({ error: "طلب التسجيل مش موجود" }, { status: 404 });
    }

    const teacher = regRequest.teacher;

    if (action === "APPROVE") {
      const parsed = approveTeacherSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "بيانات التفعيل غير صحيحة" },
          { status: 400 }
        );
      }

      const data = parsed.data;
      const pkg = await prisma.package.findUnique({
        where: { code: data.packageCode },
      });
      if (!pkg) {
        return NextResponse.json({ error: "الباقة المختارة مش موجودة" }, { status: 400 });
      }

      const startsAt = data.startsAt ? new Date(data.startsAt) : new Date();
      const durationDays = data.durationDays ?? pkg.durationDays;
      const expiresAt = data.expiresAt
        ? new Date(data.expiresAt)
        : new Date(startsAt.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const maxDevices = data.maxDevices ?? pkg.maxDevices;
      const maxStudents = data.maxStudents ?? pkg.maxStudents;
      const priceEgp = data.priceEgp ?? pkg.priceEgp;

      const result = await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: teacher.userId },
          data: { isActive: true },
        });

        await tx.tenant.update({
          where: { id: teacher.tenantId },
          data: { status: "ACTIVE" },
        });

        await tx.teacher.update({
          where: { id: teacher.id },
          data: {
            status: "APPROVED",
            rejectionReason: null,
            infoRequestMessage: null,
            suspensionReason: null,
            suspendedAt: null,
            approvedAt: new Date(),
            approvedById: guard.auth.user.id,
          },
        });

        await tx.teacherRegistrationRequest.update({
          where: { id: regRequest.id },
          data: {
            status: "APPROVED",
            reviewedAt: new Date(),
            reviewedById: guard.auth.user.id,
            adminNotes: data.adminNotes || null,
            rejectionReason: null,
            infoRequestMessage: null,
          },
        });

        // Deactivate any previous subscriptions if re-approved
        await tx.subscription.updateMany({
          where: { teacherId: teacher.id, status: "ACTIVE" },
          data: { status: "CANCELLED" },
        });

        const subscription = await tx.subscription.create({
          data: {
            tenantId: teacher.tenantId,
            teacherId: teacher.id,
            packageId: pkg.id,
            status: "ACTIVE",
            priceEgp,
            startsAt,
            expiresAt,
            maxDevices,
            maxStudents,
            enabledAddonKeys: [],
            notes: data.adminNotes || null,
          },
        });

        const license = await tx.license.create({
          data: {
            tenantId: teacher.tenantId,
            teacherId: teacher.id,
            subscriptionId: subscription.id,
            licenseKey: generateLicenseKey(),
            status: "ACTIVE",
            maxDevices,
            issuedAt: startsAt,
            expiresAt,
          },
        });

        return { subscription, license };
      });

      await createNotification({
        userId: teacher.userId,
        tenantId: teacher.tenantId,
        type: "REGISTRATION_APPROVED",
        title: "مبروك! تم قبول حسابك في RWN Teacher OS",
        body: `تم تفعيل حسابك على ${pkg.nameAr} بنجاح. تقدر تسجل دخول دلوقتي وتبدأ شغل.`,
        linkUrl: "/dashboard",
      });

      await logAudit({
        actorUserId: guard.auth.user.id,
        tenantId: teacher.tenantId,
        action: "ADMIN_APPROVED_TEACHER",
        entityType: "Teacher",
        entityId: teacher.id,
        ipAddress: ip,
        details: {
          packageCode: pkg.code,
          maxDevices,
          maxStudents,
          expiresAt: expiresAt.toISOString(),
          licenseKey: result.license.licenseKey,
        },
      });

      return NextResponse.json({
        ok: true,
        status: "APPROVED",
        subscription: result.subscription,
        license: result.license,
        message: "تم قبول المدرس وتفعيل اشتراكه وإنشاء الرخصة بنجاح",
      });
    }

    if (action === "REJECT") {
      const parsed = rejectTeacherSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "اكتب سبب الرفض" },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        await tx.teacher.update({
          where: { id: teacher.id },
          data: {
            status: "REJECTED",
            rejectionReason: parsed.data.rejectionReason,
            allowResubmission: parsed.data.allowResubmission,
          },
        });

        await tx.tenant.update({
          where: { id: teacher.tenantId },
          data: { status: "PENDING" },
        });

        await tx.teacherRegistrationRequest.update({
          where: { id: regRequest.id },
          data: {
            status: "REJECTED",
            reviewedAt: new Date(),
            reviewedById: guard.auth.user.id,
            rejectionReason: parsed.data.rejectionReason,
            adminNotes: parsed.data.adminNotes || null,
          },
        });
      });

      await createNotification({
        userId: teacher.userId,
        tenantId: teacher.tenantId,
        type: "REGISTRATION_REJECTED",
        title: "تحديث بخصوص طلب تسجيلك",
        body: `تم رفض طلب التسجيل. السبب: ${parsed.data.rejectionReason}`,
        linkUrl: "/register/status",
      });

      await logAudit({
        actorUserId: guard.auth.user.id,
        tenantId: teacher.tenantId,
        action: "ADMIN_REJECTED_TEACHER",
        entityType: "Teacher",
        entityId: teacher.id,
        ipAddress: ip,
        details: {
          rejectionReason: parsed.data.rejectionReason,
          allowResubmission: parsed.data.allowResubmission,
        },
      });

      return NextResponse.json({
        ok: true,
        status: "REJECTED",
        message: "تم رفض طلب التسجيل وحفظ السبب",
      });
    }

    if (action === "REQUEST_INFO") {
      const parsed = requestInfoTeacherSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "اكتب تفاصيل البيانات المطلوبة" },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        await tx.teacher.update({
          where: { id: teacher.id },
          data: {
            status: "NEEDS_INFORMATION",
            infoRequestMessage: parsed.data.infoRequestMessage,
          },
        });

        await tx.teacherRegistrationRequest.update({
          where: { id: regRequest.id },
          data: {
            status: "NEEDS_INFORMATION",
            reviewedAt: new Date(),
            reviewedById: guard.auth.user.id,
            infoRequestMessage: parsed.data.infoRequestMessage,
            adminNotes: parsed.data.adminNotes || null,
          },
        });
      });

      await createNotification({
        userId: teacher.userId,
        tenantId: teacher.tenantId,
        type: "REGISTRATION_NEEDS_INFO",
        title: "مطلوب استكمال بيانات طلب التسجيل",
        body: parsed.data.infoRequestMessage,
        linkUrl: "/register/status",
      });

      await logAudit({
        actorUserId: guard.auth.user.id,
        tenantId: teacher.tenantId,
        action: "ADMIN_REQUESTED_TEACHER_INFO",
        entityType: "Teacher",
        entityId: teacher.id,
        ipAddress: ip,
        details: { infoRequestMessage: parsed.data.infoRequestMessage },
      });

      return NextResponse.json({
        ok: true,
        status: "NEEDS_INFORMATION",
        message: "تم إرسال طلب استكمال البيانات للمدرس",
      });
    }

    return NextResponse.json(
      { error: "الإجراء المطلوب غير مدعوم" },
      { status: 400 }
    );
  } catch (error) {
    console.error("[admin/teacher-requests/action POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء تنفيذ الإجراء" },
      { status: 500 }
    );
  }
}
