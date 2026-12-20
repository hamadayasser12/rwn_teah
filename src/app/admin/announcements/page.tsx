"use client";

import * as React from "react";
import {
  CheckCircle2,
  Edit3,
  Eye,
  Megaphone,
  MousePointerClick,
  Plus,
  ShoppingBag,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { AvatarUploader } from "@/components/avatar-uploader";
import {
  AUDIENCE_LABELS,
  formatArDate,
  formatArNumber,
  formatEgp,
} from "@/lib/utils";

interface AnnouncementRow {
  id: string;
  title: string;
  description: string;
  imageFileId: string | null;
  imageUrl: string | null;
  priceEgp: number | null;
  ctaLabel: string;
  targetAudience: string;
  targetTeacherIds: string[] | null;
  targetAddonKey: string | null;
  status: string;
  scheduledFor: string | null;
  expiresAt: string | null;
  analytics: {
    uniqueViews: number;
    totalViews: number;
    totalClicks: number;
    totalRequests: number;
    conversionRate: number;
  };
}

interface AddOnReqRow {
  id: string;
  title: string;
  quotedPriceEgp: number | null;
  teacherNote: string | null;
  status: string;
  createdAt: string;
  teacher: {
    profile: { fullName: string; phone: string; centerName: string } | null;
  };
}

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = React.useState<AnnouncementRow[]>([]);
  const [addOnRequests, setAddOnRequests] = React.useState<AddOnReqRow[]>([]);
  const [teachers, setTeachers] = React.useState<
    Array<{ id: string; profile: { fullName: string; centerName: string } | null }>
  >([]);
  const [features, setFeatures] = React.useState<
    Array<{ key: string; nameAr: string; isAddon: boolean }>
  >([]);
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AnnouncementRow | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    title: "",
    description: "",
    priceEgp: "299",
    ctaLabel: "اطلب الميزة دلوقتي",
    targetAudience: "ALL_TEACHERS",
    targetTeacherIds: [] as string[],
    targetAddonKey: "online_exams_addon",
    status: "PUBLISHED",
    scheduledFor: "",
    expiresAt: "",
  });
  const [banner, setBanner] = React.useState<{
    fileId: string | null;
    url: string | null;
    uploadToken: string | null;
  }>({ fileId: null, url: null, uploadToken: null });

  const loadData = React.useCallback(async () => {
    const [aRes, rRes] = await Promise.all([
      fetch("/api/admin/announcements"),
      fetch("/api/admin/add-on-requests"),
    ]);
    const aJson = await aRes.json();
    const rJson = await rRes.json();
    setAnnouncements(aJson.announcements || []);
    setTeachers(aJson.teachers || []);
    setFeatures(aJson.features || []);
    setAddOnRequests(rJson.requests || []);
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const openNew = () => {
    setEditing(null);
    setForm({
      title: "",
      description: "",
      priceEgp: "299",
      ctaLabel: "اطلب الميزة دلوقتي",
      targetAudience: "ALL_TEACHERS",
      targetTeacherIds: [],
      targetAddonKey: "online_exams_addon",
      status: "PUBLISHED",
      scheduledFor: "",
      expiresAt: "",
    });
    setBanner({ fileId: null, url: null, uploadToken: null });
    setOpen(true);
  };

  const openEdit = (a: AnnouncementRow) => {
    setEditing(a);
    setForm({
      title: a.title,
      description: a.description,
      priceEgp: a.priceEgp !== null ? String(a.priceEgp) : "",
      ctaLabel: a.ctaLabel,
      targetAudience: a.targetAudience,
      targetTeacherIds: Array.isArray(a.targetTeacherIds) ? a.targetTeacherIds : [],
      targetAddonKey: a.targetAddonKey || "online_exams_addon",
      status: a.status,
      scheduledFor: a.scheduledFor ? a.scheduledFor.slice(0, 16) : "",
      expiresAt: a.expiresAt ? a.expiresAt.slice(0, 10) : "",
    });
    setBanner({
      fileId: a.imageFileId,
      url: a.imageUrl,
      uploadToken: null,
    });
    setOpen(true);
  };

  const saveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editing
      ? `/api/admin/announcements/${editing.id}`
      : "/api/admin/announcements";
    const method = editing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        description: form.description,
        imageFileId: banner.fileId,
        imageUrl: banner.url,
        priceEgp: form.priceEgp !== "" ? Number(form.priceEgp) : null,
        ctaLabel: form.ctaLabel,
        targetAudience: form.targetAudience,
        targetTeacherIds:
          form.targetAudience === "SELECTED_TEACHERS" ? form.targetTeacherIds : null,
        targetAddonKey: form.targetAddonKey || null,
        status: form.status,
        scheduledFor: form.scheduledFor
          ? new Date(form.scheduledFor).toISOString()
          : null,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setOpen(false);
      loadData();
    }
  };

  const deleteAnnouncement = async (id: string) => {
    if (!confirm("متأكد من حذف الإعلان ده؟")) return;
    await fetch(`/api/admin/announcements/${id}`, { method: "DELETE" });
    loadData();
  };

  const updateAddOnRequest = async (id: string, status: "APPROVED" | "REJECTED") => {
    const res = await fetch(`/api/admin/add-on-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        adminNotes:
          status === "APPROVED"
            ? "تم تفعيل الميزة على حسابك بنجاح!"
            : "تم إغلاق الطلب حالياً.",
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">
            الإعلانات والمميزات المدفوعة (Add-Ons)
          </h1>
          <p className="text-sm text-slate-400">
            انشر إعلانات موجهة داخل تطبيقات المدرسين، وتابع المشاهدات والضغطات ومعدل التحويل وطلبات التفعيل.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          إعلان جديد
        </Button>
      </div>

      {feedback ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-bold text-emerald-300">
          {feedback}
        </div>
      ) : null}

      {/* Published / Draft Announcements with Analytics */}
      <div className="grid gap-5 md:grid-cols-2">
        {announcements.length === 0 ? (
          <Card className="md:col-span-2">
            <CardContent className="p-10 text-center space-y-2">
              <Megaphone className="mx-auto h-10 w-10 text-slate-400" />
              <div className="font-bold text-slate-100">مفيش إعلانات منشورة لسه</div>
              <p className="text-sm text-slate-400">
                ابدأ بنشر أول إعلان لميزة جديدة زي &ldquo;الامتحانات الإلكترونية&rdquo; وتابع طلبات المدرسين.
              </p>
            </CardContent>
          </Card>
        ) : (
          announcements.map((a) => (
            <Card key={a.id} className="overflow-hidden">
              {a.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={a.imageUrl}
                  alt={a.title}
                  className="h-40 w-full object-cover border-b border-[#1e2d4a]"
                />
              ) : null}
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      <Badge
                        variant={
                          a.status === "PUBLISHED"
                            ? "success"
                            : a.status === "SCHEDULED"
                              ? "info"
                              : "secondary"
                        }
                      >
                        {a.status === "PUBLISHED"
                          ? "منشور"
                          : a.status === "SCHEDULED"
                            ? "مجدول"
                            : a.status === "DRAFT"
                              ? "مسودة"
                              : "مؤرشف"}
                      </Badge>
                      <Badge variant="purple">
                        {AUDIENCE_LABELS[a.targetAudience] || a.targetAudience}
                      </Badge>
                      {a.priceEgp !== null ? (
                        <Badge variant="warning">{formatEgp(a.priceEgp)}</Badge>
                      ) : null}
                    </div>
                    <h3 className="text-lg font-extrabold text-white">
                      {a.title}
                    </h3>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(a)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-400"
                      onClick={() => deleteAnnouncement(a.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {a.description}
                </p>

                {/* Analytics Strip */}
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-[#0a1122] p-2">
                    <div className="text-slate-400 flex items-center justify-center gap-1">
                      <Eye className="h-3 w-3" /> مشاهدات
                    </div>
                    <div className="font-extrabold text-white mt-0.5">
                      {formatArNumber(a.analytics.totalViews)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-sky-500/12 p-2">
                    <div className="text-sky-400 flex items-center justify-center gap-1">
                      <MousePointerClick className="h-3 w-3" /> ضغطات
                    </div>
                    <div className="font-extrabold text-sky-200 mt-0.5">
                      {formatArNumber(a.analytics.totalClicks)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-500/12 p-2">
                    <div className="text-emerald-400 flex items-center justify-center gap-1">
                      <ShoppingBag className="h-3 w-3" /> طلبات
                    </div>
                    <div className="font-extrabold text-emerald-200 mt-0.5">
                      {formatArNumber(a.analytics.totalRequests)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-indigo-500/15 p-2">
                    <div className="text-blue-300">تحويل</div>
                    <div className="font-extrabold text-indigo-200 mt-0.5">
                      {a.analytics.conversionRate}%
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Incoming Add-On Service Requests */}
      <Card>
        <CardHeader>
          <CardTitle>طلبات المميزات الإضافية الواردة من المدرسين</CardTitle>
        </CardHeader>
        <CardContent>
          {addOnRequests.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">
              لسه مفيش طلبات مميزات واردة من المدرسين.
            </p>
          ) : (
            <div className="space-y-3">
              {addOnRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-4 text-sm"
                >
                  <div>
                    <div className="font-extrabold text-white">
                      {req.title}{" "}
                      {req.quotedPriceEgp !== null ? (
                        <span className="text-amber-400">
                          ({formatEgp(req.quotedPriceEgp)})
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      المدرس: <strong>{req.teacher.profile?.fullName}</strong> (
                      {req.teacher.profile?.centerName}) •{" "}
                      <span dir="ltr">{req.teacher.profile?.phone}</span> •{" "}
                      {formatArDate(req.createdAt)}
                    </div>
                    {req.teacherNote ? (
                      <div className="text-xs text-slate-400 mt-1">
                        ملاحظة المدرس: {req.teacherNote}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {req.status === "PENDING" ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() => updateAddOnRequest(req.id, "APPROVED")}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          موافقة وتفعيل
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => updateAddOnRequest(req.id, "REJECTED")}
                        >
                          <XCircle className="h-4 w-4" />
                          رفض
                        </Button>
                      </>
                    ) : (
                      <Badge
                        variant={
                          req.status === "APPROVED" || req.status === "COMPLETED"
                            ? "success"
                            : "danger"
                        }
                      >
                        {req.status === "APPROVED" ? "مفعل" : "مرفوض"}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Announcement Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "تعديل الإعلان" : "إنشاء إعلان جديد للمدرسين"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={saveAnnouncement} className="space-y-4">
          <AvatarUploader
            valueUrl={banner.url}
            valueFileId={banner.fileId}
            uploadToken={banner.uploadToken}
            category="ANNOUNCEMENT_BANNER"
            label="صورة بانر الإعلان (Vercel Blob)"
            aspect="banner"
            onChange={setBanner}
          />

          <div>
            <Label>عنوان الإعلان *</Label>
            <Input
              required
              placeholder="مثال: ميزة جديدة وصلت!"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div>
            <Label>الوصف *</Label>
            <Textarea
              required
              placeholder="دلوقتي تقدر تعمل امتحانات إلكترونية لطلابك وتتابع مستواهم بشكل أسهل."
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>السعر (ج.م) — اختياري</Label>
              <Input
                type="number"
                min={0}
                value={form.priceEgp}
                onChange={(e) =>
                  setForm((p) => ({ ...p, priceEgp: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>نص زر الطلب (CTA)</Label>
              <Input
                required
                value={form.ctaLabel}
                onChange={(e) =>
                  setForm((p) => ({ ...p, ctaLabel: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>الفئة المستهدفة *</Label>
              <Select
                value={form.targetAudience}
                onChange={(e) =>
                  setForm((p) => ({ ...p, targetAudience: e.target.value }))
                }
              >
                {Object.entries(AUDIENCE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>حالة النشر</Label>
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.target.value }))
                }
              >
                <option value="PUBLISHED">نشر فوري</option>
                <option value="SCHEDULED">جدولة لموعد محدد</option>
                <option value="DRAFT">مسودة</option>
                <option value="ARCHIVED">مؤرشف</option>
              </Select>
            </div>
            <div>
              <Label>الميزة المرتبطة (للاستهداف أو التفعيل التلقائي)</Label>
              <Select
                value={form.targetAddonKey}
                onChange={(e) =>
                  setForm((p) => ({ ...p, targetAddonKey: e.target.value }))
                }
              >
                <option value="">بدون ربط محدد</option>
                {features.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.nameAr} ({f.key})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>تاريخ انتهاء العرض (اختياري)</Label>
              <Input
                type="date"
                value={form.expiresAt}
                onChange={(e) =>
                  setForm((p) => ({ ...p, expiresAt: e.target.value }))
                }
              />
            </div>
          </div>

          {form.status === "SCHEDULED" ? (
            <div>
              <Label>موعد النشر المجدول</Label>
              <Input
                type="datetime-local"
                required
                value={form.scheduledFor}
                onChange={(e) =>
                  setForm((p) => ({ ...p, scheduledFor: e.target.value }))
                }
              />
            </div>
          ) : null}

          {form.targetAudience === "SELECTED_TEACHERS" ? (
            <div>
              <Label>اختار المدرسين المستهدفين</Label>
              <div className="max-h-40 overflow-y-auto rounded-xl border border-[#1e2d4a] p-3 space-y-1.5">
                {teachers.map((t) => (
                  <label key={t.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={form.targetTeacherIds.includes(t.id)}
                      onChange={() =>
                        setForm((p) => ({
                          ...p,
                          targetTeacherIds: p.targetTeacherIds.includes(t.id)
                            ? p.targetTeacherIds.filter((id) => id !== t.id)
                            : [...p.targetTeacherIds, t.id],
                        }))
                      }
                    />
                    <span>
                      {t.profile?.fullName} — {t.profile?.centerName}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit">حفظ الإعلان</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
