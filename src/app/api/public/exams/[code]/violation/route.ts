import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

const MAX_VIOLATIONS = 3;

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await request.json().catch(() => ({}));
    const attemptId = String(body.attemptId || "").trim();
    const reason = String(body.reason || "EXIT_ATTEMPT").slice(0, 80);

    if (!attemptId) {
      return NextResponse.json({ error: "معرف المحاولة مفقود" }, { status: 400 });
    }

    const attempt = await prisma.examAttempt.findFirst({
      where: {
        id: attemptId,
        exam: { publicCode: code.trim().toUpperCase() },
      },
    });

    if (!attempt || attempt.status !== "IN_PROGRESS") {
      return NextResponse.json({ ok: true, violationCount: attempt?.violationCount ?? 0, shouldForceSubmit: false });
    }

    const prevLogs = Array.isArray(attempt.violationLogJson)
      ? (attempt.violationLogJson as Array<{ reason: string; at: string }>)
      : [];
    const nextLogs = [...prevLogs, { reason, at: new Date().toISOString() }].slice(-20);
    const nextCount = attempt.violationCount + 1;

    await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: {
        violationCount: nextCount,
        violationLogJson: nextLogs,
      },
    });

    return NextResponse.json({
      ok: true,
      violationCount: nextCount,
      maxViolations: MAX_VIOLATIONS,
      shouldForceSubmit: nextCount >= MAX_VIOLATIONS,
    });
  } catch (error) {
    console.error("[public/exams/[code]/violation POST]", error);
    return NextResponse.json({ error: "تعذر تسجيل التنبيه" }, { status: 500 });
  }
}
