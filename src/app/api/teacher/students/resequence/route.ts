import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

/**
 * Re-assigns sequential numeric student codes (201, 202, 203, ...)
 * to students that still have old non-numeric codes (e.g. RWN-XXXX),
 * or optionally re-numbers all active students in creation order.
 */
export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { auth } = guard;
  if (auth.user.role !== "TEACHER") {
    return NextResponse.json(
      { error: "إعادة ترقيم أكواد الطلاب متاحة لحساب المدرس الرئيسي فقط" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const onlyLegacy = body.onlyLegacy !== false;
    const startFrom =
      Number.isFinite(Number(body.startFrom)) && Number(body.startFrom) >= 100
        ? Math.floor(Number(body.startFrom))
        : 201;

    const students = await prisma.student.findMany({
      where: { tenantId: auth.tenantId, deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, barcode: true },
    });

    const usedNumeric = new Set<number>();
    for (const s of students) {
      if (/^\d+$/.test(s.barcode.trim())) {
        usedNumeric.add(Number.parseInt(s.barcode.trim(), 10));
      }
    }

    const targets = onlyLegacy
      ? students.filter((s) => !/^\d+$/.test(s.barcode.trim()))
      : students;

    let nextCode = startFrom;
    let updatedCount = 0;

    await prisma.$transaction(async (tx) => {
      if (!onlyLegacy) {
        // Assign temporary unique codes first to avoid unique-index collisions
        for (const s of targets) {
          await tx.student.update({
            where: { id: s.id },
            data: { barcode: `TMP-${s.id.slice(0, 8)}` },
          });
        }
        usedNumeric.clear();
      }

      for (const s of targets) {
        while (usedNumeric.has(nextCode)) {
          nextCode += 1;
        }
        await tx.student.update({
          where: { id: s.id },
          data: { barcode: String(nextCode) },
        });
        usedNumeric.add(nextCode);
        nextCode += 1;
        updatedCount += 1;
      }
    });

    await logAudit({
      actorUserId: auth.user.id,
      tenantId: auth.tenantId,
      action: "STUDENTS_RESEQUENCED_CODES",
      entityType: "Student",
      details: { updatedCount, startFrom, onlyLegacy },
    });

    return NextResponse.json({
      ok: true,
      updatedCount,
      message: `تم تحديث أكواد ${updatedCount} طالب لأرقام متسلسلة بنجاح (تبدأ من ${startFrom})`,
    });
  } catch (error) {
    console.error("[students/resequence POST]", error);
    return NextResponse.json(
      { error: "تعذر إعادة ترقيم أكواد الطلاب" },
      { status: 500 }
    );
  }
}
