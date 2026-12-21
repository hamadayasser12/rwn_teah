import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword, revokeAllUserSessions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

function sha256(val: string): string {
  return crypto.createHash("sha256").update(val).digest("hex");
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawIdentifier = String(body.identifier || "").trim();
    const code = String(body.code || "").trim();
    const newPassword = String(body.newPassword || "");

    if (!rawIdentifier || !code || !newPassword) {
      return NextResponse.json(
        { error: "كمّل كل البيانات (الحساب، كود الاستعادة، كلمة المرور الجديدة)" },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "كلمة المرور الجديدة لازم تكون ٨ حروف أو أرقام على الأقل" },
        { status: 400 }
      );
    }

    const normalizedEmail = rawIdentifier.toLowerCase();
    const digitsPhone = rawIdentifier.replace(/\D/g, "");

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: normalizedEmail },
          ...(digitsPhone ? [{ phone: digitsPhone }, { phone: rawIdentifier }] : []),
        ],
      },
      include: { teacher: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "الكود غير صحيح أو منتهي الصلاحية" },
        { status: 400 }
      );
    }

    const codeHash = sha256(code);
    const token = await prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        codeHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!token) {
      return NextResponse.json(
        { error: "كود الاستعادة غير صحيح أو انتهت صلاحيته (٣٠ دقيقة)" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: token.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await revokeAllUserSessions(user.id);

    await logAudit({
      actorUserId: user.id,
      tenantId: user.teacher?.tenantId ?? null,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: user.id,
    });

    return NextResponse.json({
      ok: true,
      message: "تم تغيير كلمة المرور بنجاح! تقدر تسجّل دخولك دلوقتي بكلمة المرور الجديدة.",
    });
  } catch (error) {
    console.error("[auth/reset-password POST]", error);
    return NextResponse.json(
      { error: "تعذر تحديث كلمة المرور حالياً" },
      { status: 500 }
    );
  }
}
