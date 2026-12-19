import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { groupSchema } from "@/lib/validations";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const group = await prisma.group.findFirst({
    where: { id, tenantId: guard.auth.tenantId },
    include: {
      students: {
        where: { deletedAt: null },
        orderBy: { fullName: "asc" },
      },
      lessons: {
        orderBy: { lessonDate: "desc" },
        take: 15,
      },
    },
  });

  if (!group) {
    return NextResponse.json({ error: "المجموعة مش موجودة" }, { status: 404 });
  }

  return NextResponse.json({ group });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const existing = await prisma.group.findFirst({
    where: { id, tenantId: guard.auth.tenantId },
  });
  if (!existing) {
    return NextResponse.json({ error: "المجموعة مش موجودة" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = groupSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات التعديل غير صحيحة" },
      { status: 400 }
    );
  }

  const updated = await prisma.group.update({
    where: { id },
    data: {
      name: parsed.data.name ?? existing.name,
      gradeLevel: parsed.data.gradeLevel ?? existing.gradeLevel,
      subject: parsed.data.subject !== undefined ? parsed.data.subject : existing.subject,
      scheduleText: parsed.data.scheduleText ?? existing.scheduleText,
      monthlyFee: parsed.data.monthlyFee ?? existing.monthlyFee,
      maxStudents:
        parsed.data.maxStudents !== undefined
          ? parsed.data.maxStudents
          : existing.maxStudents,
      isActive: parsed.data.isActive ?? existing.isActive,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
    },
  });

  return NextResponse.json({ ok: true, group: updated, message: "تم تحديث المجموعة بنجاح" });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const existing = await prisma.group.findFirst({
    where: { id, tenantId: guard.auth.tenantId },
  });
  if (!existing) {
    return NextResponse.json({ error: "المجموعة مش موجودة" }, { status: 404 });
  }

  await prisma.group.delete({ where: { id } });
  return NextResponse.json({ ok: true, message: "تم حذف المجموعة بنجاح" });
}
