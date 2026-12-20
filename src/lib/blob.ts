import crypto from "crypto";
import { del, get, put } from "@vercel/blob";
import prisma from "@/lib/prisma";
import type { FileAccess, FileCategory } from "@/generated/prisma/client";
import { getBlobToken } from "@/lib/env";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  "application/pdf",
] as const;

export function getMaxUploadSizeBytes(): number {
  // Default 4MB (safely below Vercel Serverless 4.5MB request body limit)
  const configured = Number(process.env.MAX_UPLOAD_SIZE_BYTES || "4194304");
  return Number.isFinite(configured) && configured > 0 ? configured : 4 * 1024 * 1024;
}

/**
 * Inspect actual binary magic bytes instead of trusting file extension or Content-Type header.
 */
export function detectActualMimeType(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }

  return null;
}

function mimeToExtension(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "application/pdf":
      return "pdf";
    default:
      return "bin";
  }
}

function categoryToFolder(category: FileCategory): string {
  switch (category) {
    case "TEACHER_AVATAR":
      return "teacher-avatars";
    case "STUDENT_AVATAR":
      return "student-avatars";
    case "ANNOUNCEMENT_BANNER":
      return "announcements";
    case "ATTACHMENT":
      return "attachments";
    case "EXPORT":
      return "exports";
  }
}

function resolveOptionalCloudBlob(requestedAccess: FileAccess): {
  token: string | null;
  vercelAccess: "public" | "private";
} {
  // Cloud Vercel Blob is strictly opt-in so images ALWAYS work out-of-the-box via PostgreSQL.
  if (process.env.USE_VERCEL_BLOB !== "true") {
    return { token: null, vercelAccess: "public" };
  }

  const privateToken = getBlobToken(true);
  const publicToken = getBlobToken(false);

  if (requestedAccess === "PRIVATE" && privateToken && privateToken !== publicToken) {
    return {
      token: privateToken,
      vercelAccess: "private",
    };
  }

  const storeAccess =
    process.env.BLOB_STORE_ACCESS === "private" ? "private" : "public";
  return {
    token: publicToken || null,
    vercelAccess: storeAccess,
  };
}

export interface UploadResult {
  id: string;
  url: string;
  blobUrl: string;
  pathname: string;
  mimeType: string;
  sizeBytes: number;
  access: FileAccess;
}

export async function uploadManagedFile(params: {
  file: File;
  category: FileCategory;
  access: FileAccess;
  allowedMimeTypes?: readonly string[];
  tenantId?: string | null;
  ownerUserId?: string | null;
}): Promise<UploadResult> {
  const maxSize = getMaxUploadSizeBytes();
  if (params.file.size === 0) {
    throw new Error("الملف فاضي، اختار ملف صحيح");
  }
  if (params.file.size > maxSize) {
    const mb = Math.round((maxSize / (1024 * 1024)) * 10) / 10;
    throw new Error(`حجم الملف أكبر من الحد المسموح (${mb} ميجا بايت)`);
  }

  const arrayBuffer = await params.file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const detectedMime = detectActualMimeType(buffer);
  const allowed = params.allowedMimeTypes ?? ALLOWED_IMAGE_MIME_TYPES;

  if (!detectedMime || !allowed.includes(detectedMime)) {
    throw new Error("نوع الملف غير مسموح بيه. الأنواع المسموحة: JPEG أو PNG أو WebP");
  }

  const ext = mimeToExtension(detectedMime);
  const uniqueId = crypto.randomUUID();
  const folder = categoryToFolder(params.category);
  const tenantPrefix = params.tenantId ? `tenants/${params.tenantId}` : "public";
  const storedName = `${tenantPrefix}/${folder}/${uniqueId}.${ext}`;

  const { token, vercelAccess } = resolveOptionalCloudBlob(params.access);

  // Optional Vercel Blob upload only when explicitly opted in via USE_VERCEL_BLOB=true
  if (token) {
    try {
      const blob = await put(storedName, buffer, {
        access: vercelAccess,
        contentType: detectedMime,
        token,
        addRandomSuffix: false,
      });

      const record = await prisma.uploadedFile.create({
        data: {
          tenantId: params.tenantId ?? null,
          ownerUserId: params.ownerUserId ?? null,
          category: params.category,
          originalName: params.file.name.slice(0, 200),
          storedName,
          mimeType: detectedMime,
          sizeBytes: buffer.length,
          access: params.access,
          blobUrl: blob.url,
          blobPathname: blob.pathname,
        },
      });

      const serveUrl =
        params.access === "PRIVATE" || vercelAccess === "private"
          ? `/api/files/${record.id}`
          : blob.url;

      return {
        id: record.id,
        url: serveUrl,
        blobUrl: blob.url,
        pathname: blob.pathname,
        mimeType: detectedMime,
        sizeBytes: buffer.length,
        access: params.access,
      };
    } catch (cloudErr) {
      console.warn("[storage] Opt-in Vercel Blob failed, falling back to PostgreSQL:", cloudErr);
    }
  }

  // Default reliable storage directly inside PostgreSQL (Neon / local Postgres).
  // Works everywhere with ZERO external bucket configuration or Vercel Blob errors!
  const record = await prisma.uploadedFile.create({
    data: {
      tenantId: params.tenantId ?? null,
      ownerUserId: params.ownerUserId ?? null,
      category: params.category,
      originalName: params.file.name.slice(0, 200),
      storedName,
      mimeType: detectedMime,
      sizeBytes: buffer.length,
      access: params.access,
      blobUrl: `db://${storedName}`,
      blobPathname: storedName,
      devPayload: new Uint8Array(buffer),
    },
  });

  const serveUrl = `/api/files/${record.id}`;
  await prisma.uploadedFile.update({
    where: { id: record.id },
    data: { blobUrl: serveUrl },
  });

  return {
    id: record.id,
    url: serveUrl,
    blobUrl: serveUrl,
    pathname: storedName,
    mimeType: detectedMime,
    sizeBytes: buffer.length,
    access: params.access,
  };
}

