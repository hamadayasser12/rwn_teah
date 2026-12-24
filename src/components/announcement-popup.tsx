"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Megaphone, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface AnnouncementData {
  id: string;
  title: string;
  description: string;
  ctaLabel: string | null;
  imageUrl: string | null;
  isPaidAddon: boolean;
  publishedAt?: string | null;
  addOnRequests?: Array<{ id: string; status: string }>;
}

const DISMISSED_KEY = "rwn_dismissed_announcements_v2";

function getDismissedIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

function addDismissedId(id: string) {
  if (typeof window === "undefined") return;
  const set = getDismissedIds();
  set.add(id);
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(Array.from(set).slice(-100)));
  } catch {
    // ignore storage quota errors
  }
}

export function AnnouncementPopup() {
  const [queue, setQueue] = React.useState<AnnouncementData[]>([]);
  const [requesting, setRequesting] = React.useState(false);
  const [requestedDone, setRequestedDone] = React.useState(false);
  const trackedRef = React.useRef<Set<string>>(new Set());

  const current = queue[0] ?? null;

  const checkAnnouncements = React.useCallback(async () => {
    try {
      const res = await fetch("/api/teacher/announcements", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.announcements || []) as AnnouncementData[];
      const dismissed = getDismissedIds();
      const unseen = list.filter((a) => a?.id && !dismissed.has(a.id));
      if (unseen.length > 0) {
        setQueue((prev) => {
          const existingIds = new Set(prev.map((x) => x.id));
          const additions = unseen.filter((x) => !existingIds.has(x.id));
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      }
    } catch {
      // ignore offline
    }
  }, []);

  React.useEffect(() => {
    const initialTimer = window.setTimeout(() => void checkAnnouncements(), 500);
    const interval = window.setInterval(() => void checkAnnouncements(), 60_000);
    const onFocus = () => void checkAnnouncements();
    const onVisible = () => {
      if (document.visibilityState === "visible") void checkAnnouncements();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [checkAnnouncements]);

  React.useEffect(() => {
    if (!current || trackedRef.current.has(current.id)) return;
    trackedRef.current.add(current.id);
    setRequestedDone(Boolean(current.addOnRequests && current.addOnRequests.length > 0));
    void fetch(`/api/teacher/announcements/${current.id}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "view" }),
    }).catch(() => {});
  }, [current]);

  const handleDismiss = () => {
    if (!current) return;
    addDismissedId(current.id);
    setQueue((prev) => prev.slice(1));
  };

  const handleQuickRequest = async () => {
    if (!current || requesting) return;
    setRequesting(true);
    try {
      void fetch(`/api/teacher/announcements/${current.id}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "click" }),
      }).catch(() => {});

      const res = await fetch("/api/teacher/add-on-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          announcementId: current.id,
          title: current.title,
        }),
      });
      if (res.ok) {
        setRequestedDone(true);
      }
    } catch {
      // ignore
    } finally {
      setRequesting(false);
    }
  };

  if (!current) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={handleDismiss}
    >
      <div
        className="rwn-sheet-up relative w-full max-w-md overflow-hidden rounded-t-3xl sm:rounded-3xl border border-blue-500/45 bg-gradient-to-b from-[#132245] to-[#0b1222] shadow-[0_24px_64px_-12px_rgba(37,99,235,0.45)] safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="h-1 w-10 rounded-full bg-slate-500/60" />
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="إغلاق الإعلان"
          className="absolute top-3 left-3 z-10 rounded-full bg-black/55 p-1.5 text-slate-300 hover:bg-black/80 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {current.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={current.imageUrl}
            alt={current.title}
            className="h-44 w-full object-cover border-b border-[#1e2d4a]"
          />
        ) : null}

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="default" className="rwn-shimmer">
              <Megaphone className="h-3.5 w-3.5" />
              إعلان جديد من إدارة RWN Tech
            </Badge>
            {queue.length > 1 ? (
              <span className="text-[11px] font-bold text-sky-300">
                ١ من {queue.length}
              </span>
            ) : null}
          </div>

          <h2 className="text-xl font-extrabold text-white leading-snug">
            {current.title}
          </h2>

          <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
            {current.description}
          </p>

          {requestedDone ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              تم إرسال طلبك بنجاح لإدارة RWN Tech وهنتواصل معاك قريب!
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {current.isPaidAddon && !requestedDone ? (
              <Button
                type="button"
                onClick={handleQuickRequest}
                disabled={requesting}
                className="flex-1"
              >
                <Sparkles className="h-4 w-4" />
                {requesting ? "جاري الإرسال..." : current.ctaLabel || "اطلب التفعيل الآن"}
              </Button>
            ) : (
              <Link
                href="/dashboard/announcements"
                onClick={handleDismiss}
                className="flex-1"
              >
                <Button className="w-full">
                  {current.ctaLabel || "عرض كل الإعلانات"}
                </Button>
              </Link>
            )}
            <Button variant="outline" onClick={handleDismiss}>
              تمام
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
