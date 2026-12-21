import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth";
import { logAudit, notifyAllSuperAdmins } from "@/lib/audit";

export async function POST(request: Request) {
  const guard = await requireAuthenticatedUser(request);
  if (!guard.ok) return guard.response;

  const { auth } = guard;
  if (auth.user.role !== "TEACHER" || !auth.teacher) {
    return NextResponse.json(
      { error: "الطلب ده مخصص لحسابات المدرسين بس" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const packageCode = String(body.packageCode || "BASIC").toUpperCase();
    const note = body.note ? String(body.note).trim().slice(0, 500) : null;
    const paymentMethod =
      body.paymentMethod === "INSTAPAY" ? "INSTAPAY" : "VODAFONE_CASH";
    const paymentPhone = body.paymentPhone
      ? String(body.paymentPhone).trim().slice(0, 40)
      : null;
    const receiptUrl = body.receiptUrl
      ? String(body.receiptUrl).trim().slice(0, 500)
      : null;

    const pkg = await prisma.package.findFirst({
      where: { code: packageCode as "STARTER" | "BASIC" | "PRO" | "PREMIUM" | "CUSTOM" },
    });

    const reqRecord = await prisma.addOnRequest.create({
      data: {
        teacherId: auth.teacher.id,
        tenantId: auth.teacher.tenantId,
        featureKey: `package_${packageCode}`,
        title: `طلب تفعيل باقة ${pkg?.nameAr || packageCode}`,
        quotedPriceEgp: pkg?.priceEgp ?? null,
        paymentMethod,
        paymentPhone,
        receiptUrl,
        teacherNote: note || "طلب ترقية أو تجديد عبر فودافون كاش / إنستاباي",
        status: "PENDING",
      },
    });

    const methodLabel = paymentMethod === "INSTAPAY" ? "إنستاباي (InstaPay)" : "فودافون كاش";
    await notifyAllSuperAdmins({
      type: "PACKAGE_UPGRADE_REQUEST",
      title: `طلب اشتراك / ترقية: ${pkg?.nameAr || packageCode}`,
      body: `أ/ ${auth.teacher.profile?.fullName || auth.user.fullName} (${auth.teacher.profile?.phone || auth.user.phone}) طلب تفعيل ${pkg?.nameAr || packageCode} عبر ${methodLabel}${paymentPhone ? ` من رقم ${paymentPhone}` : ""}${receiptUrl ? " (مرفق إيصال التحويل)" : ""}.`,
      linkUrl: "/admin/teachers",
      metadata: {
        teacherId: auth.teacher.id,
        packageCode,
        paymentMethod,
        paymentPhone,
        receiptUrl,
        requestId: reqRecord.id,
      },
    });

    await logAudit({
      actorUserId: auth.user.id,
      tenantId: auth.teacher.tenantId,
      action: "TEACHER_REQUESTED_PACKAGE_UPGRADE",
      entityType: "AddOnRequest",
      entityId: reqRecord.id,
      details: { packageCode },
    });

    return NextResponse.json({
      ok: true,
      request: reqRecord,
      message: "تم إرسال طلب تفعيل الباقة بنجاح لإدارة RWN Tech وهنتواصل معاك فوراً!",
    });
  } catch (error) {
    console.error("[auth/request-upgrade POST]", error);
    return NextResponse.json(
      { error: "تعذر إرسال الطلب حالياً" },
      { status: 500 }
    );
  }
}
