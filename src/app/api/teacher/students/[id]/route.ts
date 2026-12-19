import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { studentSchema } from "@/lib/validations";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const student = await prisma.student.findFirst({
    where: { id, tenantId: guard.auth.tenantId, deletedAt: null },
    include: {
      group: true,
      attendance: {
        orderBy: { scannedAt: "desc" },
        take: 30,
        include: {
          lesson: { select: { title: true, lessonDate: true, startTime: true } },
        },
      },
      payments: {
        orderBy: { paidAt: "desc" },
        take: 24,
      },
      examResults: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          exam: { select: { title: true, examDate: true, maxScore: true } },
        },
      },
    },
  });

  if (!student) {
    return NextResponse.json({ error: "الطالب مش موجود" }, { status: 404 });
  }

  return NextResponse.json({ student });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const { tenantId } = guard.auth;

  const existing = await prisma.student.findFirst({
    where: { id, tenantId, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "الطالب مش موجود" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = studentSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "البيانات غير صحيحة" },
      { status: 400 }
    );
  }

  if (parsed.data.groupId) {
    const grp = await prisma.group.findFirst({
      where: { id: parsed.data.groupId, tenantId },
    });
    if (!grp) {
      return NextResponse.json({ error: "المجموعة مش موجودة" }, { status: 400 });
    }
  }

  const updated = await prisma.student.update({
    where: { id },
    data: {
      fullName: parsed.data.fullName ?? existing.fullName,
      phone: parsed.data.phone ?? existing.phone,
      guardianPhone: parsed.data.guardianPhone ?? existing.guardianPhone,
      gradeLevel: parsed.data.gradeLevel ?? existing.gradeLevel,
      groupId:
        parsed.data.groupId !== undefined ? parsed.data.groupId : existing.groupId,
      status: parsed.data.status ?? existing.status,
      avatarFileId:
        parsed.data.avatarFileId !== undefined
          ? parsed.data.avatarFileId
          : existing.avatarFileId,
      avatarUrl:
        parsed.data.avatarUrl !== undefined
          ? parsed.data.avatarUrl
          : existing.avatarUrl,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
    },
    include: {
      group: { select: { id: true, name: true, monthlyFee: true } },
    },
  });

  return NextResponse.json({
    ok: true,
    student: updated,
    message: "تم تحديث بيانات الطالب بنجاح",
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const existing = await prisma.student.findFirst({
    where: { id, tenantId: guard.auth.tenantId, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "الطالب مش موجود" }, { status: 404 });
  }

  // Archive instead of hard delete to protect attendance & payment history
  await prisma.student.update({
    where: { id },
    data: { status: "ARCHIVED" },
  });

  return NextResponse.json({ ok: true, message: "تم أرشفة الطالب بنجاح" });
}
