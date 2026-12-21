import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  hashPassword,
  requireAuthenticatedUser,
  verifyPassword,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const guard = await requireAuthenticatedUser(request);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json().catch(() => ({}));
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "اكتب كلمة المرور الحالية وكلمة المرور الجديدة" },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "كلمة المرور الجديدة لازم تكون ٨ حروف أو أرقام على الأقل" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: guard.auth.user.id },
    });

    if (!user) {
      return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 });
    }

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "كلمة المرور الحالية غير صحيحة" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    await logAudit({
      actorUserId: user.id,
      tenantId: guard.auth.teacher?.tenantId ?? null,
      action: "USER_CHANGED_PASSWORD",
      entityType: "User",
      entityId: user.id,
    });

    return NextResponse.json({
      ok: true,
      message: "تم تغيير كلمة المرور بنجاح!",
    });
  } catch (error) {
    console.error("[auth/change-password POST]", error);
    return NextResponse.json(
      { error: "تعذر تغيير كلمة المرور حالياً" },
      { status: 500 }
    );
  }
}
