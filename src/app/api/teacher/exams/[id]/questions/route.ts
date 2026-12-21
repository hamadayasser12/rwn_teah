import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hasFeature, requireApprovedTeacher } from "@/lib/auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;
  const { auth } = guard;

  const { id } = await context.params;
  const exam = await prisma.exam.findFirst({
    where: { id, tenantId: auth.tenantId },
    include: {
      group: { select: { id: true, name: true } },
      questions: { orderBy: { orderIndex: "asc" } },
      results: {
        include: { student: { select: { id: true, fullName: true, barcode: true } } },
        orderBy: { score: "desc" },
      },
    },
  });

  if (!exam) {
    return NextResponse.json({ error: "الامتحان غير موجود" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, exam });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;
  const { auth } = guard;

  if (!hasFeature(auth, "online_exams_addon")) {
    return NextResponse.json(
      { error: "الامتحانات الإلكترونية والتصحيح التلقائي متاحة في الباقة المميزة (PREMIUM) فقط" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const exam = await prisma.exam.findFirst({
    where: { id, tenantId: auth.tenantId },
  });
  if (!exam) {
    return NextResponse.json({ error: "الامتحان غير موجود" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const questions = Array.isArray(body.questions) ? body.questions : [];
  const durationMinutes = body.durationMinutes ? Number(body.durationMinutes) : 30;
  const isPublished = body.isPublished !== false;

  if (questions.length === 0) {
    return NextResponse.json(
      { error: "أضف سؤال واحد على الأقل للامتحان الإلكتروني" },
      { status: 400 }
    );
  }

  const cleaned = questions.map(
    (
      q: {
        questionText?: string;
        options?: string[];
        correctIndex?: number;
        difficulty?: string;
        explanation?: string | null;
        points?: number;
      },
      idx: number
    ) => {
      const opts = Array.isArray(q.options)
        ? q.options.map((o) => String(o || "").trim()).filter(Boolean)
        : [];
      const correctIndex = Math.max(0, Math.min(opts.length - 1, Number(q.correctIndex ?? 0)));
      const points = Math.max(0.5, Math.round(Number(q.points ?? 1) * 100) / 100);
      const difficulty =
        q.difficulty === "EASY" || q.difficulty === "HARD" ? q.difficulty : "MEDIUM";
      return {
        examId: exam.id,
        orderIndex: idx,
        questionText: String(q.questionText || "").trim(),
        optionsJson: opts,
        correctIndex,
        difficulty,
        explanation: q.explanation ? String(q.explanation).trim().slice(0, 600) : null,
        points,
      };
    }
  );

  if (cleaned.some((q: { questionText: string; optionsJson: string[] }) => !q.questionText || q.optionsJson.length < 2)) {
    return NextResponse.json(
      { error: "كل سؤال لازم يكون فيه نص السؤال واختيارين على الأقل" },
      { status: 400 }
    );
  }

  const totalPoints = cleaned.reduce(
    (sum: number, q: { points: number }) => sum + q.points,
    0
  );
  const publicCode =
    exam.publicCode || `EX${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  await prisma.$transaction(async (tx) => {
    await tx.examQuestion.deleteMany({ where: { examId: exam.id } });
    await tx.examQuestion.createMany({ data: cleaned });
    await tx.exam.update({
      where: { id: exam.id },
      data: {
        isOnline: true,
        isPublished,
        publicCode,
        durationMinutes,
        maxScore: totalPoints,
      },
    });
  });

  const updated = await prisma.exam.findUnique({
    where: { id: exam.id },
    include: {
      questions: { orderBy: { orderIndex: "asc" } },
      group: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({
    ok: true,
    exam: updated,
    publicUrl: `/exam/${publicCode}`,
  });
}
