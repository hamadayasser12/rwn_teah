import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { doesStudentNameMatch } from "@/lib/student-code";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await request.json().catch(() => ({}));
    const studentName = String(body.studentName || "").trim();
    const studentCode = String(body.studentCode || "").trim();
    const gradeLevel = String(body.gradeLevel || "").trim();

    if (!studentName || studentName.length < 2) {
      return NextResponse.json(
        { error: "لازم تكتب اسمك الكامل قبل بدء الامتحان" },
        { status: 400 }
      );
    }
    if (!studentCode) {
      return NextResponse.json(
        { error: "لازم تكتب كود الطالب الخاص بيك (مثال: 201)" },
        { status: 400 }
      );
    }
    if (!gradeLevel || gradeLevel.length < 2) {
      return NextResponse.json(
        { error: "لازم تختار أو تكتب الصف الدراسي بتاعك قبل بدء الامتحان" },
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
        questions: {
          orderBy: { orderIndex: "asc" },
          select: {
            id: true,
            orderIndex: true,
            questionText: true,
            optionsJson: true,
            difficulty: true,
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

    if (exam.questions.length === 0) {
      return NextResponse.json(
        { error: "الامتحان لا يحتوي على أسئلة بعد" },
        { status: 400 }
      );
    }

    // Find student strictly by their code (201, 202, ... or barcode)
    const student = await prisma.student.findFirst({
      where: {
        tenantId: exam.tenantId,
        deletedAt: null,
        status: "ACTIVE",
        barcode: { equals: studentCode, mode: "insensitive" },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "كود الطالب ده مش مسجل عند المدرس. راجع الكود بتاعك (مثال: 201) وحاول تاني." },
        { status: 404 }
      );
    }

    // Verify entered name matches the student owning this code
    if (!doesStudentNameMatch(studentName, student.fullName)) {
      return NextResponse.json(
        {
          error:
            "الاسم المكتوب مش مطابق لصاحب الكود ده. اكتب اسمك الصحيح المسجل عند المدرس.",
        },
        { status: 403 }
      );
    }

    // Check if student already submitted this exam
    const existingResult = await prisma.examResult.findUnique({
      where: {
        examId_studentId: { examId: exam.id, studentId: student.id },
      },
    });
    if (existingResult) {
      return NextResponse.json(
        {
          error: `تم تسليم هذا الامتحان بالفعل لـ ${student.fullName} (الدرجة: ${existingResult.score} / ${exam.maxScore}) ولا يمكن إعادته.`,
          code: "ALREADY_SUBMITTED",
        },
        { status: 409 }
      );
    }

    const durationMinutes = Math.max(5, exam.durationMinutes ?? 30);
    const now = new Date();

    let attempt = await prisma.examAttempt.findUnique({
      where: {
        examId_studentId: { examId: exam.id, studentId: student.id },
      },
    });

    if (attempt && attempt.status !== "IN_PROGRESS") {
      return NextResponse.json(
        { error: "تم إنهاء محاولتك في هذا الامتحان بالفعل.", code: "ALREADY_SUBMITTED" },
        { status: 409 }
      );
    }

    if (!attempt) {
      const expiresAt = new Date(now.getTime() + durationMinutes * 60 * 1000);
      attempt = await prisma.examAttempt.create({
        data: {
          tenantId: exam.tenantId,
          examId: exam.id,
          studentId: student.id,
          enteredName: `${studentName} (${gradeLevel})`,
          startedAt: now,
          expiresAt,
          status: "IN_PROGRESS",
          violationCount: 0,
          violationLogJson: [],
        },
      });
    }

    const remainingSeconds = Math.max(
      0,
      Math.floor((attempt.expiresAt.getTime() - now.getTime()) / 1000)
    );

    return NextResponse.json({
      ok: true,
      attemptId: attempt.id,
      student: {
        fullName: student.fullName,
        barcode: student.barcode,
        gradeLevel: gradeLevel || student.gradeLevel,
      },
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      remainingSeconds,
      violationCount: attempt.violationCount,
      maxViolations: 3,
      questions: exam.questions.map((q) => ({
        id: q.id,
        orderIndex: q.orderIndex,
        questionText: q.questionText,
        options: Array.isArray(q.optionsJson) ? (q.optionsJson as string[]) : [],
        difficulty: q.difficulty,
        points: q.points,
      })),
    });
  } catch (error) {
    console.error("[public/exams/[code]/start POST]", error);
    return NextResponse.json(
      { error: "تعذر بدء الامتحان حالياً" },
      { status: 500 }
    );
  }
}
