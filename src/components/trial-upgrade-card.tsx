"use client";

import * as React from "react";
import { Check, Copy, MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const SUPPORT_NUMBER = "01032190560";

export function TrialUpgradeCard() {
  const [copied, setCopied] = React.useState(false);

  const waMessage =
    "السلام عليكم، أستخدم منصة RWN Teacher OS ومحتاج مساعدة أو تفعيل ميزة إضافية لحسابي.";
  const waUrl = `https://wa.me/2${SUPPORT_NUMBER}?text=${encodeURIComponent(waMessage)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_NUMBER);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3 pt-1 text-right">
      <div className="rounded-xl border border-blue-500/30 bg-[#091224] p-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
          <Sparkles className="h-4 w-4 text-sky-400 shrink-0" />
          دعم RWN Tech المباشر
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-lg border border-blue-500/35 bg-blue-600/15 px-2.5 py-1 text-[11px] font-bold text-blue-300 hover:bg-blue-600/25 cursor-pointer"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span dir="ltr">{SUPPORT_NUMBER}</span>
        </button>
      </div>

      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
      >
        <Button
          type="button"
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold"
        >
          <MessageCircle className="h-4 w-4 shrink-0" />
          تواصل مع إدارة RWN Tech على واتساب
        </Button>
      </a>
    </div>
  );
}
