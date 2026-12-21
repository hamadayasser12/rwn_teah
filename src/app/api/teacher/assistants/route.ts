import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword, requireApprovedTeacher } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { auth } = guard;
  if (auth.user.role !== "TEACHER") {
    return NextResponse.json(
      { error: "إدارة المساعدين والسكرتارية متاحة لحساب المدرس الرئيسي فقط" },
      { status: 403 }
    );
  }

  const assistants = await prisma.teacherAssistant.findMany({
    where: { tenantId: auth.tenantId, teacherId: auth.teacher.id },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ ok: true, assistants });
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { auth } = guard;
  if (auth.user.role !== "TEACHER") {
    return NextResponse.json(
      { error: "إضافة المساعدين متاحة لحساب المدرس الرئيسي فقط" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const password = String(body.password || "");
    const jobTitle = String(body.jobTitle || "سكرتير / مساعد").trim();
    const permissions = body.permissions || {
      students: true,
      groups: true,
      lessons: true,
      attendance: true,
      payments: true,
      exams: true,
      reports: false,
    };

    if (!fullName || !email || !phone || password.length < 8) {
      return NextResponse.json(
        { error: "أدخل الاسم والإيميل ورقم الموبايل وكلمة مرور ٨ حروف على الأقل" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
    });
    if (existing) {
      return NextResponse.json(
        { error: "البريد الإلكتروني أو رقم الموبايل مستخدم بالفعل في حساب آخر" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName,
          email,
          phone,
          passwordHash,
          role: "ASSISTANT",
          isActive: true,
        },
      });

      const assistant = await tx.teacherAssistant.create({
        data: {
          userId: user.id,
          teacherId: auth.teacher.id,
          tenantId: auth.tenantId,
          jobTitle,
          permissionsJson: {
            students: Boolean(permissions.students),
            groups: Boolean(permissions.groups),
            lessons: Boolean(permissions.lessons),
            attendance: Boolean(permissions.attendance),
            payments: Boolean(permissions.payments),
            exams: Boolean(permissions.exams),
            reports: Boolean(permissions.reports),
          },
          isActive: true,
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              isActive: true,
              lastLoginAt: true,
              createdAt: true,
            },
          },
        },
      });

      return assistant;
    });

    await logAudit({
      actorUserId: auth.user.id,
      tenantId: auth.tenantId,
      action: "TEACHER_CREATED_ASSISTANT",
      entityType: "TeacherAssistant",
      entityId: created.id,
      details: { email, phone, jobTitle },
    });

    return NextResponse.json({ ok: true, assistant: created }, { status: 201 });
  } catch (error) {
    console.error("[teacher/assistants POST]", error);
    return NextResponse.json(
      { error: "تعذر إنشاء حساب المساعد حالياً" },
      { status: 500 }
    );
  }
}
