"use client";

import * as React from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    // Register Service Worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const alreadyDismissed =
      window.sessionStorage.getItem("rwn_pwa_dismissed") === "1";
    if (alreadyDismissed) return;

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    if (isStandalone) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // Detect iOS Safari to show Add-to-Home-Screen hint
    const ua = window.navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (isIos && isSafari) {
      const id = window.setTimeout(() => setShowIosHint(true), 0);
      return () => {
        window.clearTimeout(id);
        window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      };
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    setShowIosHint(false);
    try {
      window.sessionStorage.setItem("rwn_pwa_dismissed", "1");
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    dismiss();
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  return (
    <div className="no-print fixed bottom-4 inset-x-4 sm:inset-x-auto sm:left-4 z-50 max-w-sm rounded-2xl border border-teal-200 bg-white p-4 shadow-xl">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm font-extrabold text-slate-900">
            ثبّت RWN Teacher OS على موبايلك
          </div>
          {deferredPrompt ? (
            <p className="text-xs text-slate-600 leading-relaxed">
              تقدر تثبت المنصة كتطبيق على الشاشة الرئيسية وتفتحها بضغطة واحدة.
            </p>
          ) : (
            <p className="text-xs text-slate-600 leading-relaxed flex flex-wrap items-center gap-1">
              على الآيفون: اضغط زر المشاركة <Share className="inline h-3.5 w-3.5 text-teal-700" /> ثم
              اختار <strong>&ldquo;إضافة إلى الشاشة الرئيسية&rdquo;</strong>.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="إغلاق"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {deferredPrompt ? (
        <div className="mt-3 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={dismiss}>
            لاحقاً
          </Button>
          <Button size="sm" onClick={handleInstall}>
            <Download className="h-4 w-4" />
            تثبيت التطبيق
          </Button>
        </div>
      ) : null}
    </div>
  );
}
