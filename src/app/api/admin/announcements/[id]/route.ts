import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { deleteManagedFile } from "@/lib/blob";
import { logAudit } from "@/lib/audit";
import { announcementSchema } from "@/lib/validations";
import { getClientIp } from "@/lib/rate-limit";
import type { Prisma } from "@/generated/prisma/client";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const ip = getClientIp(request);

  try {
    const existing = await prisma.announcement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "الإعلان مش موجود" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = announcementSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات التعديل غير صحيحة" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const nextStatus = data.status ?? existing.status;
    const publishedAt =
      nextStatus === "PUBLISHED" && !existing.publishedAt
        ? new Date()
        : existing.publishedAt;

    const updated = await prisma.announcement.update({
      where: { id },
      data: {
        title: data.title ?? existing.title,
        description: data.description ?? existing.description,
        imageFileId:
          data.imageFileId !== undefined ? data.imageFileId : existing.imageFileId,
        imageUrl: data.imageUrl !== undefined ? data.imageUrl : existing.imageUrl,
        priceEgp: data.priceEgp !== undefined ? data.priceEgp : existing.priceEgp,
        ctaLabel: data.ctaLabel ?? existing.ctaLabel,
        targetAudience: data.targetAudience ?? existing.targetAudience,
        targetTeacherIds:
          data.targetTeacherIds !== undefined
            ? ((data.targetTeacherIds ?? undefined) as Prisma.InputJsonValue | undefined)
            : (existing.targetTeacherIds as Prisma.InputJsonValue | undefined),
        targetAddonKey:
          data.targetAddonKey !== undefined
            ? data.targetAddonKey
            : existing.targetAddonKey,
        status: nextStatus,
        publishedAt,
        scheduledFor:
          data.scheduledFor !== undefined
            ? data.scheduledFor
              ? new Date(data.scheduledFor)
              : null
            : existing.scheduledFor,
        expiresAt:
          data.expiresAt !== undefined
            ? data.expiresAt
              ? new Date(data.expiresAt)
              : null
            : existing.expiresAt,
      },
    });

    await logAudit({
      actorUserId: guard.auth.user.id,
      action: "ADMIN_UPDATED_ANNOUNCEMENT",
      entityType: "Announcement",
      entityId: id,
      ipAddress: ip,
      details: { status: updated.status },
    });

    return NextResponse.json({
      ok: true,
      announcement: updated,
      message: "تم تحديث الإعلان بنجاح",
    });
  } catch (error) {
    console.error("[admin/announcements/[id] PATCH]", error);
    return NextResponse.json({ error: "تعذر تحديث الإعلان" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const ip = getClientIp(request);

  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "الإعلان مش موجود" }, { status: 404 });
  }

  if (existing.imageFileId) {
    await deleteManagedFile(existing.imageFileId);
  }

  await prisma.announcement.delete({ where: { id } });

  await logAudit({
    actorUserId: guard.auth.user.id,
    action: "ADMIN_DELETED_ANNOUNCEMENT",
    entityType: "Announcement",
    entityId: id,
    ipAddress: ip,
  });

  return NextResponse.json({ ok: true, message: "تم حذف الإعلان بنجاح" });
}
