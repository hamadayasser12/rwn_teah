import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { dispatchAutomatedWhatsApp } from "@/lib/whatsapp";
import { generateReceiptNumber } from "@/lib/utils";
import { paymentSchema } from "@/lib/validations";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;
  const { searchParams } = new URL(request.url);
  const billingMonth = searchParams.get("billingMonth");
  const status = searchParams.get("status");
  const studentId = searchParams.get("studentId");

  const where: Record<string, unknown> = { tenantId };
  if (billingMonth && billingMonth !== "ALL") where.billingMonth = billingMonth;
  if (status && ["PAID", "PARTIAL", "UNPAID"].includes(status)) {
    where.status = status;
  }
  if (studentId) where.studentId = studentId;

  const [payments, summary] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: { paidAt: "desc" },
      include: {
        student: { select: { id: true, fullName: true, phone: true, barcode: true } },
        group: { select: { id: true, name: true, monthlyFee: true } },
      },
    }),
    prisma.payment.aggregate({
      where,
      _sum: { amountDue: true, amountPaid: true, remainingAmount: true },
      _count: { id: true },
    }),
  ]);

  return NextResponse.json({
    payments,
    summary: {
      totalDue: summary._sum.amountDue ?? 0,
      totalPaid: summary._sum.amountPaid ?? 0,
      totalRemaining: summary._sum.remainingAmount ?? 0,
      count: summary._count.id,
    },
  });
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;

  try {
    const body = await request.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات الدفع غير صحيحة" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const student = await prisma.student.findFirst({
      where: { id: data.studentId, tenantId, deletedAt: null },
    });
    if (!student) {
      return NextResponse.json({ error: "الطالب مش موجود" }, { status: 404 });
    }

    const amountPaid = Math.min(data.amountPaid, data.amountDue);
    const remainingAmount = Math.max(0, data.amountDue - amountPaid);
    const status =
      remainingAmount === 0
        ? "PAID"
        : amountPaid > 0
          ? "PARTIAL"
          : "UNPAID";

    const payment = await prisma.payment.create({
      data: {
        tenantId,
        studentId: student.id,
        groupId: data.groupId || student.groupId || null,
        amountDue: data.amountDue,
        amountPaid,
        remainingAmount,
        status,
        billingMonth: data.billingMonth,
        paymentMethod: data.paymentMethod,
        receiptNumber: generateReceiptNumber(),
        notes: data.notes || null,
      },
      include: {
        student: { select: { id: true, fullName: true, phone: true, barcode: true } },
        group: { select: { id: true, name: true } },
      },
    });

    // Auto-dispatch WhatsApp payment receipt to parent (PREMIUM)
    const centerName = guard.auth.teacher.profile?.centerName || "السنتر";
    void dispatchAutomatedWhatsApp({
      tenantId,
      studentId: student.id,
      recipientPhone: student.guardianPhone || student.phone,
      eventType: "PAYMENT",
      messageBody: `السلام عليكم ولي أمر الطالب/ة ${student.fullName}،\nتم تسجيل دفعة مالية لشهر ${data.billingMonth} في ${centerName}:\n• المدفوع: ${amountPaid} ج.م\n• المتبقي: ${remainingAmount} ج.م\n• رقم الإيصال: ${payment.receiptNumber}`,
    });

    return NextResponse.json(
      { ok: true, payment, message: "تم تسجيل الدفع وإصدار الإيصال بنجاح" },
      { status: 201 }
    );
  } catch (error) {
    console.error("[teacher/payments POST]", error);
    return NextResponse.json({ error: "تعذر تسجيل الدفع" }, { status: 500 });
  }
}
