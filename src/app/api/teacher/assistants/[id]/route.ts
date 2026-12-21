import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  hashPassword,
  requireApprovedTeacher,
  revokeAllUserSessions,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { auth } = guard;
  if (auth.user.role !== "TEACHER") {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.teacherAssistant.findFirst({
      where: { id, tenantId: auth.tenantId, teacherId: auth.teacher.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "المساعد غير موجود" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const data: Record<string, unknown> = {};

    if (typeof body.isActive === "boolean") {
      data.isActive = body.isActive;
      await prisma.user.update({
        where: { id: existing.userId },
        data: { isActive: body.isActive },
      });
      if (!body.isActive) {
        await revokeAllUserSessions(existing.userId);
      }
    }

    if (body.jobTitle) {
      data.jobTitle = String(body.jobTitle).trim();
    }

    if (body.permissions) {
      data.permissionsJson = {
        students: Boolean(body.permissions.students),
        groups: Boolean(body.permissions.groups),
        lessons: Boolean(body.permissions.lessons),
        attendance: Boolean(body.permissions.attendance),
        payments: Boolean(body.permissions.payments),
        exams: Boolean(body.permissions.exams),
        reports: Boolean(body.permissions.reports),
      };
    }

    if (body.newPassword && String(body.newPassword).length >= 8) {
      const passwordHash = await hashPassword(String(body.newPassword));
      await prisma.user.update({
        where: { id: existing.userId },
        data: { passwordHash },
      });
      await revokeAllUserSessions(existing.userId);
    }

    const updated = await prisma.teacherAssistant.update({
      where: { id: existing.id },
      data,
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

    await logAudit({
      actorUserId: auth.user.id,
      tenantId: auth.tenantId,
      action: "TEACHER_UPDATED_ASSISTANT",
      entityType: "TeacherAssistant",
      entityId: updated.id,
    });

    return NextResponse.json({ ok: true, assistant: updated });
  } catch (error) {
    console.error("[teacher/assistants/[id] PATCH]", error);
    return NextResponse.json({ error: "تعذر التحديث" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { auth } = guard;
  if (auth.user.role !== "TEACHER") {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.teacherAssistant.findFirst({
    where: { id, tenantId: auth.tenantId, teacherId: auth.teacher.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "المساعد غير موجود" }, { status: 404 });
  }

  await revokeAllUserSessions(existing.userId);
  await prisma.user.delete({ where: { id: existing.userId } });

  await logAudit({
    actorUserId: auth.user.id,
    tenantId: auth.tenantId,
    action: "TEACHER_DELETED_ASSISTANT",
    entityType: "TeacherAssistant",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
