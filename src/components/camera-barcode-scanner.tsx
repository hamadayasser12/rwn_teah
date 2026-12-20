"use client";

import * as React from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CameraBarcodeScannerProps {
  onDetected: (barcode: string) => void;
}

export function CameraBarcodeScanner({ onDetected }: CameraBarcodeScannerProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const controlsRef = React.useRef<{ stop: () => void } | null>(null);
  const lastCodeRef = React.useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const [active, setActive] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const stopCamera = React.useCallback(() => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    setActive(false);
  }, []);

  React.useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const startCamera = async () => {
    setError(null);
    try {
      const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] =
        await Promise.all([
          import("@zxing/browser"),
          import("@zxing/library"),
        ]);

      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]);
      const reader = new BrowserMultiFormatReader(hints);

      setActive(true);
      await new Promise((r) => setTimeout(r, 80));

      if (!videoRef.current) return;

      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result) => {
          if (!result) return;
          const text = result.getText().trim();
          const now = Date.now();
          if (
            text &&
            (lastCodeRef.current.code !== text || now - lastCodeRef.current.at > 2500)
          ) {
            lastCodeRef.current = { code: text, at: now };
            onDetected(text);
          }
        }
      );

      controlsRef.current = controls;
    } catch {
      setActive(false);
      setError("تعذر فتح الكاميرا. اتأكد إنك مدّي صلاحية الكاميرا للمتصفح.");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {!active ? (
          <Button type="button" variant="outline" onClick={startCamera}>
            <Camera className="h-4 w-4" />
            افتح الكاميرا لمسح باركود Code 128
          </Button>
        ) : (
          <Button type="button" variant="destructive" onClick={stopCamera}>
            <CameraOff className="h-4 w-4" />
            قفل الكاميرا
          </Button>
        )}
      </div>

      {error ? (
        <p className="text-xs font-semibold text-rose-400">{error}</p>
      ) : null}

      {active ? (
        <div className="relative overflow-hidden rounded-2xl border-2 border-blue-500 bg-black max-w-md">
          <video
            ref={videoRef}
            className="w-full h-56 object-cover"
            muted
            playsInline
          />
          <div className="pointer-events-none absolute inset-x-6 top-1/2 h-0.5 -translate-y-1/2 bg-blue-400 shadow-[0_0_10px_#3b82f6]" />
          <div className="bg-slate-900/80 px-3 py-1.5 text-center text-xs text-white">
            وجّه باركود الطالب (Code 128) قدام الخط الأخضر
          </div>
        </div>
      ) : null}
    </div>
  );
}
