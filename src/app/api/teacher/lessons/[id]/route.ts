import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { lessonSchema } from "@/lib/validations";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const { tenantId } = guard.auth;

  const lesson = await prisma.lesson.findFirst({
    where: { id, tenantId },
    include: {
      group: {
        include: {
          students: {
            where: { status: "ACTIVE", deletedAt: null },
            orderBy: { fullName: "asc" },
          },
        },
      },
      attendance: {
        orderBy: { scannedAt: "desc" },
        include: {
          student: { select: { id: true, fullName: true, barcode: true, phone: true } },
        },
      },
    },
  });

  if (!lesson) {
    return NextResponse.json({ error: "الحصة مش موجودة" }, { status: 404 });
  }

  return NextResponse.json({ lesson });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const existing = await prisma.lesson.findFirst({
    where: { id, tenantId: guard.auth.tenantId },
  });
  if (!existing) {
    return NextResponse.json({ error: "الحصة مش موجودة" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = lessonSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات التعديل غير صحيحة" },
      { status: 400 }
    );
  }

  const updated = await prisma.lesson.update({
    where: { id },
    data: {
      title: parsed.data.title ?? existing.title,
      lessonDate: parsed.data.lessonDate
        ? new Date(parsed.data.lessonDate)
        : existing.lessonDate,
      startTime: parsed.data.startTime ?? existing.startTime,
      endTime: parsed.data.endTime !== undefined ? parsed.data.endTime : existing.endTime,
      status: parsed.data.status ?? existing.status,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
    },
  });

  return NextResponse.json({ ok: true, lesson: updated, message: "تم تحديث الحصة بنجاح" });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const existing = await prisma.lesson.findFirst({
    where: { id, tenantId: guard.auth.tenantId },
  });
  if (!existing) {
    return NextResponse.json({ error: "الحصة مش موجودة" }, { status: 404 });
  }

  await prisma.lesson.delete({ where: { id } });
  return NextResponse.json({ ok: true, message: "تم حذف الحصة بنجاح" });
}
