import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { createNotification, logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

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
    const status = String(body.status || "").toUpperCase();
    const adminNotes = body.adminNotes ? String(body.adminNotes).trim() : null;

    if (!["PENDING", "APPROVED", "REJECTED", "COMPLETED"].includes(status)) {
      return NextResponse.json({ error: "الحالة غير صحيحة" }, { status: 400 });
    }

    const reqRecord = await prisma.addOnRequest.findUnique({
      where: { id },
      include: {
        teacher: {
          include: {
            subscriptions: { where: { status: "ACTIVE" }, take: 1 },
          },
        },
      },
    });

    if (!reqRecord) {
      return NextResponse.json({ error: "الطلب مش موجود" }, { status: 404 });
    }

    const updated = await prisma.addOnRequest.update({
      where: { id },
      data: {
        status: status as "PENDING" | "APPROVED" | "REJECTED" | "COMPLETED",
        adminNotes,
        reviewedById: guard.auth.user.id,
        reviewedAt: new Date(),
      },
    });

    // If approved/completed and linked to a featureKey, unlock it on the teacher's active subscription
    if (
      (status === "APPROVED" || status === "COMPLETED") &&
      reqRecord.featureKey &&
      reqRecord.teacher.subscriptions[0]
    ) {
      const sub = reqRecord.teacher.subscriptions[0];
      const currentAddons = Array.isArray(sub.enabledAddonKeys)
        ? (sub.enabledAddonKeys as string[])
        : [];
      if (!currentAddons.includes(reqRecord.featureKey)) {
        await prisma.subscription.update({
          where: { id: sub.id },
          data: {
            enabledAddonKeys: [...currentAddons, reqRecord.featureKey],
          },
        });
      }
    }

    await createNotification({
      userId: reqRecord.teacher.userId,
      tenantId: reqRecord.tenantId,
      type: "ADDON_REQUEST_UPDATED",
      title: `تحديث بخصوص طلبك: ${reqRecord.title}`,
      body:
        status === "APPROVED" || status === "COMPLETED"
          ? `تمت الموافقة على تفعيل ميزة "${reqRecord.title}" على حسابك!`
          : status === "REJECTED"
            ? `تعذر تنفيذ طلب "${reqRecord.title}". ${adminNotes || ""}`
            : `تم تحديث حالة طلب "${reqRecord.title}".`,
      linkUrl: "/dashboard/announcements",
    });

    await logAudit({
      actorUserId: guard.auth.user.id,
      tenantId: reqRecord.tenantId,
      action: "ADMIN_UPDATED_ADDON_REQUEST",
      entityType: "AddOnRequest",
      entityId: id,
      ipAddress: ip,
      details: { status, featureKey: reqRecord.featureKey },
    });

    return NextResponse.json({
      ok: true,
      request: updated,
      message: "تم تحديث حالة طلب الميزة بنجاح",
    });
  } catch (error) {
    console.error("[admin/add-on-requests/[id] PATCH]", error);
    return NextResponse.json({ error: "تعذر تحديث الطلب" }, { status: 500 });
  }
}
