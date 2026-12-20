"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

const emptySubscribe = () => () => {};

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = "max-w-lg",
}: ModalProps) {
  const isClient = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  React.useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !isClient) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "print-surface rwn-sheet-up relative max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl sm:rounded-2xl border-t sm:border border-[#243554] bg-[#0e1629] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] safe-bottom",
          maxWidthClass
        )}
      >
        {/* Mobile drag-handle indicator */}
        <div className="no-print sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="h-1 w-10 rounded-full bg-slate-600/70" />
        </div>

        <div className="no-print sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#1e2d4a] bg-[#0e1629]/95 px-5 sm:px-6 py-3.5 sm:py-4 backdrop-blur-sm">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white">{title}</h2>
            {description ? (
              <p className="mt-0.5 text-xs sm:text-sm text-slate-400">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white active:scale-95 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}
