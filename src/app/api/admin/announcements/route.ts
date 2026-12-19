import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { announcementSchema } from "@/lib/validations";
import { getClientIp } from "@/lib/rate-limit";
import type { Prisma } from "@/generated/prisma/client";

export async function GET(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const [announcements, teachers, features] = await Promise.all([
    prisma.announcement.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        views: {
          select: {
            viewCount: true,
            clickCount: true,
          },
        },
        _count: {
          select: {
            views: true,
            addOnRequests: true,
          },
        },
      },
    }),
    prisma.teacher.findMany({
      where: { status: "APPROVED" },
      include: {
        profile: { select: { fullName: true, centerName: true } },
        subscriptions: {
          where: { status: "ACTIVE" },
          take: 1,
          include: { package: { select: { code: true } } },
        },
      },
    }),
    prisma.feature.findMany({ orderBy: { key: "asc" } }),
  ]);

  const enriched = announcements.map((a) => {
    const totalViews = a.views.reduce((sum, v) => sum + v.viewCount, 0);
    const uniqueViews = a._count.views;
    const totalClicks = a.views.reduce((sum, v) => sum + v.clickCount, 0);
    const totalRequests = a._count.addOnRequests;
    const conversionRate =
      uniqueViews > 0 ? Math.round((totalRequests / uniqueViews) * 1000) / 10 : 0;

    return {
      ...a,
      analytics: {
        uniqueViews,
        totalViews,
        totalClicks,
        totalRequests,
        conversionRate,
      },
    };
  });

  return NextResponse.json({
    announcements: enriched,
    teachers,
    features,
  });
}

export async function POST(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const ip = getClientIp(request);

  try {
    const body = await request.json();
    const parsed = announcementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات الإعلان غير مكتملة" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const publishedAt =
      data.status === "PUBLISHED" ? new Date() : null;
    const scheduledFor = data.scheduledFor ? new Date(data.scheduledFor) : null;
    const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;

    const created = await prisma.announcement.create({
      data: {
        title: data.title,
        description: data.description,
        imageFileId: data.imageFileId || null,
        imageUrl: data.imageUrl || null,
        priceEgp: data.priceEgp ?? null,
        ctaLabel: data.ctaLabel,
        targetAudience: data.targetAudience,
        targetTeacherIds: (data.targetTeacherIds ?? undefined) as
          | Prisma.InputJsonValue
          | undefined,
        targetAddonKey: data.targetAddonKey || null,
        status: data.status,
        publishedAt,
        scheduledFor,
        expiresAt,
        createdById: guard.auth.user.id,
      },
    });

    await logAudit({
      actorUserId: guard.auth.user.id,
      action: "ADMIN_CREATED_ANNOUNCEMENT",
      entityType: "Announcement",
      entityId: created.id,
      ipAddress: ip,
      details: {
        title: created.title,
        status: created.status,
        targetAudience: created.targetAudience,
      },
    });

    return NextResponse.json(
      { ok: true, announcement: created, message: "تم إنشاء الإعلان بنجاح" },
      { status: 201 }
    );
  } catch (error) {
    console.error("[admin/announcements POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء حفظ الإعلان" },
      { status: 500 }
    );
  }
}
