import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const existing = await prisma.payment.findFirst({
    where: { id, tenantId: guard.auth.tenantId },
  });
  if (!existing) {
    return NextResponse.json({ error: "سجل الدفع مش موجود" }, { status: 404 });
  }

  const body = await request.json();
  const extraAmount = Number(body.extraAmount ?? 0);
  if (!Number.isFinite(extraAmount) || extraAmount <= 0) {
    return NextResponse.json({ error: "اكتب مبلغ إضافي صحيح" }, { status: 400 });
  }

  const nextPaid = Math.min(existing.amountDue, existing.amountPaid + Math.round(extraAmount));
  const nextRemaining = Math.max(0, existing.amountDue - nextPaid);
  const nextStatus =
    nextRemaining === 0 ? "PAID" : nextPaid > 0 ? "PARTIAL" : "UNPAID";

  const updated = await prisma.payment.update({
    where: { id },
    data: {
      amountPaid: nextPaid,
      remainingAmount: nextRemaining,
      status: nextStatus,
      paidAt: new Date(),
      notes: body.notes ? String(body.notes) : existing.notes,
    },
    include: {
      student: { select: { id: true, fullName: true, phone: true } },
      group: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({
    ok: true,
    payment: updated,
    message: "تم تحديث الدفع وسداد المتبقي بنجاح",
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const existing = await prisma.payment.findFirst({
    where: { id, tenantId: guard.auth.tenantId },
  });
  if (!existing) {
    return NextResponse.json({ error: "سجل الدفع مش موجود" }, { status: 404 });
  }

  await prisma.payment.delete({ where: { id } });
  return NextResponse.json({ ok: true, message: "تم حذف سجل الدفع" });
}
