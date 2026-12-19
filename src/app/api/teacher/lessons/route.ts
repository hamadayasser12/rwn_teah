import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { lessonSchema } from "@/lib/validations";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId");
  const status = searchParams.get("status");

  const where: Record<string, unknown> = { tenantId };
  if (groupId && groupId !== "ALL") where.groupId = groupId;
  if (status && ["SCHEDULED", "ACTIVE", "COMPLETED", "CANCELLED"].includes(status)) {
    where.status = status;
  }

  const lessons = await prisma.lesson.findMany({
    where,
    orderBy: [{ lessonDate: "desc" }, { startTime: "desc" }],
    include: {
      group: {
        select: {
          id: true,
          name: true,
          gradeLevel: true,
          _count: { select: { students: { where: { status: "ACTIVE", deletedAt: null } } } },
        },
      },
      _count: { select: { attendance: true } },
    },
  });

  return NextResponse.json({ lessons });
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;

  try {
    const body = await request.json();
    const parsed = lessonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات الحصة غير صحيحة" },
        { status: 400 }
      );
    }

    const group = await prisma.group.findFirst({
      where: { id: parsed.data.groupId, tenantId },
    });
    if (!group) {
      return NextResponse.json({ error: "المجموعة المختارة مش موجودة" }, { status: 404 });
    }

    const lesson = await prisma.lesson.create({
      data: {
        tenantId,
        groupId: parsed.data.groupId,
        title: parsed.data.title,
        lessonDate: new Date(parsed.data.lessonDate),
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime || null,
        status: parsed.data.status || "ACTIVE",
        notes: parsed.data.notes || null,
      },
      include: {
        group: { select: { id: true, name: true, gradeLevel: true } },
      },
    });

    return NextResponse.json(
      { ok: true, lesson, message: "تم إنشاء الحصة بنجاح" },
      { status: 201 }
    );
  } catch (error) {
    console.error("[teacher/lessons POST]", error);
    return NextResponse.json({ error: "تعذر إنشاء الحصة" }, { status: 500 });
  }
}
