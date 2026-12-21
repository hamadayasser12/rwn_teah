"use client";

import * as React from "react";
import { MessageCircle } from "lucide-react";

const SUPPORT_WA_URL =
  "https://wa.me/201032190560?text=" +
  encodeURIComponent(
    "السلام عليكم فريق الدعم الفني لـ RWN Tech، محتاج مساعدة بخصوص منصة RWN Teacher OS."
  );

export function WhatsAppSupportFab() {
  return (
    <a
      href={SUPPORT_WA_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="الدعم الفني واتساب RWN Tech"
      title="الدعم الفني واتساب: 01032190560"
      className="no-print fixed bottom-[84px] left-3 lg:bottom-6 lg:left-6 z-40 inline-flex items-center justify-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-600 p-3 sm:px-3.5 sm:py-2.5 text-xs font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(16,185,129,0.7)] hover:bg-emerald-500 active:scale-95 transition-all"
    >
      <MessageCircle className="h-4 w-4 shrink-0" />
      <span className="hidden sm:inline">دعم RWN Tech</span>
    </a>
  );
}
