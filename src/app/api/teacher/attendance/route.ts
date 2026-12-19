import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;
  const { searchParams } = new URL(request.url);
  const lessonId = searchParams.get("lessonId");
  const studentId = searchParams.get("studentId");

  const where: Record<string, unknown> = { tenantId };
  if (lessonId) where.lessonId = lessonId;
  if (studentId) where.studentId = studentId;

  const records = await prisma.attendance.findMany({
    where,
    orderBy: { scannedAt: "desc" },
    take: 200,
    include: {
      student: { select: { id: true, fullName: true, barcode: true, phone: true } },
      lesson: { select: { id: true, title: true, lessonDate: true, startTime: true } },
      group: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ records });
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;

  try {
    const body = await request.json();
    const lessonId = String(body.lessonId || "");
    const studentId = String(body.studentId || "");
    const status = ["PRESENT", "ABSENT", "LATE", "EXCUSED"].includes(body.status)
      ? body.status
      : "PRESENT";
    const notes = body.notes ? String(body.notes).trim() : null;

    const [lesson, student] = await Promise.all([
      prisma.lesson.findFirst({ where: { id: lessonId, tenantId } }),
      prisma.student.findFirst({ where: { id: studentId, tenantId, deletedAt: null } }),
    ]);

    if (!lesson || !student) {
      return NextResponse.json(
        { error: "الحصة أو الطالب مش موجود" },
        { status: 404 }
      );
    }

    const record = await prisma.attendance.upsert({
      where: { lessonId_studentId: { lessonId, studentId } },
      update: { status, notes, method: "MANUAL" },
      create: {
        tenantId,
        lessonId,
        studentId,
        groupId: lesson.groupId,
        status,
        method: "MANUAL",
        notes,
      },
      include: {
        student: { select: { id: true, fullName: true, barcode: true } },
      },
    });

    return NextResponse.json({
      ok: true,
      attendance: record,
      message: "تم تسجيل حضور الطالب بنجاح",
    });
  } catch (error) {
    console.error("[teacher/attendance POST]", error);
    return NextResponse.json({ error: "تعذر حفظ الحضور" }, { status: 500 });
  }
}
