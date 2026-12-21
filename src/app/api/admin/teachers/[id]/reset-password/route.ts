import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  hashPassword,
  requireSuperAdmin,
  revokeAllUserSessions,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const customPassword = body.newPassword ? String(body.newPassword).trim() : "";

    if (customPassword && customPassword.length < 8) {
      return NextResponse.json(
        { error: "كلمة المرور لازم تكون ٨ حروف أو أرقام على الأقل" },
        { status: 400 }
      );
    }

    const teacher = await prisma.teacher.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!teacher) {
      return NextResponse.json({ error: "المدرس غير موجود" }, { status: 404 });
    }

    const newPassword =
      customPassword || `RWN${crypto.randomInt(100000, 999999)}`;
    const passwordHash = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: teacher.userId },
      data: { passwordHash },
    });

    await revokeAllUserSessions(teacher.userId);

    await logAudit({
      actorUserId: guard.auth.user.id,
      tenantId: teacher.tenantId,
      action: "ADMIN_RESET_TEACHER_PASSWORD",
      entityType: "Teacher",
      entityId: teacher.id,
    });

    return NextResponse.json({
      ok: true,
      temporaryPassword: newPassword,
      message: "تم إعادة تعيين كلمة مرور المدرس بنجاح",
    });
  } catch (error) {
    console.error("[admin/teachers/[id]/reset-password POST]", error);
    return NextResponse.json(
      { error: "تعذر إعادة تعيين كلمة المرور" },
      { status: 500 }
    );
  }
}
