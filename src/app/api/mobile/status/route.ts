import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthContext, type ApprovedTeacherAuth } from "@/lib/auth";
import { getAnnouncementsForTeacher } from "@/lib/announcements";

/**
 * Lightweight status endpoint for the offline Android app.
 * - Confirms the teacher account is still allowed (ban / pending / expired).
 * - Returns the teacher's profile (so the admin always has the latest copy server-side).
 * - Returns live targeted announcements so the app can show popups + native notifications.
 * Student / attendance / payment data NEVER leaves the device.
 */
export async function GET(request: Request) {
  const auth = await getAuthContext(request);
  if (!auth || !auth.teacher) {
    return NextResponse.json(
      { ok: false, status: "UNAUTHENTICATED", message: "لازم تسجل دخول تاني" },
      { status: 401 }
    );
  }

  const t = auth.teacher;
  const sub = t.subscription;

  let status: "ACTIVE" | "SUSPENDED" | "PENDING_APPROVAL" | "REJECTED" | "EXPIRED" | "DEVICE_BLOCKED" =
    "ACTIVE";
  let message = "";

  if (auth.deviceBlockedReason) {
    status = "DEVICE_BLOCKED";
    message = auth.deviceBlockedReason;
  } else if (!auth.user.isActive || t.status === "SUSPENDED" || t.tenantStatus === "SUSPENDED") {
    status = "SUSPENDED";
    message = t.suspensionReason
      ? `حسابك موقوف من إدارة RWN Tech: ${t.suspensionReason}`
      : "حسابك موقوف حالياً من إدارة RWN Tech. تواصل مع الدعم الفني.";
  } else if (t.status === "PENDING_APPROVAL" || t.status === "NEEDS_INFORMATION") {
    status = "PENDING_APPROVAL";
    message = t.infoRequestMessage || "حسابك مستني موافقة إدارة RWN Tech";
  } else if (t.status === "REJECTED") {
    status = "REJECTED";
    message = t.rejectionReason || "تم رفض طلب تسجيلك من إدارة RWN Tech";
  } else if (!sub || sub.status !== "ACTIVE" || sub.expiresAt <= new Date()) {
    status = "EXPIRED";
    message = "اشتراكك غير مفعل حالياً. تواصل مع إدارة RWN Tech.";
  }

  let announcements: Array<{
    id: string;
    title: string;
    description: string;
    imageUrl: string | null;
    ctaLabel: string;
    publishedAt: string | null;
    requested: boolean;
  }> = [];

  if (status === "ACTIVE") {
    const approved: ApprovedTeacherAuth = { ...auth, teacher: t, tenantId: t.tenantId };
    const list = await getAnnouncementsForTeacher(approved);
    announcements = list.slice(0, 20).map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      imageUrl: a.imageUrl,
      ctaLabel: a.ctaLabel,
      publishedAt: (a.publishedAt ?? a.createdAt).toISOString(),
      requested: a.addOnRequests.length > 0,
    }));
  }

  // Heartbeat so the admin dashboard knows the app is in use (no business data involved)
  if (auth.deviceId) {
    void prisma.device
      .update({ where: { id: auth.deviceId }, data: { lastSeenAt: new Date() } })
      .catch(() => {});
  }

  return NextResponse.json({
    ok: status === "ACTIVE",
    status,
    message,
    serverTime: new Date().toISOString(),
    profile: t.profile,
    packageNameAr: sub?.packageNameAr ?? null,
    announcements,
  });
}
