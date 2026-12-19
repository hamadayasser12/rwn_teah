import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { groupSchema } from "@/lib/validations";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;

  const groups = await prisma.group.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: {
          students: { where: { deletedAt: null, status: "ACTIVE" } },
          lessons: true,
          exams: true,
        },
      },
      payments: {
        select: { amountPaid: true, remainingAmount: true, status: true },
      },
      attendance: {
        select: { status: true },
      },
    },
  });

  const formatted = groups.map((g) => {
    const totalPaid = g.payments.reduce((s, p) => s + p.amountPaid, 0);
    const totalRemaining = g.payments.reduce((s, p) => s + p.remainingAmount, 0);
    const totalAtt = g.attendance.length;
    const presentAtt = g.attendance.filter(
      (a) => a.status === "PRESENT" || a.status === "LATE"
    ).length;
    const attendanceRate = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 0;

    return {
      id: g.id,
      name: g.name,
      gradeLevel: g.gradeLevel,
      subject: g.subject,
      scheduleText: g.scheduleText,
      monthlyFee: g.monthlyFee,
      maxStudents: g.maxStudents,
      isActive: g.isActive,
      notes: g.notes,
      createdAt: g.createdAt,
      studentsCount: g._count.students,
      lessonsCount: g._count.lessons,
      examsCount: g._count.exams,
      totalPaid,
      totalRemaining,
      attendanceRate,
    };
  });

  return NextResponse.json({ groups: formatted });
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = groupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات المجموعة غير صحيحة" },
        { status: 400 }
      );
    }

    const group = await prisma.group.create({
      data: {
        tenantId: guard.auth.tenantId,
        name: parsed.data.name,
        gradeLevel: parsed.data.gradeLevel,
        subject: parsed.data.subject || guard.auth.teacher.profile?.subject || null,
        scheduleText: parsed.data.scheduleText,
        monthlyFee: parsed.data.monthlyFee,
        maxStudents: parsed.data.maxStudents ?? null,
        isActive: parsed.data.isActive ?? true,
        notes: parsed.data.notes || null,
      },
    });

    await logAudit({
      actorUserId: guard.auth.user.id,
      tenantId: guard.auth.tenantId,
      action: "GROUP_CREATED",
      entityType: "Group",
      entityId: group.id,
      details: { name: group.name },
    });

    return NextResponse.json(
      { ok: true, group, message: "تم إنشاء المجموعة بنجاح" },
      { status: 201 }
    );
  } catch (error) {
    console.error("[teacher/groups POST]", error);
    return NextResponse.json({ error: "تعذر إنشاء المجموعة" }, { status: 500 });
  }
}
