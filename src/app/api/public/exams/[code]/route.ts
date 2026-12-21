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
            teacherProfiles: { take: 1, select: { fullName: true, centerName: true, subject: true } },
          },
        },
        questions: {
          orderBy: { orderIndex: "asc" },
          select: {
            id: true,
            orderIndex: true,
            questionText: true,
            optionsJson: true,
            points: true,
          },
        },
      },
    });

    if (!exam) {
      return NextResponse.json(
        { error: "الامتحان غير موجود أو لم يتم نشره بعد" },
        { status: 404 }
      );
    }

    const profile = exam.tenant.teacherProfiles[0] ?? null;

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
        teacherName: profile?.fullName ?? "",
        centerName: profile?.centerName ?? exam.tenant.name,
        subject: profile?.subject ?? "",
        questions: exam.questions.map((q) => ({
          id: q.id,
          orderIndex: q.orderIndex,
          questionText: q.questionText,
          options: Array.isArray(q.optionsJson) ? (q.optionsJson as string[]) : [],
          points: q.points,
        })),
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
    const studentCode = String(body.studentCode || "").trim();
    const answers = (body.answers || {}) as Record<string, number>;

    if (!studentCode) {
      return NextResponse.json(
        { error: "اكتب كود الطالب (الباركود) أو رقم موبايل الطالب" },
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
            teacherProfiles: { take: 1, select: { fullName: true, centerName: true } },
          },
        },
      },
    });

    if (!exam) {
      return NextResponse.json({ error: "الامتحان غير متاح" }, { status: 404 });
    }

    const student = await prisma.student.findFirst({
      where: {
        tenantId: exam.tenantId,
        deletedAt: null,
        OR: [
          { barcode: { equals: studentCode, mode: "insensitive" } },
          { phone: studentCode },
        ],
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "كود الطالب أو الرقم غير مسجل لدى المدرس. تأكد من الكود وحاول تاني." },
        { status: 404 }
      );
    }

    // Auto-grade every question
    let score = 0;
    let totalPoints = 0;
    let correctCount = 0;
    const detailedAnswers: Array<{
      questionId: string;
      selectedIndex: number | null;
      correctIndex: number;
      isCorrect: boolean;
      pointsEarned: number;
    }> = [];

    for (const q of exam.questions) {
      totalPoints += q.points;
      const selected =
        typeof answers[q.id] === "number" ? answers[q.id] : null;
      const isCorrect = selected !== null && selected === q.correctIndex;
      const pointsEarned = isCorrect ? q.points : 0;
      if (isCorrect) {
        score += q.points;
        correctCount += 1;
      }
      detailedAnswers.push({
        questionId: q.id,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        isCorrect,
        pointsEarned,
      });
    }

    const maxScore = totalPoints > 0 ? totalPoints : exam.maxScore;
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;

    // Save auto-graded ExamResult automatically
    const savedResult = await prisma.examResult.upsert({
      where: {
        examId_studentId: {
          examId: exam.id,
          studentId: student.id,
        },
      },
      update: {
        score,
        percentage,
        answersJson: detailedAnswers,
        autoGraded: true,
        notes: `تصحيح تلقائي (${correctCount}/${exam.questions.length})`,
      },
      create: {
        tenantId: exam.tenantId,
        examId: exam.id,
        studentId: student.id,
        score,
        percentage,
        answersJson: detailedAnswers,
        autoGraded: true,
        notes: `تصحيح تلقائي (${correctCount}/${exam.questions.length})`,
      },
    });

    // Recompute rankings automatically for this exam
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

    // Trigger automated WhatsApp to parent in background
    const centerName =
      exam.tenant.teacherProfiles[0]?.centerName || exam.tenant.name;
    const passed =
      exam.passingScore !== null ? score >= exam.passingScore : percentage >= 50;
    const waMessage = `السلام عليكم ولي أمر الطالب/ة ${student.fullName}،\nتم تصحيح امتحان "${exam.title}" تلقائياً في ${centerName}:\n• الدرجة: ${score} / ${maxScore}\n• النسبة: ${percentage}%\n• الترتيب: #${myRank}\n• النتيجة: ${passed ? "ناجح ✅" : "يحتاج متابعة ⚠️"}`;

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
        score,
        maxScore,
        percentage,
        rank: myRank,
        totalStudents: allResults.length,
        correctCount,
        totalQuestions: exam.questions.length,
        passed,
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
