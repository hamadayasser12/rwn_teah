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
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setError("مسموح بس بصور JPEG أو PNG أو WebP");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("حجم الصورة لازم يكون أقل من ٥ ميجا بايت");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setUploading(true);
    try {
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
      <div className="text-sm font-semibold text-slate-700">{label}</div>
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
        <div
          className={
            aspect === "banner"
              ? "relative h-24 w-44 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white flex items-center justify-center"
              : "relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white flex items-center justify-center"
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
            <div className="flex flex-col items-center text-slate-400">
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
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
                حذف الصورة
              </Button>
            ) : null}
          </div>

          <p className="text-xs text-slate-500">
            الأنواع المسموحة: JPEG أو PNG أو WebP — بحد أقصى ٥ ميجا بايت.
          </p>

          {error ? (
            <p className="text-xs font-semibold text-red-600">{error}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
