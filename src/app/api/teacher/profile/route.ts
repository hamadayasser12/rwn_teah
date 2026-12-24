import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { deleteManagedFile } from "@/lib/blob";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const [profile, devices, license] = await Promise.all([
    prisma.teacherProfile.findUnique({
      where: { teacherId: guard.auth.teacher.id },
    }),
    prisma.device.findMany({
      where: { teacherId: guard.auth.teacher.id, tenantId: guard.auth.tenantId },
      orderBy: { lastSeenAt: "desc" },
    }),
    prisma.license.findFirst({
      where: { teacherId: guard.auth.teacher.id, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const sub = guard.auth.teacher.subscription;
  const publicSubscription = sub
    ? {
        id: sub.id,
        packageCode: sub.packageCode,
        packageNameAr: sub.packageNameAr,
        status: sub.status,
        startsAt: sub.startsAt,
        expiresAt: sub.expiresAt,
        enabledFeatures: sub.enabledFeatures,
        isTrial: sub.isTrial,
        isFreeFounder: sub.isFreeFounder,
        trialDaysLeft: sub.trialDaysLeft,
      }
    : null;

  return NextResponse.json({
    profile,
    subscription: publicSubscription,
    devices,
    license,
  });
}

export async function PATCH(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const existing = await prisma.teacherProfile.findUnique({
      where: { teacherId: guard.auth.teacher.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "الملف الشخصي مش موجود" }, { status: 404 });
    }

    let nextAvatarFileId = existing.avatarFileId;
    let nextAvatarUrl = existing.avatarUrl;

    if (body.removeAvatar === true) {
      if (existing.avatarFileId) {
        await deleteManagedFile(existing.avatarFileId);
      }
      nextAvatarFileId = null;
      nextAvatarUrl = null;
    } else if (body.avatarFileId && body.avatarFileId !== existing.avatarFileId) {
      const file = await prisma.uploadedFile.findFirst({
        where: {
          id: String(body.avatarFileId),
          isDeleted: false,
          OR: [
            { ownerUserId: guard.auth.user.id },
            { tenantId: guard.auth.tenantId },
          ],
        },
      });
      if (!file) {
        return NextResponse.json({ error: "الصورة غير صالحة" }, { status: 400 });
      }
      if (existing.avatarFileId) {
        await deleteManagedFile(existing.avatarFileId);
      }
      nextAvatarFileId = file.id;
      nextAvatarUrl = file.access === "PRIVATE" ? `/api/files/${file.id}` : file.blobUrl;
    }

    const updated = await prisma.teacherProfile.update({
      where: { teacherId: guard.auth.teacher.id },
      data: {
        fullName: body.fullName ? String(body.fullName).trim() : existing.fullName,
        centerName: body.centerName ? String(body.centerName).trim() : existing.centerName,
        subject: body.subject ? String(body.subject).trim() : existing.subject,
        educationalStage: body.educationalStage
          ? String(body.educationalStage).trim()
          : existing.educationalStage,
        governorate: body.governorate ? String(body.governorate).trim() : existing.governorate,
        city: body.city ? String(body.city).trim() : existing.city,
        centerAddress: body.centerAddress
          ? String(body.centerAddress).trim()
          : existing.centerAddress,
        bio: body.bio !== undefined ? (body.bio ? String(body.bio).trim() : null) : existing.bio,
        avatarFileId: nextAvatarFileId,
        avatarUrl: nextAvatarUrl,
      },
    });

    await prisma.user.update({
      where: { id: guard.auth.user.id },
      data: { fullName: updated.fullName },
    });

    return NextResponse.json({
      ok: true,
      profile: updated,
      message: "تم حفظ الإعدادات بنجاح",
    });
  } catch (error) {
    console.error("[teacher/profile PATCH]", error);
    return NextResponse.json({ error: "تعذر تحديث الملف الشخصي" }, { status: 500 });
  }
}
