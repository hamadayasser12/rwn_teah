import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const teacherId = searchParams.get("teacherId");
  const status = searchParams.get("status");

  const where: Record<string, unknown> = {};
  if (teacherId) where.teacherId = teacherId;
  if (status && ["ACTIVE", "BLOCKED", "REVOKED"].includes(status)) {
    where.status = status;
  }

  const devices = await prisma.device.findMany({
    where,
    orderBy: { lastSeenAt: "desc" },
    include: {
      teacher: {
        include: {
          profile: { select: { fullName: true, centerName: true, phone: true } },
          subscriptions: {
            where: { status: "ACTIVE" },
            take: 1,
            select: { maxDevices: true },
          },
        },
      },
      license: { select: { licenseKey: true, maxDevices: true } },
    },
  });

  return NextResponse.json({ devices });
}

export async function POST(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const ip = getClientIp(request);

  try {
    const body = await request.json();
    const teacherId = String(body.teacherId || "");
    const deviceFingerprint = String(body.deviceFingerprint || "").trim();
    const deviceName = String(body.deviceName || "").trim();
    const platform = body.platform === "WINDOWS_DESKTOP" ? "WINDOWS_DESKTOP" : "WEB";
    const replaceDeviceId = body.replaceDeviceId ? String(body.replaceDeviceId) : null;

    if (!teacherId || !deviceFingerprint || !deviceName) {
      return NextResponse.json(
        { error: "لازم تحدد المدرس واسم وبصمة الجهاز" },
        { status: 400 }
      );
    }

    const teacher = await prisma.teacher.findUnique({
      where: { id: teacherId },
      include: {
        licenses: { where: { status: "ACTIVE" }, take: 1 },
      },
    });
    if (!teacher) {
      return NextResponse.json({ error: "المدرس مش موجود" }, { status: 404 });
    }

    const device = await prisma.$transaction(async (tx) => {
      if (replaceDeviceId) {
        await tx.device.updateMany({
          where: { id: replaceDeviceId, teacherId },
          data: { status: "REVOKED", revokedAt: new Date() },
        });
        await tx.userSession.updateMany({
          where: { deviceId: replaceDeviceId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return tx.device.upsert({
        where: {
          teacherId_deviceFingerprint: {
            teacherId,
            deviceFingerprint,
          },
        },
        update: {
          deviceName,
          platform,
          status: "ACTIVE",
          revokedAt: null,
          lastSeenAt: new Date(),
        },
        create: {
          tenantId: teacher.tenantId,
          teacherId,
          licenseId: teacher.licenses[0]?.id ?? null,
          deviceFingerprint,
          deviceName,
          platform,
          status: "ACTIVE",
        },
      });
    });

    await logAudit({
      actorUserId: guard.auth.user.id,
      tenantId: teacher.tenantId,
      action: replaceDeviceId ? "ADMIN_REPLACED_DEVICE" : "ADMIN_REGISTERED_DEVICE",
      entityType: "Device",
      entityId: device.id,
      ipAddress: ip,
      details: { deviceName, platform, replaceDeviceId },
    });

    return NextResponse.json({
      ok: true,
      device,
      message: replaceDeviceId
        ? "تم استبدال الجهاز المصرح به بنجاح"
        : "تم تسجيل الجهاز بنجاح",
    });
  } catch (error) {
    console.error("[admin/devices POST]", error);
    return NextResponse.json({ error: "تعذر تسجيل الجهاز" }, { status: 500 });
  }
}