export async function deleteManagedFile(fileId: string): Promise<void> {
  const file = await prisma.uploadedFile.findUnique({ where: { id: fileId } });
  if (!file || file.isDeleted) return;

  const privateToken = getBlobToken(true);
  const publicToken = getBlobToken(false);
  const token = file.access === "PRIVATE" ? privateToken || publicToken : publicToken;
  if (token && file.blobUrl.startsWith("https://")) {
    try {
      await del(file.blobUrl, { token });
    } catch (err) {
      console.error("[storage] Failed to delete legacy remote blob:", err);
    }
  }

  await prisma.uploadedFile.update({
    where: { id: fileId },
    data: {
      isDeleted: true,
      devPayload: null,
    },
  });
}

export async function readManagedFileStream(fileId: string): Promise<{
  buffer?: Buffer;
  stream?: ReadableStream<Uint8Array>;
  mimeType: string;
  originalName: string;
  access: FileAccess;
  tenantId: string | null;
  ownerUserId: string | null;
} | null> {
  const file = await prisma.uploadedFile.findUnique({ where: { id: fileId } });
  if (!file || file.isDeleted) return null;

  // Primary: direct PostgreSQL binary bytes
  if (file.devPayload) {
    return {
      buffer: Buffer.from(file.devPayload),
      mimeType: file.mimeType,
      originalName: file.originalName,
      access: file.access,
      tenantId: file.tenantId,
      ownerUserId: file.ownerUserId,
    };
  }

  // Backward compatibility: read legacy Vercel Blob files if any exist
  const privateToken = getBlobToken(true);
  const publicToken = getBlobToken(false);
  const token = file.access === "PRIVATE" ? privateToken || publicToken : publicToken;
  if (token && file.blobUrl.startsWith("https://")) {
    if (file.access === "PRIVATE" || process.env.BLOB_STORE_ACCESS === "private") {
      const result = await get(file.blobPathname, {
        access: "private",
        token,
      });
      if (!result || result.statusCode !== 200 || !result.stream) return null;
      return {
        stream: result.stream,
        mimeType: result.blob.contentType || file.mimeType,
        originalName: file.originalName,
        access: file.access,
        tenantId: file.tenantId,
        ownerUserId: file.ownerUserId,
      };
    }

    const res = await fetch(file.blobUrl);
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuf),
      mimeType: file.mimeType,
      originalName: file.originalName,
      access: file.access,
      tenantId: file.tenantId,
      ownerUserId: file.ownerUserId,
    };
  }

  return null;
}
