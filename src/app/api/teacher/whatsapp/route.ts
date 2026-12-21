import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hasFeature, requireApprovedTeacher } from "@/lib/auth";
import { dispatchAutomatedWhatsApp } from "@/lib/whatsapp";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;
  const { auth } = guard;

  const isEnabledInPlan = hasFeature(auth, "whatsapp_alerts_addon");

  const [config, logs] = await Promise.all([
    prisma.whatsAppConfig.findUnique({ where: { tenantId: auth.tenantId } }),
    prisma.whatsAppMessageLog.findMany({
      where: { tenantId: auth.tenantId },
      include: { student: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  return NextResponse.json({
    ok: true,
    isEnabledInPlan,
    config: config ?? {
      enabled: true,
      provider: "WEBHOOK",
      apiUrl: "",
      apiToken: "",
      phoneNumberId: "",
      autoOnAttendance: true,
      autoOnAbsent: true,
      autoOnExamGrade: true,
      autoOnPayment: true,
    },
    logs,
  });
}

export async function PATCH(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;
  const { auth } = guard;

  if (!hasFeature(auth, "whatsapp_alerts_addon")) {
    return NextResponse.json(
      { error: "إشعارات واتساب التلقائية متاحة في الباقة المميزة (PREMIUM) فقط" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const data = {
    enabled: body.enabled !== false,
    provider: ["META_CLOUD", "ULTRAMSG", "WEBHOOK"].includes(body.provider)
      ? body.provider
      : "WEBHOOK",
    apiUrl: body.apiUrl ? String(body.apiUrl).trim() : null,
    apiToken: body.apiToken ? String(body.apiToken).trim() : null,
    phoneNumberId: body.phoneNumberId ? String(body.phoneNumberId).trim() : null,
    autoOnAttendance: body.autoOnAttendance !== false,
    autoOnAbsent: body.autoOnAbsent !== false,
    autoOnExamGrade: body.autoOnExamGrade !== false,
    autoOnPayment: body.autoOnPayment !== false,
  };

  const saved = await prisma.whatsAppConfig.upsert({
    where: { tenantId: auth.tenantId },
    update: data,
    create: {
      tenantId: auth.tenantId,
      ...data,
    },
  });

  return NextResponse.json({ ok: true, config: saved });
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;
  const { auth } = guard;

  if (!hasFeature(auth, "whatsapp_alerts_addon")) {
    return NextResponse.json(
      { error: "إشعارات واتساب التلقائية متاحة في الباقة المميزة (PREMIUM) فقط" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const phone = String(body.phone || "").trim();
  const message = String(body.message || "").trim();
  if (!phone || !message) {
    return NextResponse.json(
      { error: "أدخل رقم الموبايل ونص الرسالة" },
      { status: 400 }
    );
  }

  const result = await dispatchAutomatedWhatsApp({
    tenantId: auth.tenantId,
    recipientPhone: phone,
    eventType: "MANUAL",
    messageBody: message,
    forceSend: true,
  });

  return NextResponse.json({ ok: true, result });
}
