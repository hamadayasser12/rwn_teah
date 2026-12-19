import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { logAudit, notifyAllSuperAdmins } from "@/lib/audit";
import { addOnRequestSchema } from "@/lib/validations";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const ip = getClientIp(request);

  try {
    const body = await request.json();
    const parsed = addOnRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات الطلب غير صحيحة" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let title = data.title || "طلب ميزة إضافية";
    let quotedPriceEgp: number | null = null;
    let featureKey = data.featureKey || null;

    if (data.announcementId) {
      const announcement = await prisma.announcement.findUnique({
        where: { id: data.announcementId },
      });
      if (!announcement) {
        return NextResponse.json({ error: "الإعلان مش موجود" }, { status: 404 });
      }
      title = announcement.title;
      quotedPriceEgp = announcement.priceEgp;
      featureKey = announcement.targetAddonKey || featureKey;

      // Also track click automatically when submitting request from announcement
      await prisma.announcementView.upsert({
        where: {
          announcementId_teacherId: {
            announcementId: announcement.id,
            teacherId: guard.auth.teacher.id,
          },
        },
        update: { clickCount: { increment: 1 }, clickedAt: new Date() },
        create: {
          announcementId: announcement.id,
          teacherId: guard.auth.teacher.id,
          tenantId: guard.auth.tenantId,
          viewCount: 1,
          clickCount: 1,
          clickedAt: new Date(),
        },
      });
    }

    const created = await prisma.addOnRequest.create({
      data: {
        announcementId: data.announcementId || null,
        teacherId: guard.auth.teacher.id,
        tenantId: guard.auth.tenantId,
        featureKey,
        title,
        quotedPriceEgp,
        teacherNote: data.teacherNote || null,
        status: "PENDING",
      },
    });

    await notifyAllSuperAdmins({
      type: "ADDON_REQUEST_CREATED",
      title: `طلب ميزة جديدة: ${title}`,
      body: `أ/ ${guard.auth.teacher.profile?.fullName || guard.auth.user.fullName} طلب ميزة "${title}"${quotedPriceEgp ? ` (${quotedPriceEgp} ج.م)` : ""}.`,
      linkUrl: "/admin/announcements",
      metadata: {
        addOnRequestId: created.id,
        teacherId: guard.auth.teacher.id,
      },
    });

    await logAudit({
      actorUserId: guard.auth.user.id,
      tenantId: guard.auth.tenantId,
      action: "TEACHER_SUBMITTED_ADDON_REQUEST",
      entityType: "AddOnRequest",
      entityId: created.id,
      ipAddress: ip,
      details: { title, quotedPriceEgp, announcementId: data.announcementId },
    });

    return NextResponse.json(
      {
        ok: true,
        request: created,
        message: "تم إرسال طلبك بنجاح لإدارة RWN Tech وهنتواصل معاك قريب جداً!",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[teacher/add-on-requests POST]", error);
    return NextResponse.json({ error: "تعذر إرسال الطلب" }, { status: 500 });
  }
}
