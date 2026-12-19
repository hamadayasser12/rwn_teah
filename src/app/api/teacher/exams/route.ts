import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { examSchema } from "@/lib/validations";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId");

  const where: Record<string, unknown> = { tenantId };
  if (groupId && groupId !== "ALL") where.groupId = groupId;

  const exams = await prisma.exam.findMany({
    where,
    orderBy: { examDate: "desc" },
    include: {
      group: { select: { id: true, name: true, gradeLevel: true } },
      results: {
        orderBy: [{ rank: "asc" }, { score: "desc" }],
        include: {
          student: { select: { id: true, fullName: true, barcode: true } },
        },
      },
    },
  });

  const enriched = exams.map((e) => {
    const count = e.results.length;
    const avgPercentage =
      count > 0
        ? Math.round(
            (e.results.reduce((s, r) => s + r.percentage, 0) / count) * 10
          ) / 10
        : 0;
    const highestScore =
      count > 0 ? Math.max(...e.results.map((r) => r.score)) : 0;
    const lowestScore =
      count > 0 ? Math.min(...e.results.map((r) => r.score)) : 0;

    return {
      ...e,
      stats: {
        gradedCount: count,
        avgPercentage,
        highestScore,
        lowestScore,
      },
    };
  });

  return NextResponse.json({ exams: enriched });
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;

  try {
    const body = await request.json();
    const parsed = examSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات الامتحان غير صحيحة" },
        { status: 400 }
      );
    }

    const group = await prisma.group.findFirst({
      where: { id: parsed.data.groupId, tenantId },
    });
    if (!group) {
      return NextResponse.json({ error: "المجموعة المختارة مش موجودة" }, { status: 404 });
    }

    const exam = await prisma.exam.create({
      data: {
        tenantId,
        groupId: parsed.data.groupId,
        title: parsed.data.title,
        examDate: new Date(parsed.data.examDate),
        maxScore: parsed.data.maxScore,
        passingScore: parsed.data.passingScore ?? parsed.data.maxScore * 0.5,
        notes: parsed.data.notes || null,
      },
      include: {
        group: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(
      { ok: true, exam, message: "تم إنشاء الامتحان بنجاح" },
      { status: 201 }
    );
  } catch (error) {
    console.error("[teacher/exams POST]", error);
    return NextResponse.json({ error: "تعذر إنشاء الامتحان" }, { status: 500 });
  }
}
