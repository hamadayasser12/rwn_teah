"use client";

import * as React from "react";
import { CheckCircle2, HelpCircle, Search, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import {
  TEACHER_STATUS_LABELS,
  formatArDateTime,
  formatEgp,
} from "@/lib/utils";

interface PackageOpt {
  id: string;
  code: string;
  nameAr: string;
  priceEgp: number;
  durationDays: number;
  maxDevices: number;
  maxStudents: number;
}

interface RequestRow {
  id: string;
  status: string;
  submittedAt: string;
  rejectionReason: string | null;
  infoRequestMessage: string | null;
  resubmissionCount: number;
  teacher: {
    id: string;
    status: string;
    profile: {
      fullName: string;
      phone: string;
      email: string;
      avatarUrl: string | null;
      centerName: string;
      subject: string;
      educationalStage: string;
      governorate: string;
      city: string;
      centerAddress: string;
      bio: string | null;
    } | null;
  };
}

export default function AdminTeacherRequestsPage() {
  const [requests, setRequests] = React.useState<RequestRow[]>([]);
  const [packages, setPackages] = React.useState<PackageOpt[]>([]);
  const [statusFilter, setStatusFilter] = React.useState("PENDING_APPROVAL");
  const [q, setQ] = React.useState("");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [approveTarget, setApproveTarget] = React.useState<RequestRow | null>(null);
  const [approveForm, setApproveForm] = React.useState({
    packageCode: "BASIC",
    durationDays: "30",
    maxDevices: "2",
    maxStudents: "350",
    priceEgp: "500",
    adminNotes: "",
  });

  const [rejectTarget, setRejectTarget] = React.useState<RequestRow | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [allowResubmission, setAllowResubmission] = React.useState(true);

  const [infoTarget, setInfoTarget] = React.useState<RequestRow | null>(null);
  const [infoMessage, setInfoMessage] = React.useState("");

  const loadData = React.useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusFilter !== "ALL") qs.set("status", statusFilter);
    if (q.trim()) qs.set("q", q.trim());
    const res = await fetch(`/api/admin/teacher-requests?${qs.toString()}`);
    const data = await res.json();
    setRequests(data.requests || []);
    setPackages(data.packages || []);
  }, [statusFilter, q]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const selectApprovePkg = (code: string) => {
    const pkg = packages.find((p) => p.code === code);
    setApproveForm((prev) => ({
      ...prev,
      packageCode: code,
      durationDays: pkg ? String(pkg.durationDays) : prev.durationDays,
      maxDevices: pkg ? String(pkg.maxDevices) : prev.maxDevices,
      maxStudents: pkg ? String(pkg.maxStudents) : prev.maxStudents,
      priceEgp: pkg ? String(pkg.priceEgp) : prev.priceEgp,
    }));
  };

  const openApprove = (req: RequestRow) => {
    const basic = packages.find((p) => p.code === "BASIC") || packages[0];
    setApproveForm({
      packageCode: basic?.code || "BASIC",
      durationDays: String(basic?.durationDays ?? 30),
      maxDevices: String(basic?.maxDevices ?? 2),
      maxStudents: String(basic?.maxStudents ?? 350),
      priceEgp: String(basic?.priceEgp ?? 500),
      adminNotes: "",
    });
    setApproveTarget(req);
  };

  const submitApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    const res = await fetch(
      `/api/admin/teacher-requests/${approveTarget.id}/action`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "APPROVE",
          packageCode: approveForm.packageCode,
          durationDays: Number(approveForm.durationDays),
          maxDevices: Number(approveForm.maxDevices),
          maxStudents: Number(approveForm.maxStudents),
          priceEgp: Number(approveForm.priceEgp),
          adminNotes: approveForm.adminNotes,
        }),
      }
    );
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setApproveTarget(null);
      loadData();
    }
  };

  const submitReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const res = await fetch(
      `/api/admin/teacher-requests/${rejectTarget.id}/action`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REJECT",
          rejectionReason: rejectReason,
          allowResubmission,
        }),
      }
    );
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setRejectTarget(null);
      setRejectReason("");
      loadData();
    }
  };

  const submitRequestInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoTarget) return;
    const res = await fetch(
      `/api/admin/teacher-requests/${infoTarget.id}/action`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REQUEST_INFO",
          infoRequestMessage: infoMessage,
        }),
      }
    );
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setInfoTarget(null);
      setInfoMessage("");
      loadData();
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          طلبات تسجيل المدرسين
        </h1>
        <p className="text-sm text-slate-500">
          راجع كل طلب تسجيل جديد، ووافق عليه مع تخصيص الباقة وعدد الأجهزة، أو اطلب بيانات إضافية، أو ارفض الطلب.
        </p>
      </div>

      {feedback ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
          {feedback}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pr-9"
              placeholder="بحث بالاسم، الموبايل، الإيميل، السنتر أو المدينة..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="PENDING_APPROVAL">في انتظار المراجعة</option>
            <option value="NEEDS_INFORMATION">مطلوب بيانات إضافية</option>
            <option value="APPROVED">مقبول</option>
            <option value="REJECTED">مرفوض</option>
            <option value="ALL">الكل</option>
          </Select>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {requests.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center text-sm text-slate-500">
              مفيش طلبات تسجيل في الحالة المختارة حالياً.
            </CardContent>
          </Card>
        ) : (
          requests.map((req) => {
            const p = req.teacher.profile;
            return (
              <Card key={req.id}>
                <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="flex items-start gap-4">
                    {p?.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.avatarUrl}
                        alt={p.fullName}
                        className="h-16 w-16 shrink-0 rounded-2xl object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-xl font-extrabold text-indigo-700">
                        {p?.fullName?.slice(0, 1) || "م"}
                      </div>
                    )}

                    <div className="space-y-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-900">
                          {p?.fullName}
                        </h3>
                        <Badge
                          variant={
                            req.status === "APPROVED"
                              ? "success"
                              : req.status === "REJECTED"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {TEACHER_STATUS_LABELS[req.status] || req.status}
                        </Badge>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                        <span>الموبايل: <strong dir="ltr">{p?.phone}</strong></span>
                        <span>البريد: <strong dir="ltr">{p?.email}</strong></span>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                        <span>السنتر: <strong>{p?.centerName}</strong></span>
                        <span>المادة: <strong>{p?.subject}</strong></span>
                        <span>المرحلة: <strong>{p?.educationalStage}</strong></span>
                      </div>
                      <div className="text-xs text-slate-500">
                        المكان: {p?.governorate} - {p?.city} ({p?.centerAddress}) • تاريخ الطلب:{" "}
                        {formatArDateTime(req.submittedAt)}
                      </div>
                      {p?.bio ? (
                        <p className="text-xs text-slate-500 italic pt-0.5">
                          &ldquo;{p.bio}&rdquo;
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {req.status !== "APPROVED" ? (
                      <Button size="sm" onClick={() => openApprove(req)}>
                        <CheckCircle2 className="h-4 w-4" />
                        قبول وتفعيل
                      </Button>
                    ) : null}
                    {req.status === "PENDING_APPROVAL" ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setInfoTarget(req);
                            setInfoMessage("");
                          }}
                        >
                          <HelpCircle className="h-4 w-4" />
                          طلب بيانات إضافية
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            setRejectTarget(req);
                            setRejectReason("");
                          }}
                        >
                          <XCircle className="h-4 w-4" />
                          رفض
                        </Button>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Approve Modal */}
      <Modal
        open={!!approveTarget}
        onClose={() => setApproveTarget(null)}
        title={`قبول وتفعيل حساب: ${approveTarget?.teacher.profile?.fullName || ""}`}
        description="اختار الباقة وحدد مدة الاشتراك وعدد الأجهزة المسموحة لإنشاء الترخيص وتفعيل الحساب فوراً."
      >
        <form onSubmit={submitApprove} className="space-y-4">
          <div>
            <Label>باقة الاشتراك</Label>
            <Select
              value={approveForm.packageCode}
              onChange={(e) => selectApprovePkg(e.target.value)}
            >
              {packages.map((pkg) => (
                <option key={pkg.code} value={pkg.code}>
                  {pkg.nameAr} ({pkg.code}) — {formatEgp(pkg.priceEgp)}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>مدة الاشتراك (بالأيام)</Label>
              <Input
                type="number"
                min={1}
                required
                value={approveForm.durationDays}
                onChange={(e) =>
                  setApproveForm((p) => ({ ...p, durationDays: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>السعر (ج.م)</Label>
              <Input
                type="number"
                min={0}
                required
                value={approveForm.priceEgp}
                onChange={(e) =>
                  setApproveForm((p) => ({ ...p, priceEgp: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>الحد الأقصى للأجهزة</Label>
              <Input
                type="number"
                min={1}
                required
                value={approveForm.maxDevices}
                onChange={(e) =>
                  setApproveForm((p) => ({ ...p, maxDevices: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>الحد الأقصى للطلاب</Label>
              <Input
                type="number"
                min={10}
                required
                value={approveForm.maxStudents}
                onChange={(e) =>
                  setApproveForm((p) => ({ ...p, maxStudents: e.target.value }))
                }
              />
            </div>
          </div>
          <div>
            <Label>ملاحظات إدارية (اختياري)</Label>
            <Input
              value={approveForm.adminNotes}
              onChange={(e) =>
                setApproveForm((p) => ({ ...p, adminNotes: e.target.value }))
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setApproveTarget(null)}
            >
              إلغاء
            </Button>
            <Button type="submit">تأكيد القبول وإنشاء الترخيص</Button>
          </div>
        </form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="رفض طلب التسجيل"
      >
        <form onSubmit={submitReject} className="space-y-4">
          <div>
            <Label>سبب الرفض *</Label>
            <Textarea
              required
              minLength={5}
              placeholder="اكتب سبب الرفض بوضوح عشان يظهر للمدرس..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={allowResubmission}
              onChange={(e) => setAllowResubmission(e.target.checked)}
            />
            السماح للمدرس بتعديل بياناته وإعادة إرسال الطلب
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectTarget(null)}
            >
              إلغاء
            </Button>
            <Button type="submit" variant="destructive">
              تأكيد الرفض
            </Button>
          </div>
        </form>
      </Modal>

      {/* Request Info Modal */}
      <Modal
        open={!!infoTarget}
        onClose={() => setInfoTarget(null)}
        title="طلب بيانات إضافية من المدرس"
      >
        <form onSubmit={submitRequestInfo} className="space-y-4">
          <div>
            <Label>رسالة للمدرس *</Label>
            <Textarea
              required
              minLength={5}
              placeholder="مثال: برجاء توضيح عنوان السنتر بالتفصيل ورفع صورة شخصية واضحة."
              value={infoMessage}
              onChange={(e) => setInfoMessage(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setInfoTarget(null)}
            >
              إلغاء
            </Button>
            <Button type="submit">إرسال الطلب للمدرس</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
