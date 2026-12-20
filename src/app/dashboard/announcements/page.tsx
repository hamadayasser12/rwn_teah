"use client";

import * as React from "react";
import { CheckCircle2, Megaphone, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatArDate, formatEgp } from "@/lib/utils";

interface AnnouncementItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  priceEgp: number | null;
  ctaLabel: string;
  targetAddonKey: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
}

interface AddOnReqRow {
  id: string;
  title: string;
  quotedPriceEgp: number | null;
  status: string;
  adminNotes: string | null;
  createdAt: string;
}

const REQ_STATUS_AR: Record<string, string> = {
  PENDING: "تحت المراجعة",
  APPROVED: "تمت الموافقة والتفعيل",
  COMPLETED: "مكتمل",
  REJECTED: "مرفوض",
};

export default function TeacherAnnouncementsPage() {
  const [announcements, setAnnouncements] = React.useState<AnnouncementItem[]>([]);
  const [myRequests, setMyRequests] = React.useState<AddOnReqRow[]>([]);
  const [selected, setSelected] = React.useState<AnnouncementItem | null>(null);
  const [teacherNote, setTeacherNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    const res = await fetch("/api/teacher/announcements");
    const data = await res.json();
    const list: AnnouncementItem[] = data.announcements || [];
    setAnnouncements(list);
    setMyRequests(data.myRequests || []);

    // Track views for each displayed announcement
    for (const a of list) {
      fetch(`/api/teacher/announcements/${a.id}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "view" }),
      }).catch(() => {});
    }
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const openDetails = (ann: AnnouncementItem) => {
    setSelected(ann);
    setTeacherNote("");
    fetch(`/api/teacher/announcements/${ann.id}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "click" }),
    }).catch(() => {});
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/teacher/add-on-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          announcementId: selected.id,
          featureKey: selected.targetAddonKey,
          title: selected.title,
          teacherNote,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(data.message);
        setSelected(null);
        loadData();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">
          إعلانات ومميزات RWN Tech
        </h1>
        <p className="text-sm text-slate-400">
          اكتشف أحدث الإضافات والمميزات المدفوعة والعروض الحصرية المخصصة لباقتك.
        </p>
      </div>

      {feedback ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-bold text-emerald-300">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {announcements.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <Megaphone className="mx-auto h-10 w-10 text-slate-400" />
            <div className="font-bold text-slate-100">مفيش إعلانات جديدة دلوقتي</div>
            <p className="text-sm text-slate-400">
              أول ما إدارة RWN Tech تنزل ميزة جديدة أو عرض خاص هتظهرلك هنا على طول.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
          {announcements.map((ann, idx) => (
            <Card key={ann.id} className={`rwn-fade-up rwn-delay-${Math.min(idx + 1, 6)} overflow-hidden flex flex-col justify-between`}>
              {ann.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ann.imageUrl}
                  alt={ann.title}
                  className="h-44 w-full object-cover border-b border-[#1e2d4a]"
                />
              ) : null}
              <CardContent className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="default">
                      <Sparkles className="h-3 w-3" />
                      عرض RWN Tech
                    </Badge>
                    {ann.priceEgp !== null ? (
                      <Badge variant="warning" className="text-sm px-3 py-1">
                        {formatEgp(ann.priceEgp)}
                      </Badge>
                    ) : null}
                  </div>
                  <h2 className="text-lg font-extrabold text-white">
                    {ann.title}
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                    {ann.description}
                  </p>
                  {ann.expiresAt ? (
                    <div className="text-xs text-slate-400">
                      العرض ساري حتى: {formatArDate(ann.expiresAt)}
                    </div>
                  ) : null}
                </div>

                <Button className="w-full" onClick={() => openDetails(ann)}>
                  {ann.ctaLabel}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Teacher's Submitted Requests */}
      <Card>
        <CardHeader>
          <CardTitle>طلباتي للمميزات الإضافية</CardTitle>
        </CardHeader>
        <CardContent>
          {myRequests.length === 0 ? (
            <p className="text-sm text-slate-400">لسه مبعتش أي طلب ميزة إضافية.</p>
          ) : (
            <div className="space-y-2.5">
              {myRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-3.5 text-sm"
                >
                  <div>
                    <div className="font-bold text-white">{req.title}</div>
                    <div className="text-xs text-slate-400">
                      تاريخ الطلب: {formatArDate(req.createdAt)}
                      {req.quotedPriceEgp !== null
                        ? ` • السعر: ${formatEgp(req.quotedPriceEgp)}`
                        : ""}
                    </div>
                    {req.adminNotes ? (
                      <div className="text-xs text-blue-300 mt-1">
                        رد الإدارة: {req.adminNotes}
                      </div>
                    ) : null}
                  </div>
                  <Badge
                    variant={
                      req.status === "APPROVED" || req.status === "COMPLETED"
                        ? "success"
                        : req.status === "REJECTED"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {REQ_STATUS_AR[req.status] || req.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Request Service Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title || ""}
        description="تقدر تبعت طلب تفعيل الميزة دلوقتي وفريق RWN Tech هيتواصل معاك ويفعلها لحسابك."
      >
        {selected ? (
          <form onSubmit={submitRequest} className="space-y-4">
            {selected.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selected.imageUrl}
                alt={selected.title}
                className="h-40 w-full rounded-xl object-cover border border-[#1e2d4a]"
              />
            ) : null}
            <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
              {selected.description}
            </p>
            {selected.priceEgp !== null ? (
              <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 p-3 text-sm font-bold text-amber-200">
                سعر الميزة: {formatEgp(selected.priceEgp)}
              </div>
            ) : null}
            <div>
              <Label>ملاحظات إضافية لفريق RWN Tech (اختياري)</Label>
              <Textarea
                placeholder="اكتب أفضل وقت للتواصل معاك أو أي استفسار..."
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelected(null)}
              >
                إلغاء
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "جاري الإرسال..." : "تأكيد إرسال الطلب"}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
