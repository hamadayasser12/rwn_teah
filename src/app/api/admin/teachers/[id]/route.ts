import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin, revokeAllUserSessions } from "@/lib/auth";
import { createNotification, logAudit } from "@/lib/audit";
import { generateLicenseKey } from "@/lib/utils";
import { getClientIp } from "@/lib/rate-limit";
import {
  approveTeacherSchema,
  suspendTeacherSchema,
} from "@/lib/validations";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const teacher = await prisma.teacher.findUnique({
    where: { id },
    include: {
      profile: true,
      user: { select: { id: true, email: true, phone: true, isActive: true, lastLoginAt: true } },
      tenant: {
        include: {
          _count: {
            select: { students: true, groups: true, lessons: true, payments: true },
          },
        },
      },
      subscriptions: {
        orderBy: { createdAt: "desc" },
        include: { package: true },
      },
      devices: { orderBy: { lastSeenAt: "desc" } },
      licenses: { orderBy: { createdAt: "desc" } },
      addOnRequests: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!teacher) {
    return NextResponse.json({ error: "حساب المدرس مش موجود" }, { status: 404 });
  }

  return NextResponse.json({ teacher });
}

export async function PATCH(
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

    const teacher = await prisma.teacher.findUnique({
      where: { id },
      include: {
        user: true,
        profile: true,
        subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
        licenses: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });

    if (!teacher) {
      return NextResponse.json({ error: "حساب المدرس مش موجود" }, { status: 404 });
    }

    if (action === "SUSPEND") {
      const parsed = suspendTeacherSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "اكتب سبب إيقاف الحساب" },
          { status: 400 }
        );
      }

      // Preserve all data, suspend account, and revoke all active sessions immediately
      await prisma.$transaction(async (tx) => {
        await tx.teacher.update({
          where: { id: teacher.id },
          data: {
            status: "SUSPENDED",
            suspensionReason: parsed.data.suspensionReason,
            suspendedAt: new Date(),
          },
        });
        await tx.tenant.update({
          where: { id: teacher.tenantId },
          data: { status: "SUSPENDED" },
        });
        await tx.user.update({
          where: { id: teacher.userId },
          data: { isActive: false },
        });
        await tx.subscription.updateMany({
          where: { teacherId: teacher.id, status: "ACTIVE" },
          data: { status: "SUSPENDED" },
        });
      });

      const revokedCount = await revokeAllUserSessions(teacher.userId);

      await createNotification({
        userId: teacher.userId,
        tenantId: teacher.tenantId,
        type: "ACCOUNT_SUSPENDED",
        title: "تم إيقاف حسابك مؤقتاً",
        body: `تم إيقاف الحساب من إدارة RWN Tech. السبب: ${parsed.data.suspensionReason}`,
      });

      await logAudit({
        actorUserId: guard.auth.user.id,
        tenantId: teacher.tenantId,
        action: "ADMIN_SUSPENDED_TEACHER",
        entityType: "Teacher",
        entityId: teacher.id,
        ipAddress: ip,
        details: {
          reason: parsed.data.suspensionReason,
          revokedSessions: revokedCount,
        },
      });

      return NextResponse.json({
        ok: true,
        status: "SUSPENDED",
        revokedSessions: revokedCount,
        message: "تم إيقاف حساب المدرس وإنهاء كل الجلسات النشطة مع الحفاظ على البيانات",
      });
    }

    if (action === "REACTIVATE") {
      await prisma.$transaction(async (tx) => {
        await tx.teacher.update({
          where: { id: teacher.id },
          data: {
            status: "APPROVED",
            suspensionReason: null,
            suspendedAt: null,
          },
        });
        await tx.tenant.update({
          where: { id: teacher.tenantId },
          data: { status: "ACTIVE" },
        });
        await tx.user.update({
          where: { id: teacher.userId },
          data: { isActive: true },
        });

        const latestSub = teacher.subscriptions[0];
        if (latestSub && latestSub.status === "SUSPENDED") {
          await tx.subscription.update({
            where: { id: latestSub.id },
            data: { status: "ACTIVE" },
          });
        }
      });

      await createNotification({
        userId: teacher.userId,
        tenantId: teacher.tenantId,
        type: "ACCOUNT_REACTIVATED",
        title: "تم إعادة تفعيل حسابك",
        body: "أهلاً بيك من جديد! إدارة RWN Tech أعادت تفعيل حسابك وتقدر تسجل دخول دلوقتي.",
        linkUrl: "/dashboard",
      });

      await logAudit({
        actorUserId: guard.auth.user.id,
        tenantId: teacher.tenantId,
        action: "ADMIN_REACTIVATED_TEACHER",
        entityType: "Teacher",
        entityId: teacher.id,
        ipAddress: ip,
      });

      return NextResponse.json({
        ok: true,
        status: "APPROVED",
        message: "تم إعادة تفعيل حساب المدرس بنجاح",
      });
    }

    if (action === "CHANGE_PACKAGE" || action === "UPDATE_SUBSCRIPTION") {
      const parsed = approveTeacherSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "بيانات الباقة غير صحيحة" },
          { status: 400 }
        );
      }
      const data = parsed.data;
      const pkg = await prisma.package.findUnique({
        where: { code: data.packageCode },
      });
      if (!pkg) {
        return NextResponse.json({ error: "الباقة غير موجودة" }, { status: 400 });
      }

      const startsAt = data.startsAt ? new Date(data.startsAt) : new Date();
      const durationDays = data.durationDays ?? pkg.durationDays;
      const expiresAt = data.expiresAt
        ? new Date(data.expiresAt)
        : new Date(startsAt.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const maxDevices = data.maxDevices ?? pkg.maxDevices;
      const maxStudents = data.maxStudents ?? pkg.maxStudents;
      const priceEgp = data.priceEgp ?? pkg.priceEgp;
      const enabledAddonKeys = Array.isArray(body.enabledAddonKeys)
        ? body.enabledAddonKeys
        : Array.isArray(teacher.subscriptions[0]?.enabledAddonKeys)
          ? teacher.subscriptions[0]?.enabledAddonKeys
          : [];

      const updated = await prisma.$transaction(async (tx) => {
        await tx.subscription.updateMany({
          where: { teacherId: teacher.id, status: "ACTIVE" },
          data: { status: "CANCELLED" },
        });

        const subscription = await tx.subscription.create({
          data: {
            tenantId: teacher.tenantId,
            teacherId: teacher.id,
            packageId: pkg.id,
            status: teacher.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
            priceEgp,
            startsAt,
            expiresAt,
            maxDevices,
            maxStudents,
            enabledAddonKeys,
            notes: data.adminNotes || null,
          },
          include: { package: true },
        });

        await tx.license.updateMany({
          where: { teacherId: teacher.id, status: "ACTIVE" },
          data: { status: "REVOKED", revokedAt: new Date() },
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
        type: "PACKAGE_UPDATED",
        title: "تم تحديث باقة اشتراكك",
        body: `تم تحديث اشتراكك إلى ${pkg.nameAr} حتى ${expiresAt.toLocaleDateString("ar-EG")}.`,
        linkUrl: "/dashboard/settings",
      });

      await logAudit({
        actorUserId: guard.auth.user.id,
        tenantId: teacher.tenantId,
        action: "ADMIN_CHANGED_TEACHER_PACKAGE",
        entityType: "Subscription",
        entityId: updated.subscription.id,
        ipAddress: ip,
        details: {
          packageCode: pkg.code,
          priceEgp,
          maxDevices,
          maxStudents,
          expiresAt: expiresAt.toISOString(),
        },
      });

      return NextResponse.json({
        ok: true,
        subscription: updated.subscription,
        license: updated.license,
        message: "تم تغيير الباقة وتحديث الاشتراك بنجاح",
      });
    }

    return NextResponse.json({ error: "إجراء غير معروف" }, { status: 400 });
  } catch (error) {
    console.error("[admin/teachers/[id] PATCH]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء تعديل حساب المدرس" },
      { status: 500 }
    );
  }
}
