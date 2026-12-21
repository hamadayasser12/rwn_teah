import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { dispatchAutomatedWhatsApp } from "@/lib/whatsapp";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const exam = await prisma.exam.findFirst({
      where: {
        publicCode: code.trim().toUpperCase(),
        isOnline: true,
        isPublished: true,
      },
      include: {
        group: { select: { name: true } },
        tenant: {
          include: {
            teacherProfiles: {
              take: 1,
              select: { fullName: true, centerName: true, subject: true },
            },
          },
        },
        _count: { select: { questions: true } },
      },
    });

    if (!exam) {
      return NextResponse.json(
        { error: "الامتحان غير موجود أو لم يتم نشره بعد" },
        { status: 404 }
      );
    }

    const profile = exam.tenant.teacherProfiles[0] ?? null;

    // Intentionally omit questions until student verifies name + code and enters Lock Screen via POST /start
    return NextResponse.json({
      ok: true,
      exam: {
        id: exam.id,
        title: exam.title,
        publicCode: exam.publicCode,
        groupName: exam.group.name,
        maxScore: exam.maxScore,
        passingScore: exam.passingScore,
        durationMinutes: exam.durationMinutes ?? 30,
        questionCount: exam._count.questions,
        teacherName: profile?.fullName ?? "",
        centerName: profile?.centerName ?? exam.tenant.name,
        subject: profile?.subject ?? "",
      },
    });
  } catch (error) {
    console.error("[public/exams/[code] GET]", error);
    return NextResponse.json({ error: "تعذر تحميل الامتحان" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await request.json().catch(() => ({}));
    const attemptId = String(body.attemptId || "").trim();
    const answers = (body.answers || {}) as Record<string, number>;
    const forceSubmittedReason = body.forceSubmittedReason
      ? String(body.forceSubmittedReason).slice(0, 120)
      : null;

    if (!attemptId) {
      return NextResponse.json(
        { error: "لازم تبدأ الامتحان من شاشة البدء أولاً" },
        { status: 400 }
      );
    }

    const exam = await prisma.exam.findFirst({
      where: {
        publicCode: code.trim().toUpperCase(),
        isOnline: true,
        isPublished: true,
      },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        tenant: {
          include: {
            teacherProfiles: {
              take: 1,
              select: { fullName: true, centerName: true },
            },
          },
        },
      },
    });

    if (!exam) {
      return NextResponse.json({ error: "الامتحان غير متاح" }, { status: 404 });
    }

    const attempt = await prisma.examAttempt.findFirst({
      where: { id: attemptId, examId: exam.id },
      include: { student: true },
    });

    if (!attempt) {
      return NextResponse.json(
        { error: "جلسة الامتحان غير صالحة" },
        { status: 404 }
      );
    }

    if (attempt.status !== "IN_PROGRESS") {
      return NextResponse.json(
        { error: "تم تسليم هذا الامتحان بالفعل من قبل" },
        { status: 409 }
      );
    }

    const student = attempt.student;

    // Strict server-side auto-grading against authoritative DB questions
    let score = 0;
    let totalPoints = 0;
    let correctCount = 0;
    const detailedAnswers: Array<{
      questionId: string;
      questionText: string;
      options: string[];
      selectedIndex: number | null;
      correctIndex: number;
      isCorrect: boolean;
      pointsEarned: number;
      maxPoints: number;
      difficulty: string;
      explanation: string | null;
    }> = [];

    for (const q of exam.questions) {
      totalPoints += q.points;
      const opts = Array.isArray(q.optionsJson) ? (q.optionsJson as string[]) : [];
      const rawSelected = answers[q.id];
      const selected =
        typeof rawSelected === "number" &&
        Number.isInteger(rawSelected) &&
        rawSelected >= 0 &&
        rawSelected < opts.length
          ? rawSelected
          : null;
      const isCorrect = selected !== null && selected === q.correctIndex;
      const pointsEarned = isCorrect ? q.points : 0;
      if (isCorrect) {
        score += q.points;
        correctCount += 1;
      }
      detailedAnswers.push({
        questionId: q.id,
        questionText: q.questionText,
        options: opts,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        isCorrect,
        pointsEarned,
        maxPoints: q.points,
        difficulty: q.difficulty,
        explanation: q.explanation,
      });
    }

    score = Math.round(score * 100) / 100;
    const maxScore = Math.round((totalPoints > 0 ? totalPoints : exam.maxScore) * 100) / 100;
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;

    const noteParts = [`تصحيح تلقائي (${correctCount}/${exam.questions.length})`];
    if (attempt.violationCount > 0) {
      noteParts.push(`محاولات خروج: ${attempt.violationCount}`);
    }
    if (forceSubmittedReason) {
      noteParts.push(`تسليم تلقائي: ${forceSubmittedReason}`);
    }

    const [savedResult] = await prisma.$transaction([
      prisma.examResult.upsert({
        where: {
          examId_studentId: { examId: exam.id, studentId: student.id },
        },
        update: {
          score,
          percentage,
          answersJson: detailedAnswers,
          autoGraded: true,
          violationCount: attempt.violationCount,
          notes: noteParts.join(" • "),
        },
        create: {
          tenantId: exam.tenantId,
          examId: exam.id,
          studentId: student.id,
          score,
          percentage,
          answersJson: detailedAnswers,
          autoGraded: true,
          violationCount: attempt.violationCount,
          notes: noteParts.join(" • "),
        },
      }),
      prisma.examAttempt.update({
        where: { id: attempt.id },
        data: {
          status: forceSubmittedReason ? "FORCE_SUBMITTED" : "SUBMITTED",
          finishedAt: new Date(),
        },
      }),
    ]);

    // Recompute exact rankings for this exam
    const allResults = await prisma.examResult.findMany({
      where: { examId: exam.id },
      orderBy: [{ score: "desc" }, { createdAt: "asc" }],
      select: { id: true, score: true },
    });

    let myRank = 1;
    let currentRank = 1;
    for (let i = 0; i < allResults.length; i++) {
      if (i > 0 && allResults[i].score < allResults[i - 1].score) {
        currentRank = i + 1;
      }
      await prisma.examResult.update({
        where: { id: allResults[i].id },
        data: { rank: currentRank },
      });
      if (allResults[i].id === savedResult.id) {
        myRank = currentRank;
      }
    }

    // Auto-dispatch WhatsApp grade report to parent
    const centerName =
      exam.tenant.teacherProfiles[0]?.centerName || exam.tenant.name;
    const passed =
      exam.passingScore !== null ? score >= exam.passingScore : percentage >= 50;
    const waMessage = `السلام عليكم ولي أمر الطالب/ة ${student.fullName} (كود ${student.barcode})،\nتم تصحيح امتحان "${exam.title}" تلقائياً في ${centerName}:\n• الدرجة: ${score} / ${maxScore}\n• النسبة: ${percentage}%\n• الترتيب: #${myRank}\n• النتيجة: ${passed ? "ناجح ✅" : "يحتاج متابعة ⚠️"}${attempt.violationCount > 0 ? `\n• تنبيهات مغادرة الشاشة: ${attempt.violationCount}` : ""}`;

    void dispatchAutomatedWhatsApp({
      tenantId: exam.tenantId,
      studentId: student.id,
      recipientPhone: student.guardianPhone || student.phone,
      eventType: "EXAM_GRADE",
      messageBody: waMessage,
    });

    return NextResponse.json({
      ok: true,
      result: {
        studentName: student.fullName,
        studentCode: student.barcode,
        score,
        maxScore,
        percentage,
        rank: myRank,
        totalStudents: allResults.length,
        correctCount,
        totalQuestions: exam.questions.length,
        violationCount: attempt.violationCount,
        passed,
        review: detailedAnswers,
      },
    });
  } catch (error) {
    console.error("[public/exams/[code] POST]", error);
    return NextResponse.json(
      { error: "تعذر تسليم الامتحان حالياً" },
      { status: 500 }
    );
  }
}
