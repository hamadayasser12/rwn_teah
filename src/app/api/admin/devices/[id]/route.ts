import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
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
    const action = String(body.action || "").toUpperCase();

    const device = await prisma.device.findUnique({ where: { id } });
    if (!device) {
      return NextResponse.json({ error: "الجهاز مش موجود" }, { status: 404 });
    }

    if (action === "BLOCK" || action === "REVOKE") {
      const nextStatus = action === "BLOCK" ? "BLOCKED" : "REVOKED";
      await prisma.$transaction(async (tx) => {
        await tx.device.update({
          where: { id },
          data: { status: nextStatus, revokedAt: new Date() },
        });
        await tx.userSession.updateMany({
          where: { deviceId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      });

      await logAudit({
        actorUserId: guard.auth.user.id,
        tenantId: device.tenantId,
        action: action === "BLOCK" ? "ADMIN_BLOCKED_DEVICE" : "ADMIN_REVOKED_DEVICE",
        entityType: "Device",
        entityId: id,
        ipAddress: ip,
      });

      return NextResponse.json({
        ok: true,
        status: nextStatus,
        message:
          action === "BLOCK"
            ? "تم حظر الجهاز وإنهاء جلساته"
            : "تم إلغاء تفعيل الجهاز بنجاح",
      });
    }

    if (action === "ACTIVATE") {
      await prisma.device.update({
        where: { id },
        data: { status: "ACTIVE", revokedAt: null },
      });
      await logAudit({
        actorUserId: guard.auth.user.id,
        tenantId: device.tenantId,
        action: "ADMIN_ACTIVATED_DEVICE",
        entityType: "Device",
        entityId: id,
        ipAddress: ip,
      });
      return NextResponse.json({
        ok: true,
        status: "ACTIVE",
        message: "تم إعادة تفعيل الجهاز بنجاح",
      });
    }

    return NextResponse.json({ error: "إجراء غير مدعوم" }, { status: 400 });
  } catch (error) {
    console.error("[admin/devices/[id] PATCH]", error);
    return NextResponse.json({ error: "تعذر تحديث حالة الجهاز" }, { status: 500 });
  }
}
