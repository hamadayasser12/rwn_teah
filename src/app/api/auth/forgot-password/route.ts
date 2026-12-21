import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { logAudit, notifyAllSuperAdmins } from "@/lib/audit";
import { getRwnSupportWhatsAppUrl } from "@/lib/whatsapp";

function sha256(val: string): string {
  return crypto.createHash("sha256").update(val).digest("hex");
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawIdentifier = String(body.identifier || "").trim();
    if (!rawIdentifier) {
      return NextResponse.json(
        { error: "اكتب البريد الإلكتروني أو رقم الموبايل المسجل بيه" },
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
        {
          ok: true,
          message:
            "لو الحساب مسجّل عندنا، تم إنشاء كود استعادة كلمة المرور. تواصل مع دعم RWN Tech على واتساب 01032190560 لاستلام الكود فوراً.",
          supportUrl: getRwnSupportWhatsAppUrl(
            `السلام عليكم، نسيت كلمة المرور لحسابي (${rawIdentifier}) على RWN Teacher OS ومحتاج كود الاستعادة.`
          ),
        },
        { status: 200 }
      );
    }

    // Generate 6-digit numeric reset code
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = sha256(code);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        codeHash,
        expiresAt,
      },
    });

    await notifyAllSuperAdmins({
      type: "PASSWORD_RESET_REQUEST",
      title: `طلب استعادة كلمة المرور: ${user.fullName}`,
      body: `المستخدم ${user.fullName} (${user.phone} / ${user.email}) طلب استعادة كلمة المرور. كود الاستعادة (صالح ٣٠ دقيقة): ${code}`,
      linkUrl: "/admin/teachers",
      metadata: {
        userId: user.id,
        phone: user.phone,
        email: user.email,
        resetCode: code,
      },
    });

    await logAudit({
      actorUserId: user.id,
      tenantId: user.teacher?.tenantId ?? null,
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "User",
      entityId: user.id,
    });

    return NextResponse.json({
      ok: true,
      message:
        "تم إنشاء كود استعادة كلمة المرور (صالح لمدة ٣٠ دقيقة). اضغط على زر واتساب الدعم الفني لاستلام الكود من إدارة RWN Tech فوراً، ثم اكتبه في الخطوة التالية.",
      supportUrl: getRwnSupportWhatsAppUrl(
        `السلام عليكم، طلبت استعادة كلمة المرور لحسابي (${user.phone} / ${user.email}) على منصة RWN Teacher OS ومحتاج كود الاستعادة.`
      ),
    });
  } catch (error) {
    console.error("[auth/forgot-password POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء طلب استعادة كلمة المرور" },
      { status: 500 }
    );
  }
}
