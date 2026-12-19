import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`reg-status:${ip}`, 20, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "طلبات كتير في وقت قصير، جرب تاني بعد شوية" },
        { status: 429 }
      );
    }

    const body = await request.json();
    const identifier = String(body.identifier || "").trim();
    const password = String(body.password || "");

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "اكتب البريد الإلكتروني أو الموبايل وكلمة المرور" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        role: "TEACHER",
        OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
      },
      include: {
        teacher: {
          include: {
            profile: true,
            registrationRequests: {
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    if (!user || !user.teacher || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json(
        { error: "البيانات مش صحيحة" },
        { status: 401 }
      );
    }

    const teacher = user.teacher;
    const latestReq = teacher.registrationRequests[0] ?? null;

    return NextResponse.json({
      status: teacher.status,
      rejectionReason: teacher.rejectionReason,
      allowResubmission: teacher.allowResubmission,
      infoRequestMessage: teacher.infoRequestMessage,
      suspensionReason: teacher.suspensionReason,
      submittedAt: latestReq?.submittedAt ?? teacher.createdAt,
      reviewedAt: latestReq?.reviewedAt ?? null,
      profile: teacher.profile,
    });
  } catch (error) {
    console.error("[registration/status POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء الاستعلام عن حالة الطلب" },
      { status: 500 }
    );
  }
}
