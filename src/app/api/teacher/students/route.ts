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
    select: {
      id: true,
      fullName: true,
      phone: true,
      guardianPhone: true,
      gradeLevel: true,
      groupId: true,
      status: true,
      barcode: true,
      enrolledAt: true,
      notes: true,
      group: { select: { id: true, name: true, monthlyFee: true } },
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

    // Enforce dynamic subscription maxStudents limit + check for duplicate student in parallel
    const maxStudents = guard.auth.teacher.subscription?.maxStudents ?? 200;
    const trimmedName = parsed.data.fullName.trim();
    const trimmedPhone = parsed.data.phone.trim();

    const [currentCount, duplicateStudent, grp] = await Promise.all([
      prisma.student.count({
        where: { tenantId, deletedAt: null, status: { not: "ARCHIVED" } },
      }),
      prisma.student.findFirst({
        where: {
          tenantId,
          deletedAt: null,
          phone: trimmedPhone,
          fullName: { equals: trimmedName, mode: "insensitive" },
        },
        select: { id: true, fullName: true, barcode: true },
      }),
      parsed.data.groupId
        ? prisma.group.findFirst({
            where: { id: parsed.data.groupId, tenantId },
            select: { id: true },
          })
        : Promise.resolve({ id: "none" }),
    ]);

    if (duplicateStudent) {
      return NextResponse.json(
        {
          error: `الطالب "${duplicateStudent.fullName}" متسجل قبل كده بنفس رقم الموبايل (كود: ${duplicateStudent.barcode})`,
          code: "DUPLICATE_STUDENT",
        },
        { status: 409 }
      );
    }

    if (currentCount >= maxStudents) {
      return NextResponse.json(
        {
          error: `وصلت للحد الأقصى للطلاب في باقتك (${maxStudents} طالب). تواصل مع إدارة RWN Tech للترقية.`,
        },
        { status: 403 }
      );
    }

    if (parsed.data.groupId && !grp) {
      return NextResponse.json({ error: "المجموعة المختارة مش موجودة" }, { status: 400 });
    }

    // Generate clean sequential student code (201, 202, 203, ...) with retry on concurrent P2002
    const requestedBarcode = parsed.data.barcode?.trim() || null;
    let student = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const barcode =
        requestedBarcode && attempt === 0
          ? requestedBarcode
          : await getNextSequentialStudentCode(tenantId);

      try {
        student = await prisma.student.create({
          data: {
            tenantId,
            fullName: trimmedName,
            phone: trimmedPhone,
            guardianPhone: parsed.data.guardianPhone.trim(),
            gradeLevel: parsed.data.gradeLevel.trim(),
            groupId: parsed.data.groupId || null,
            status: parsed.data.status || "ACTIVE",
            barcode,
            avatarFileId: parsed.data.avatarFileId || null,
            avatarUrl: parsed.data.avatarUrl || null,
            notes: parsed.data.notes?.trim() || null,
          },
          include: {
            group: { select: { id: true, name: true, monthlyFee: true } },
          },
        });
        break;
      } catch (err: unknown) {
        const prismaErr = err as { code?: string };
        if (prismaErr?.code === "P2002") {
          if (requestedBarcode && attempt === 0) {
            return NextResponse.json(
              { error: "كود الباركود ده مستخدم لطالب تاني قبل كده" },
              { status: 409 }
            );
          }
          continue;
        }
        throw err;
      }
    }

    if (!student) {
      return NextResponse.json(
        { error: "تعذر إنشاء كود فريد للطالب، جرب تاني" },
        { status: 409 }
      );
    }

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
