import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { logAudit, notifyAllSuperAdmins } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateTenantSlug } from "@/lib/utils";
import { registerTeacherSchema } from "@/lib/validations";
import { verifyUploadToken } from "@/lib/server-secret";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "تم إرسال طلبات تسجيل كتير من نفس الجهاز. جرب تاني بعد شوية." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerTeacherSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message || "البيانات المدخلة غير صحيحة",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const uploadToken = typeof body.avatarUploadToken === "string" ? body.avatarUploadToken : null;

    // Check existing email or phone
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: data.email }, { phone: data.phone }],
      },
      select: { email: true, phone: true },
    });

    if (existingUser) {
      if (existingUser.email === data.email) {
        return NextResponse.json(
          { error: "البريد الإلكتروني ده مسجل قبل كده" },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "رقم الموبايل ده مسجل قبل كده" },
        { status: 409 }
      );
    }

    // Verify uploaded profile picture if attached
    let resolvedAvatarFileId: string | null = null;
    let resolvedAvatarUrl: string | null = null;

    if (data.avatarFileId) {
      const file = await prisma.uploadedFile.findUnique({
        where: { id: data.avatarFileId },
      });
      if (
        !file ||
        file.isDeleted ||
        file.ownerUserId !== null ||
        file.category !== "TEACHER_AVATAR" ||
        !(await verifyUploadToken(file.id, uploadToken))
      ) {
        return NextResponse.json(
          { error: "الصورة الشخصية غير صالحة، ارفع الصورة تاني" },
          { status: 400 }
        );
      }
      resolvedAvatarFileId = file.id;
      resolvedAvatarUrl = file.access === "PRIVATE" ? `/api/files/${file.id}` : file.blobUrl;
    }

    const passwordHash = await hashPassword(data.password);
    const tenantSlug = generateTenantSlug(data.centerName);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: data.email,
          phone: data.phone,
          fullName: data.fullName,
          passwordHash,
          role: "TEACHER",
          isActive: true,
        },
      });

      const tenant = await tx.tenant.create({
        data: {
          name: data.centerName,
          slug: tenantSlug,
          status: "PENDING",
        },
      });

      const teacher = await tx.teacher.create({
        data: {
          userId: user.id,
          tenantId: tenant.id,
          status: "PENDING_APPROVAL",
          allowResubmission: true,
        },
      });

      if (resolvedAvatarFileId) {
        await tx.uploadedFile.update({
          where: { id: resolvedAvatarFileId },
          data: {
            ownerUserId: user.id,
            tenantId: tenant.id,
          },
        });
      }

      const profile = await tx.teacherProfile.create({
        data: {
          teacherId: teacher.id,
          tenantId: tenant.id,
          fullName: data.fullName,
          phone: data.phone,
          email: data.email,
          avatarFileId: resolvedAvatarFileId,
          avatarUrl: resolvedAvatarUrl,
          centerName: data.centerName,
          subject: data.subject,
          educationalStage: data.educationalStage,
          governorate: data.governorate,
          city: data.city,
          centerAddress: data.centerAddress,
          bio: data.bio || null,
        },
      });

      const registrationRequest = await tx.teacherRegistrationRequest.create({
        data: {
          teacherId: teacher.id,
          tenantId: tenant.id,
          status: "PENDING_APPROVAL",
          snapshotJson: {
            fullName: data.fullName,
            phone: data.phone,
            email: data.email,
            centerName: data.centerName,
            subject: data.subject,
            educationalStage: data.educationalStage,
            governorate: data.governorate,
            city: data.city,
            centerAddress: data.centerAddress,
            bio: data.bio || null,
            avatarUrl: resolvedAvatarUrl,
          },
        },
      });

      return { user, tenant, teacher, profile, registrationRequest };
    });

    await logAudit({
      actorUserId: created.user.id,
      tenantId: created.tenant.id,
      action: "TEACHER_REGISTERED",
      entityType: "TeacherRegistrationRequest",
      entityId: created.registrationRequest.id,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
      details: {
        email: data.email,
        centerName: data.centerName,
        subject: data.subject,
      },
    });

    await notifyAllSuperAdmins({
      type: "NEW_TEACHER_REQUEST",
      title: "طلب تسجيل مدرس جديد",
      body: `قدم أ/ ${data.fullName} (${data.subject} - ${data.centerName}) طلب تسجيل جديد ومستني مراجعتك.`,
      linkUrl: "/admin/teacher-requests",
      metadata: {
        teacherId: created.teacher.id,
        requestId: created.registrationRequest.id,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        status: "PENDING_APPROVAL",
        teacherId: created.teacher.id,
        requestId: created.registrationRequest.id,
        message:
          "تم استلام طلب تسجيلك بنجاح.\nحسابك دلوقتي تحت مراجعة إدارة RWN Tech.\nهنبلغك أول ما يتم قبول طلبك.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[auth/register POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء تسجيل الحساب، جرب تاني" },
      { status: 500 }
    );
  }
}
