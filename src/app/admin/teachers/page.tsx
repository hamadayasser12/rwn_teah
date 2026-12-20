"use client";

import * as React from "react";
import { Ban, Package, Play, Search } from "lucide-react";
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
  formatArDate,
  formatArNumber,
  formatEgp,
} from "@/lib/utils";

interface TeacherRow {
  id: string;
  status: string;
  suspensionReason: string | null;
  profile: {
    fullName: string;
    phone: string;
    email: string;
    avatarUrl: string | null;
    centerName: string;
    subject: string;
    city: string;
  } | null;
  tenant: {
    _count: { students: number; groups: number; lessons: number };
  };
  subscriptions: Array<{
    id: string;
    status: string;
    priceEgp: number;
    expiresAt: string;
    maxDevices: number;
    maxStudents: number;
    package: { code: string; nameAr: string };
  }>;
  devices: Array<{ id: string; status: string }>;
}

interface PackageOpt {
  code: string;
  nameAr: string;
  priceEgp: number;
  durationDays: number;
  maxDevices: number;
  maxStudents: number;
}

export default function AdminTeachersPage() {
  const [teachers, setTeachers] = React.useState<TeacherRow[]>([]);
  const [packages, setPackages] = React.useState<PackageOpt[]>([]);
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [suspendTarget, setSuspendTarget] = React.useState<TeacherRow | null>(null);
  const [suspendReason, setSuspendReason] = React.useState("");

  const [pkgTarget, setPkgTarget] = React.useState<TeacherRow | null>(null);
  const [pkgForm, setPkgForm] = React.useState({
    packageCode: "BASIC",
    expiresAt: "",
    maxDevices: "2",
    maxStudents: "350",
    priceEgp: "500",
  });

  const loadData = React.useCallback(async () => {
    const qs = new URLSearchParams();
    if (q.trim()) qs.set("q", q.trim());
    if (statusFilter !== "ALL") qs.set("status", statusFilter);
    const res = await fetch(`/api/admin/teachers?${qs.toString()}`);
    const data = await res.json();
    setTeachers(data.teachers || []);
    setPackages(data.packages || []);
  }, [q, statusFilter]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const handleSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    const res = await fetch(`/api/admin/teachers/${suspendTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SUSPEND",
        suspensionReason: suspendReason,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setSuspendTarget(null);
      setSuspendReason("");
      loadData();
    }
  };

  const handleReactivate = async (id: string) => {
    const res = await fetch(`/api/admin/teachers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REACTIVATE" }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      loadData();
    }
  };

  const openChangePackage = (t: TeacherRow) => {
    const sub = t.subscriptions[0];
    const expDate = new Date();
    expDate.setDate(expDate.getDate() + 30);
    const defaultExp = expDate.toISOString().slice(0, 10);
    setPkgForm({
      packageCode: sub?.package.code || "BASIC",
      expiresAt: sub?.expiresAt ? sub.expiresAt.slice(0, 10) : defaultExp,
      maxDevices: String(sub?.maxDevices ?? 2),
      maxStudents: String(sub?.maxStudents ?? 350),
      priceEgp: String(sub?.priceEgp ?? 500),
    });
    setPkgTarget(t);
  };

  const handleChangePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgTarget) return;
    const res = await fetch(`/api/admin/teachers/${pkgTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CHANGE_PACKAGE",
        packageCode: pkgForm.packageCode,
        expiresAt: new Date(pkgForm.expiresAt).toISOString(),
        maxDevices: Number(pkgForm.maxDevices),
        maxStudents: Number(pkgForm.maxStudents),
        priceEgp: Number(pkgForm.priceEgp),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setPkgTarget(null);
      loadData();
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">إدارة المدرسين</h1>
        <p className="text-sm text-slate-400">
          عرض كل المدرسين، عدد الطلاب، حالة الاشتراك، الأجهزة، إيقاف الحسابات وتغيير الباقات.
        </p>
      </div>

      {feedback ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-bold text-emerald-300">
          {feedback}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pr-9"
              placeholder="ابحث بالاسم أو السنتر أو الموبايل أو الإيميل..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">كل الحالات</option>
            <option value="APPROVED">مقبول ومفعل</option>
            <option value="PENDING_APPROVAL">في انتظار المراجعة</option>
            <option value="SUSPENDED">موقوف</option>
            <option value="REJECTED">مرفوض</option>
          </Select>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-[#0a1122] border-b border-[#1e2d4a] text-xs font-bold text-slate-300">
              <tr>
                <th className="px-4 py-3">المدرس والسنتر</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3">الطلاب</th>
                <th className="px-4 py-3">الباقة والانتهاء</th>
                <th className="px-4 py-3">الأجهزة</th>
                <th className="px-4 py-3 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2d4a]">
              {teachers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    مفيش مدرسين مطابقين للبحث.
                  </td>
                </tr>
              ) : (
                teachers.map((t) => {
                  const sub = t.subscriptions[0];
                  const activeDevices = t.devices.filter((d) => d.status === "ACTIVE").length;
                  return (
                    <tr key={t.id} className="hover:bg-[#0a1122]/80">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {t.profile?.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={t.profile.avatarUrl}
                              alt={t.profile.fullName}
                              className="h-10 w-10 rounded-full object-cover border border-[#1e2d4a]"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600/20 font-bold text-blue-300">
                              {t.profile?.fullName?.slice(0, 1) || "م"}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-white">
                              {t.profile?.fullName}
                            </div>
                            <div className="text-xs text-slate-400">
                              {t.profile?.centerName} • {t.profile?.subject} •{" "}
                              <span dir="ltr">{t.profile?.phone}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            t.status === "APPROVED"
                              ? "success"
                              : t.status === "SUSPENDED" || t.status === "REJECTED"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {TEACHER_STATUS_LABELS[t.status] || t.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-bold">
                        {formatArNumber(t.tenant._count.students)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {sub ? (
                          <>
                            <div className="font-bold text-slate-100">
                              {sub.package.nameAr} ({formatEgp(sub.priceEgp)})
                            </div>
                            <div className="text-slate-400">
                              ينتهي: {formatArDate(sub.expiresAt)}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400">بدون اشتراك</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {formatArNumber(activeDevices)} /{" "}
                        {formatArNumber(sub?.maxDevices ?? 0)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openChangePackage(t)}
                          >
                            <Package className="h-3.5 w-3.5" />
                            الباقة
                          </Button>
                          {t.status === "SUSPENDED" ? (
                            <Button
                              size="sm"
                              onClick={() => handleReactivate(t.id)}
                            >
                              <Play className="h-3.5 w-3.5" />
                              تفعيل
                            </Button>
                          ) : t.status === "APPROVED" ? (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setSuspendTarget(t);
                                setSuspendReason("");
                              }}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              إيقاف
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Suspend Modal */}
      <Modal
        open={!!suspendTarget}
        onClose={() => setSuspendTarget(null)}
        title={`إيقاف حساب: ${suspendTarget?.profile?.fullName || ""}`}
        description="هيتم إنهاء كل الجلسات النشطة فوراً ومنع الدخول والمزامنة مع الحفاظ الكامل على كل بيانات المدرس."
      >
        <form onSubmit={handleSuspend} className="space-y-4">
          <div>
            <Label>سبب الإيقاف *</Label>
            <Textarea
              required
              minLength={3}
              placeholder="مثال: تأخر تجديد الاشتراك الشهري..."
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSuspendTarget(null)}
            >
              إلغاء
            </Button>
            <Button type="submit" variant="destructive">
              تأكيد الإيقاف الفوري
            </Button>
          </div>
        </form>
      </Modal>

      {/* Change Package Modal */}
      <Modal
        open={!!pkgTarget}
        onClose={() => setPkgTarget(null)}
        title={`تغيير باقة: ${pkgTarget?.profile?.fullName || ""}`}
      >
        <form onSubmit={handleChangePackage} className="space-y-4">
          <div>
            <Label>الباقة</Label>
            <Select
              value={pkgForm.packageCode}
              onChange={(e) => {
                const pkg = packages.find((p) => p.code === e.target.value);
                setPkgForm((prev) => ({
                  ...prev,
                  packageCode: e.target.value,
                  maxDevices: pkg ? String(pkg.maxDevices) : prev.maxDevices,
                  maxStudents: pkg ? String(pkg.maxStudents) : prev.maxStudents,
                  priceEgp: pkg ? String(pkg.priceEgp) : prev.priceEgp,
                }));
              }}
            >
              {packages.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.nameAr} ({p.code}) — {formatEgp(p.priceEgp)}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>تاريخ انتهاء الاشتراك</Label>
              <Input
                type="date"
                required
                value={pkgForm.expiresAt}
                onChange={(e) =>
                  setPkgForm((p) => ({ ...p, expiresAt: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>السعر (ج.م)</Label>
              <Input
                type="number"
                min={0}
                required
                value={pkgForm.priceEgp}
                onChange={(e) =>
                  setPkgForm((p) => ({ ...p, priceEgp: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>حد الأجهزة</Label>
              <Input
                type="number"
                min={1}
                required
                value={pkgForm.maxDevices}
                onChange={(e) =>
                  setPkgForm((p) => ({ ...p, maxDevices: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>حد الطلاب</Label>
              <Input
                type="number"
                min={10}
                required
                value={pkgForm.maxStudents}
                onChange={(e) =>
                  setPkgForm((p) => ({ ...p, maxStudents: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPkgTarget(null)}
            >
              إلغاء
            </Button>
            <Button type="submit">حفظ الباقة الجديدة</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
