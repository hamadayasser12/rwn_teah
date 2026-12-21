"use client";

import * as React from "react";
import Link from "next/link";
import { Megaphone, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatEgp } from "@/lib/utils";

interface AnnouncementData {
  id: string;
  title: string;
  body: string;
  ctaText: string | null;
  priceEgp: number | null;
  imageUrl: string | null;
  isPaidAddon: boolean;
  dismissed?: boolean;
  viewed?: boolean;
}

export function AnnouncementPopup() {
  const [announcement, setAnnouncement] = React.useState<AnnouncementData | null>(null);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/teacher/announcements");
        if (!res.ok) return;
        const data = await res.json();
        const list = (data.announcements || []) as AnnouncementData[];
        // Show the first active announcement that hasn't been dismissed by this teacher
        const unread = list.find((a) => !a.dismissed);
        if (unread && active) {
          const seenKey = `rwn_ann_seen_${unread.id}`;
          if (typeof window !== "undefined" && sessionStorage.getItem(seenKey)) {
            return;
          }
          setAnnouncement(unread);
          setOpen(true);
          // Track view automatically
          void fetch(`/api/teacher/announcements/${unread.id}/track`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ event: "VIEW" }),
          }).catch(() => {});
        }
      } catch {
        // ignore offline
      }
    };
    const timer = window.setTimeout(() => void load(), 600);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const handleDismiss = async () => {
    if (announcement) {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`rwn_ann_seen_${announcement.id}`, "1");
      }
      void fetch(`/api/teacher/announcements/${announcement.id}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "DISMISS" }),
      }).catch(() => {});
    }
    setOpen(false);
  };

  const handleClickCta = () => {
    if (announcement) {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`rwn_ann_seen_${announcement.id}`, "1");
      }
      void fetch(`/api/teacher/announcements/${announcement.id}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "CLICK" }),
      }).catch(() => {});
    }
    setOpen(false);
  };

  if (!open || !announcement) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={handleDismiss}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-blue-500/40 bg-gradient-to-b from-[#121f3d] to-[#0b1222] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="إغلاق الإعلان"
          className="absolute top-3 left-3 z-10 rounded-full bg-black/50 p-1.5 text-slate-300 hover:bg-black/70 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {announcement.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={announcement.imageUrl}
            alt={announcement.title}
            className="h-44 w-full object-cover border-b border-[#1e2d4a]"
          />
        ) : null}

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">
              <Megaphone className="h-3.5 w-3.5" />
              إعلان من إدارة RWN Tech
            </Badge>
            {announcement.isPaidAddon && announcement.priceEgp ? (
              <Badge variant="warning">
                <Sparkles className="h-3 w-3" />
                {formatEgp(announcement.priceEgp)}
              </Badge>
            ) : null}
          </div>

          <h2 className="text-xl font-extrabold text-white leading-snug">
            {announcement.title}
          </h2>

          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
            {announcement.body}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <Link
              href="/dashboard/announcements"
              onClick={handleClickCta}
              className="flex-1"
            >
              <Button className="w-full">
                {announcement.ctaText || "عرض التفاصيل وطلب التفعيل"}
              </Button>
            </Link>
            <Button variant="outline" onClick={handleDismiss}>
              إغلاق
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
