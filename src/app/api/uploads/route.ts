import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { signUploadToken, verifyUploadToken } from "@/lib/server-secret";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  deleteManagedFile,
  uploadManagedFile,
} from "@/lib/blob";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import prisma from "@/lib/prisma";
import type { FileAccess, FileCategory } from "@/generated/prisma/client";


export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`upload:${ip}`, 25, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "حاولت ترفع ملفات كتير في وقت قصير، استنى شوية وجرب تاني" },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawCategory = String(formData.get("category") || "TEACHER_AVATAR") as FileCategory;
    const rawAccess = String(formData.get("access") || "PUBLIC").toUpperCase();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "لازم تختار ملف للرفع" },
        { status: 400 }
      );
    }

    const auth = await getAuthContext(request);
    let tenantId: string | null = null;
    let ownerUserId: string | null = null;
    let access: FileAccess = rawAccess === "PRIVATE" ? "PRIVATE" : "PUBLIC";
    let allowedMimeTypes: readonly string[] = ALLOWED_IMAGE_MIME_TYPES;

    if (rawCategory === "TEACHER_AVATAR") {
      // Allowed for public self-registration OR authenticated teacher updating profile
      if (auth) {
        ownerUserId = auth.user.id;
        tenantId = auth.teacher?.tenantId ?? null;
      }
      access = "PUBLIC";
      allowedMimeTypes = ALLOWED_IMAGE_MIME_TYPES;
    } else if (rawCategory === "ANNOUNCEMENT_BANNER") {
      if (!auth || auth.user.role !== "SUPER_ADMIN") {
        return NextResponse.json(
          { error: "رفع صور الإعلانات متاح لإدارة RWN Tech بس" },
          { status: 403 }
        );
      }
      ownerUserId = auth.user.id;
      access = "PUBLIC";
      allowedMimeTypes = ALLOWED_IMAGE_MIME_TYPES;
    } else if (rawCategory === "STUDENT_AVATAR") {
      if (!auth || auth.user.role !== "TEACHER" || auth.teacher?.status !== "APPROVED") {
        return NextResponse.json(
          { error: "مش مسموحلك ترفع صور طلاب" },
          { status: 403 }
        );
      }
      ownerUserId = auth.user.id;
      tenantId = auth.teacher.tenantId;
      access = "PUBLIC";
      allowedMimeTypes = ALLOWED_IMAGE_MIME_TYPES;
    } else if (rawCategory === "ATTACHMENT" || rawCategory === "EXPORT") {
      if (!auth) {
        return NextResponse.json(
          { error: "لازم تسجل دخول الأول عشان ترفع ملفات" },
          { status: 401 }
        );
      }
      if (auth.user.role === "TEACHER" && auth.teacher?.status !== "APPROVED") {
        return NextResponse.json(
          { error: "حسابك لسه مش مفعل لرفع المرفقات" },
          { status: 403 }
        );
      }
      ownerUserId = auth.user.id;
      tenantId = auth.teacher?.tenantId ?? null;
      access = "PRIVATE";
      allowedMimeTypes = ALLOWED_ATTACHMENT_MIME_TYPES;
    } else {
      return NextResponse.json(
        { error: "تصنيف الملف غير صحيح" },
        { status: 400 }
      );
    }

    const uploaded = await uploadManagedFile({
      file,
      category: rawCategory,
      access,
      allowedMimeTypes,
      tenantId,
      ownerUserId,
    });

    const uploadToken = await signUploadToken(uploaded.id);

    return NextResponse.json({
      file: uploaded,
      uploadToken,
      message: "تم رفع الملف بنجاح",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "حصل خطأ أثناء رفع الملف";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fileId = searchParams.get("id");
    const uploadToken = searchParams.get("uploadToken");

    if (!fileId) {
      return NextResponse.json({ error: "معرف الملف مطلوب" }, { status: 400 });
    }

    const existing = await prisma.uploadedFile.findUnique({
      where: { id: fileId },
    });
    if (!existing || existing.isDeleted) {
      return NextResponse.json({ error: "الملف مش موجود" }, { status: 404 });
    }

    const auth = await getAuthContext(request);
    const isAdmin = auth?.user.role === "SUPER_ADMIN";
    const isOwner =
      auth !== null &&
      ((existing.ownerUserId && existing.ownerUserId === auth.user.id) ||
        (existing.tenantId && auth.teacher?.tenantId === existing.tenantId));
    const hasValidTempToken =
      existing.ownerUserId === null && (await verifyUploadToken(fileId, uploadToken));

    if (!isAdmin && !isOwner && !hasValidTempToken) {
      return NextResponse.json(
        { error: "مش مسموحلك تحذف الملف ده" },
        { status: 403 }
      );
    }

    await deleteManagedFile(fileId);
    return NextResponse.json({ ok: true, message: "تم حذف الملف بنجاح" });
  } catch (error) {
    console.error("[uploads DELETE]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء حذف الملف" },
      { status: 500 }
    );
  }
}
