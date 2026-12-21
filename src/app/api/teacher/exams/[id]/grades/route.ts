import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { dispatchAutomatedWhatsApp } from "@/lib/whatsapp";
import { examGradesBatchSchema } from "@/lib/validations";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const { tenantId } = guard.auth;

  const exam = await prisma.exam.findFirst({
    where: { id, tenantId },
  });
  if (!exam) {
    return NextResponse.json({ error: "الامتحان مش موجود" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = examGradesBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "الدرجات غير صحيحة" },
        { status: 400 }
      );
    }

    // Verify all students belong strictly to this tenant
    const studentIds = parsed.data.grades.map((g) => g.studentId);
    const validStudents = await prisma.student.findMany({
      where: { tenantId, id: { in: studentIds }, deletedAt: null },
      select: { id: true },
    });
    const validSet = new Set(validStudents.map((s) => s.id));

    for (const g of parsed.data.grades) {
      if (!validSet.has(g.studentId)) {
        return NextResponse.json(
          { error: "في طالب مش موجود في حسابك" },
          { status: 400 }
        );
      }
      if (g.score > exam.maxScore) {
        return NextResponse.json(
          { error: `الدرجة مينفعش تزيد عن الدرجة النهائية (${exam.maxScore})` },
          { status: 400 }
        );
      }
    }

    // Upsert grades and recalculate ranking across all students in this exam
    const results = await prisma.$transaction(async (tx) => {
      for (const g of parsed.data.grades) {
        const percentage =
          Math.round(((g.score / exam.maxScore) * 100) * 100) / 100;
        await tx.examResult.upsert({
          where: {
            examId_studentId: { examId: exam.id, studentId: g.studentId },
          },
          update: {
            score: g.score,
            percentage,
            notes: g.notes || null,
          },
          create: {
            tenantId,
            examId: exam.id,
            studentId: g.studentId,
            score: g.score,
            percentage,
            notes: g.notes || null,
          },
        });
      }

      const allResults = await tx.examResult.findMany({
        where: { examId: exam.id, tenantId },
        orderBy: [{ score: "desc" }, { createdAt: "asc" }],
      });

      let currentRank = 0;
      let prevScore: number | null = null;
      for (let i = 0; i < allResults.length; i++) {
        const row = allResults[i];
        if (prevScore === null || row.score < prevScore) {
          currentRank = i + 1;
          prevScore = row.score;
        }
        await tx.examResult.update({
          where: { id: row.id },
          data: { rank: currentRank },
        });
      }

      return tx.examResult.findMany({
        where: { examId: exam.id, tenantId },
        orderBy: [{ rank: "asc" }, { score: "desc" }],
        include: {
          student: { select: { id: true, fullName: true, barcode: true } },
        },
      });
    });

    // Auto-dispatch WhatsApp grade notifications to parents (PREMIUM)
    const centerName = guard.auth.teacher.profile?.centerName || "السنتر";
    const gradedStudentIds = parsed.data.grades.map((g) => g.studentId);
    const studentsForWa = await prisma.student.findMany({
      where: { id: { in: gradedStudentIds }, tenantId },
      select: { id: true, fullName: true, phone: true, guardianPhone: true },
    });
    const studentMap = new Map(studentsForWa.map((s) => [s.id, s]));
    for (const r of results) {
      if (!gradedStudentIds.includes(r.studentId)) continue;
      const st = studentMap.get(r.studentId);
      if (!st) continue;
      void dispatchAutomatedWhatsApp({
        tenantId,
        studentId: st.id,
        recipientPhone: st.guardianPhone || st.phone,
        eventType: "EXAM_GRADE",
        messageBody: `السلام عليكم ولي أمر الطالب/ة ${st.fullName}،\nتم رصد درجة امتحان "${exam.title}" في ${centerName}:\n• الدرجة: ${r.score} / ${exam.maxScore}\n• النسبة: ${r.percentage}%${r.rank ? `\n• الترتيب: #${r.rank}` : ""}`,
      });
    }

    return NextResponse.json({
      ok: true,
      results,
      message: "تم حفظ الدرجات وحساب النسب والترتيب بنجاح",
    });
  } catch (error) {
    console.error("[teacher/exams/[id]/grades POST]", error);
    return NextResponse.json({ error: "تعذر حفظ درجات الامتحان" }, { status: 500 });
  }
}
