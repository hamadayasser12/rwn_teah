import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getNextSequentialStudentCode } from "@/lib/student-code";
import { studentSchema } from "@/lib/validations";
import type { StudentStatus } from "@/generated/prisma/client";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const groupId = searchParams.get("groupId");
  const status = searchParams.get("status");

  const where: Record<string, unknown> = {
    tenantId,
    deletedAt: null,
  };

  if (groupId && groupId !== "ALL") {
    where.groupId = groupId;
  }

  if (status && ["ACTIVE", "ARCHIVED", "SUSPENDED"].includes(status)) {
    where.status = status as StudentStatus;
  } else if (status !== "ALL") {
    where.status = { not: "ARCHIVED" };
  }

  if (q) {
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
      { guardianPhone: { contains: q, mode: "insensitive" } },
      { barcode: { contains: q, mode: "insensitive" } },
      { gradeLevel: { contains: q, mode: "insensitive" } },
    ];
  }

  const students = await prisma.student.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      group: { select: { id: true, name: true, monthlyFee: true } },
      _count: {
        select: { attendance: true, payments: true, examResults: true },
      },
    },
  });

  return NextResponse.json({ students });
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;

  try {
    const body = await request.json();
    const parsed = studentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات الطالب غير صحيحة" },
        { status: 400 }
      );
    }

    // Enforce dynamic subscription maxStudents limit
    const maxStudents = guard.auth.teacher.subscription?.maxStudents ?? 200;
    const currentCount = await prisma.student.count({
      where: { tenantId, deletedAt: null, status: { not: "ARCHIVED" } },
    });
    if (currentCount >= maxStudents) {
      return NextResponse.json(
        {
          error: `وصلت للحد الأقصى للطلاب في باقتك (${maxStudents} طالب). تواصل مع إدارة RWN Tech للترقية.`,
        },
        { status: 403 }
      );
    }

    // Verify group belongs to this tenant
    if (parsed.data.groupId) {
      const grp = await prisma.group.findFirst({
        where: { id: parsed.data.groupId, tenantId },
      });
      if (!grp) {
        return NextResponse.json({ error: "المجموعة المختارة مش موجودة" }, { status: 400 });
      }
    }

    // Generate clean sequential student code (201, 202, 203, ...) for this tenant
    let barcode =
      parsed.data.barcode?.trim() || (await getNextSequentialStudentCode(tenantId));
    for (let i = 0; i < 5; i++) {
      const exists = await prisma.student.findUnique({
        where: { tenantId_barcode: { tenantId, barcode } },
      });
      if (!exists) break;
      barcode = await getNextSequentialStudentCode(tenantId);
    }

    const student = await prisma.student.create({
      data: {
        tenantId,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        guardianPhone: parsed.data.guardianPhone,
        gradeLevel: parsed.data.gradeLevel,
        groupId: parsed.data.groupId || null,
        status: parsed.data.status || "ACTIVE",
        barcode,
        avatarFileId: parsed.data.avatarFileId || null,
        avatarUrl: parsed.data.avatarUrl || null,
        notes: parsed.data.notes || null,
      },
      include: {
        group: { select: { id: true, name: true, monthlyFee: true } },
      },
    });

    await logAudit({
      actorUserId: guard.auth.user.id,
      tenantId,
      action: "STUDENT_CREATED",
      entityType: "Student",
      entityId: student.id,
      details: { fullName: student.fullName, barcode: student.barcode },
    });

    return NextResponse.json(
      { ok: true, student, message: "تم إضافة الطالب بنجاح" },
      { status: 201 }
    );
  } catch (error) {
    console.error("[teacher/students POST]", error);
    return NextResponse.json({ error: "تعذر إضافة الطالب" }, { status: 500 });
  }
}
