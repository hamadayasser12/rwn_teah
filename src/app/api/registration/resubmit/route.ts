import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import { logAudit, notifyAllSuperAdmins } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resubmitTeacherSchema } from "@/lib/validations";
import { verifyUploadToken } from "@/lib/server-secret";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`reg-resubmit:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "محاولات كتير، استنى شوية وجرب تاني" },
        { status: 429 }
      );
    }

    const body = await request.json();
    const identifier = String(body.identifier || "").trim();
    const password = String(body.password || "");

    const user = await prisma.user.findFirst({
      where: {
        role: "TEACHER",
        OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
      },
      include: {
        teacher: {
          include: {
            profile: true,
            registrationRequests: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
      },
    });

    if (!user || !user.teacher || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json({ error: "بيانات الدخول غلط" }, { status: 401 });
    }

    const teacher = user.teacher;
    if (
      teacher.status !== "NEEDS_INFORMATION" &&
      !(teacher.status === "REJECTED" && teacher.allowResubmission)
    ) {
      return NextResponse.json(
        { error: "حالة حسابك الحالية لا تسمح بإعادة إرسال الطلب" },
        { status: 403 }
      );
    }

    const parsed = resubmitTeacherSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "البيانات غير مكتملة" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const uploadToken =
      typeof body.avatarUploadToken === "string" ? body.avatarUploadToken : null;

    let avatarFileId = teacher.profile?.avatarFileId ?? null;
    let avatarUrl = teacher.profile?.avatarUrl ?? null;

    if (data.avatarFileId && data.avatarFileId !== avatarFileId) {
      const file = await prisma.uploadedFile.findUnique({
        where: { id: data.avatarFileId },
      });
      if (
        !file ||
        file.isDeleted ||
        file.category !== "TEACHER_AVATAR" ||
        (file.ownerUserId !== user.id && !(await verifyUploadToken(file.id, uploadToken)))
      ) {
        return NextResponse.json(
          { error: "الصورة الجديدة غير صالحة" },
          { status: 400 }
        );
      }
      await prisma.uploadedFile.update({
        where: { id: file.id },
        data: { ownerUserId: user.id, tenantId: teacher.tenantId },
      });
      avatarFileId = file.id;
      avatarUrl = file.access === "PRIVATE" ? `/api/files/${file.id}` : file.blobUrl;
    }

    const latestReq = teacher.registrationRequests[0];

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { fullName: data.fullName, phone: data.phone },
      });

      await tx.tenant.update({
        where: { id: teacher.tenantId },
        data: { name: data.centerName, status: "PENDING" },
      });

      await tx.teacher.update({
        where: { id: teacher.id },
        data: {
          status: "PENDING_APPROVAL",
          rejectionReason: null,
          infoRequestMessage: null,
        },
      });

      await tx.teacherProfile.update({
        where: { teacherId: teacher.id },
        data: {
          fullName: data.fullName,
          phone: data.phone,
          avatarFileId,
          avatarUrl,
          centerName: data.centerName,
          subject: data.subject,
          educationalStage: data.educationalStage,
          governorate: data.governorate,
          city: data.city,
          centerAddress: data.centerAddress,
          bio: data.bio || null,
        },
      });

      if (latestReq) {
        await tx.teacherRegistrationRequest.update({
          where: { id: latestReq.id },
          data: {
            status: "PENDING_APPROVAL",
            submittedAt: new Date(),
            resubmissionCount: { increment: 1 },
            rejectionReason: null,
            infoRequestMessage: null,
          },
        });
      }
    });

    await logAudit({
      actorUserId: user.id,
      tenantId: teacher.tenantId,
      action: "TEACHER_RESUBMITTED_REGISTRATION",
      entityType: "Teacher",
      entityId: teacher.id,
      ipAddress: ip,
    });

    await notifyAllSuperAdmins({
      type: "TEACHER_RESUBMITTED",
      title: "إعادة إرسال طلب تسجيل مدرس",
      body: `قام أ/ ${data.fullName} بتحديث بياناته وإعادة إرسال طلب التسجيل للمراجعة.`,
      linkUrl: "/admin/teacher-requests",
    });

    return NextResponse.json({
      ok: true,
      status: "PENDING_APPROVAL",
      message: "تم تحديث بياناتك وإعادة إرسال الطلب لمراجعة إدارة RWN Tech بنجاح.",
    });
  } catch (error) {
    console.error("[registration/resubmit POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء تحديث الطلب" },
      { status: 500 }
    );
  }
}
