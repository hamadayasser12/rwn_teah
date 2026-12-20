"use client";

import * as React from "react";
import { Camera, RefreshCw, Trash2, Upload, User } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AvatarUploaderProps {
  valueUrl: string | null;
  valueFileId: string | null;
  uploadToken: string | null;
  category?: "TEACHER_AVATAR" | "STUDENT_AVATAR" | "ANNOUNCEMENT_BANNER";
  label?: string;
  aspect?: "square" | "banner";
  onChange: (next: {
    fileId: string | null;
    url: string | null;
    uploadToken: string | null;
  }) => void;
}

/**
 * Compress large camera photos in-browser so uploads are super fast on mobile,
 * stay well under serverless body limits, and store efficiently inside PostgreSQL.
 */
async function compressImageIfNeeded(
  file: File,
  maxDimension: number
): Promise<File> {
  if (file.size <= 350 * 1024) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        const scale = Math.min(maxDimension / width, maxDimension / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const ext = blob.type === "image/webp" ? "webp" : "jpg";
          const safeName = file.name.replace(/\.[^.]+$/, "") + "." + ext;
          resolve(new File([blob], safeName, { type: blob.type }));
        },
        file.type === "image/png" ? "image/jpeg" : file.type,
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(file);
    };
    img.src = objUrl;
  });
}

export function AvatarUploader({
  valueUrl,
  valueFileId,
  uploadToken,
  category = "TEACHER_AVATAR",
  label = "الصورة الشخصية",
  aspect = "square",
  onChange,
}: AvatarUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setError(null);

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(rawFile.type)) {
      setError("مسموح بس بصور JPEG أو PNG أو WebP");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    if (rawFile.size > 10 * 1024 * 1024) {
      setError("حجم الصورة كبير جداً (الحد الأقصى ١٠ ميجا قبل الضغط)");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setUploading(true);
    try {
      const file = await compressImageIfNeeded(
        rawFile,
        aspect === "banner" ? 1280 : 720
      );

      if (file.size > 4 * 1024 * 1024) {
        setError("حجم الصورة بعد الضغط لسه أكبر من ٤ ميجا بايت");
        return;
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", category);
      formData.append("access", "PUBLIC");

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "حصل خطأ أثناء رفع الصورة");
        return;
      }

      // Safely remove previous temporary upload if replacing
      if (valueFileId && uploadToken) {
        fetch(
          `/api/uploads?id=${encodeURIComponent(valueFileId)}&uploadToken=${encodeURIComponent(uploadToken)}`,
          { method: "DELETE" }
        ).catch(() => {});
      }

      onChange({
        fileId: data.file.id,
        url: data.file.url,
        uploadToken: data.uploadToken || null,
      });
    } catch {
      setError("تعذر الاتصال بالسيرفر أثناء رفع الصورة");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleRemove = async () => {
    setError(null);
    if (valueFileId) {
      const qs = uploadToken
        ? `?id=${encodeURIComponent(valueFileId)}&uploadToken=${encodeURIComponent(uploadToken)}`
        : `?id=${encodeURIComponent(valueFileId)}`;
      await fetch(`/api/uploads${qs}`, { method: "DELETE" }).catch(() => {});
    }
    onChange({ fileId: null, url: null, uploadToken: null });
  };

  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold text-slate-300">{label}</div>
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border border-dashed border-[#2b426b] bg-[#0a1122]/80 p-4">
        <div
          className={
            aspect === "banner"
              ? "relative h-24 w-44 shrink-0 overflow-hidden rounded-xl border border-[#243554] bg-[#0e1629] flex items-center justify-center"
              : "relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#243554] bg-[#0e1629] flex items-center justify-center"
          }
        >
          {valueUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={valueUrl}
              alt={label}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center text-slate-500">
              {aspect === "banner" ? (
                <Camera className="h-6 w-6" />
              ) : (
                <User className="h-8 w-8" />
              )}
            </div>
          )}
        </div>

        <div className="flex-1 space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelected}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={valueUrl ? "outline" : "default"}
              size="sm"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                "جاري الرفع..."
              ) : valueUrl ? (
                <>
                  <RefreshCw className="h-4 w-4" />
                  تغيير الصورة
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  ارفع صورة
                </>
              )}
            </Button>

            {valueUrl ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                disabled={uploading}
                className="text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
                حذف الصورة
              </Button>
            ) : null}
          </div>

          <p className="text-xs text-slate-400">
            JPEG أو PNG أو WebP — بتتحفظ مباشرة في قاعدة البيانات بدون أي إعدادات إضافية.
          </p>

          {error ? (
            <p className="text-xs font-semibold text-rose-400">{error}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
