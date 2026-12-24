"use client";

import * as React from "react";
import {
  Archive,
  Download,
  Edit3,
  Eye,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { BarcodeSvg } from "@/components/barcode-svg";
import {
  ATTENDANCE_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  formatArDate,
  formatEgp,
} from "@/lib/utils";

interface GroupItem {
  id: string;
  name: string;
  monthlyFee: number;
}

interface StudentItem {
  id: string;
  fullName: string;
  phone: string;
  guardianPhone: string;
  gradeLevel: string;
  groupId: string | null;
  status: "ACTIVE" | "ARCHIVED" | "SUSPENDED";
  barcode: string;
  enrolledAt: string;
  notes: string | null;
  group: { id: string; name: string; monthlyFee: number } | null;
}

interface StudentProfileDetail extends StudentItem {
  attendance: Array<{
    id: string;
    status: string;
    scannedAt: string;
    lesson: { title: string; lessonDate: string };
  }>;
  payments: Array<{
    id: string;
    billingMonth: string;
    amountDue: number;
    amountPaid: number;
    remainingAmount: number;
    status: string;
    receiptNumber: string;
  }>;
  examResults: Array<{
    id: string;
    score: number;
    percentage: number;
    rank: number | null;
    exam: { title: string; maxScore: number };
  }>;
}

export default function StudentsPage() {
  const [students, setStudents] = React.useState<StudentItem[]>([]);
  const [groups, setGroups] = React.useState<GroupItem[]>([]);
  const [q, setQ] = React.useState("");
  const [groupFilter, setGroupFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ACTIVE");
  const [loading, setLoading] = React.useState(true);
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const savingRef = React.useRef(false);
  const [editing, setEditing] = React.useState<StudentItem | null>(null);
  const [form, setForm] = React.useState({
    fullName: "",
    phone: "",
    guardianPhone: "",
    gradeLevel: "",
    groupId: "",
    notes: "",
  });

  const [profileDetail, setProfileDetail] = React.useState<StudentProfileDetail | null>(null);
  const [printCardsOpen, setPrintCardsOpen] = React.useState(false);
  const excelInputRef = React.useRef<HTMLInputElement>(null);

  const loadGroups = React.useCallback(async () => {
    try {
      const grRes = await fetch("/api/teacher/groups");
      if (grRes.ok) {
        const grJson = await grRes.json();
        setGroups(grJson.groups || []);
      }
    } catch {
      // ignore offline
    }
  }, []);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (groupFilter !== "ALL") params.set("groupId", groupFilter);
      params.set("status", statusFilter);

      const stRes = await fetch(`/api/teacher/students?${params.toString()}`);
      const stJson = await stRes.json();
      setStudents(stJson.students || []);
    } finally {
      setLoading(false);
    }
  }, [q, groupFilter, statusFilter]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadGroups();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadGroups]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, q.trim() ? 220 : 0);
    return () => window.clearTimeout(id);
  }, [loadData, q]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      fullName: "",
      phone: "",
      guardianPhone: "",
      gradeLevel: "",
      groupId: groups[0]?.id || "",
      notes: "",
    });
    setFormOpen(true);
  };

  const openEdit = (st: StudentItem) => {
    setEditing(st);
    setForm({
      fullName: st.fullName,
      phone: st.phone,
      guardianPhone: st.guardianPhone,
      gradeLevel: st.gradeLevel,
      groupId: st.groupId || "",
      notes: st.notes || "",
    });
    setFormOpen(true);
  };

  const saveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setFeedback(null);
    try {
      const url = editing
        ? `/api/teacher/students/${editing.id}`
        : "/api/teacher/students";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          groupId: form.groupId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "تعذر حفظ الطالب" });
        return;
      }
      setFeedback({ type: "ok", text: data.message || "تم الحفظ بنجاح" });
      setFormOpen(false);
      await loadData();
    } catch {
      setFeedback({ type: "err", text: "تعذر الاتصال بالسيرفر، جرب تاني" });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const toggleArchive = async (st: StudentItem) => {
    const nextStatus = st.status === "ARCHIVED" ? "ACTIVE" : "ARCHIVED";
    const res = await fetch(`/api/teacher/students/${st.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback({
        type: "ok",
        text: nextStatus === "ARCHIVED" ? "تم أرشفة الطالب" : "تم استعادة الطالب",
      });
      loadData();
    } else {
      setFeedback({ type: "err", text: data.error || "حصل خطأ" });
    }
  };

  const openProfile = async (id: string) => {
    const res = await fetch(`/api/teacher/students/${id}`);
    const data = await res.json();
    if (res.ok) setProfileDetail(data.student);
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/teacher/students/import", {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback({ type: "ok", text: data.message });
      loadData();
    } else {
      setFeedback({ type: "err", text: data.error || "فشل استيراد ملف Excel" });
    }
    if (excelInputRef.current) excelInputRef.current.value = "";
  };

  const handleResequenceCodes = async () => {
    if (
      !window.confirm(
        "هل تريد ترقيم أكواد الطلاب القديمة تلقائياً بأرقام متسلسلة تبدأ من 201 (مثل 201، 202، 203...)؟"
      )
    ) {
      return;
    }
    const res = await fetch("/api/teacher/students/resequence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ onlyLegacy: true, startFrom: 201 }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback({ type: "ok", text: data.message });
      loadData();
    } else {
      setFeedback({ type: "err", text: data.error || "تعذر ترقيم الأكواد" });
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print rwn-fade-up flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">الطلاب</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            إدارة بيانات الطلاب، كروت الباركود Code 128، واستيراد وتصدير Excel.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleExcelImport}
          />
          <Button
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            onClick={() => excelInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            استيراد Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            type="button"
            className="w-full sm:w-auto"
            onClick={handleResequenceCodes}
          >
            ترقيم الأكواد (201، 202...)
          </Button>
          <Button
            variant="outline"
            size="sm"
            type="button"
            className="w-full sm:w-auto"
            onClick={() => {
              window.open("/api/teacher/students/export", "_blank", "noopener");
            }}
          >
            <Download className="h-4 w-4" />
            تصدير Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            onClick={() => setPrintCardsOpen(true)}
            disabled={students.length === 0}
          >
            <Printer className="h-4 w-4" />
            كروت الباركود
          </Button>
          <Button size="sm" className="w-full sm:w-auto" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            إضافة طالب
          </Button>
        </div>
      </div>

      {feedback ? (
        <div
          className={`no-print rounded-xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-300"
              : "border-rose-500/35 bg-rose-500/12 text-rose-300"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* Filters */}
      <Card className="no-print rwn-fade-up rwn-delay-1">
        <CardContent className="p-3 sm:p-4 grid gap-2.5 sm:gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pr-9"
              placeholder="ابحث بالاسم أو الموبايل أو الباركود..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
          >
            <option value="ALL">كل المجموعات</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ACTIVE">الطلاب النشطين</option>
            <option value="ARCHIVED">الطلاب المؤرشفين</option>
            <option value="ALL">الكل</option>
          </Select>
        </CardContent>
      </Card>

      {/* Mobile Students Cards */}
      <div className="no-print md:hidden space-y-2.5 rwn-fade-up rwn-delay-2">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#131e36]" />
          ))
        ) : students.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-slate-400">
              مفيش طلاب مطابقين للبحث حالياً.
            </CardContent>
          </Card>
        ) : (
          students.map((st) => (
            <Card key={st.id} className="overflow-hidden active:scale-[0.99] transition-transform">
              <CardContent className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold text-white truncate">{st.fullName}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {st.gradeLevel} •{" "}
                      <span className="text-blue-400 font-semibold">
                        {st.group?.name || "بدون مجموعة"}
                      </span>
                    </div>
                  </div>
                  <Badge
                    variant={
                      st.status === "ACTIVE"
                        ? "success"
                        : st.status === "ARCHIVED"
                          ? "secondary"
                          : "danger"
                    }
                  >
                    {st.status === "ACTIVE"
                      ? "نشط"
                      : st.status === "ARCHIVED"
                        ? "مؤرشف"
                        : "موقوف"}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0a1122] px-3 py-2 text-[11px]">
                  <code dir="ltr" className="font-bold text-sky-300">
                    {st.barcode}
                  </code>
                  <span dir="ltr" className="text-slate-300 font-semibold">
                    {st.phone}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>ولي الأمر: <span dir="ltr" className="text-slate-300">{st.guardianPhone}</span></span>
                  <span>{formatArDate(st.enrolledAt)}</span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-[#1e2d4a]">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => openProfile(st.id)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    عرض
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => openEdit(st)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    تعديل
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => toggleArchive(st)}
                  >
                    {st.status === "ARCHIVED" ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5 text-emerald-400" />
                        استعادة
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5 text-amber-400" />
                        أرشفة
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Desktop Students Table */}
      <Card className="no-print hidden md:block overflow-hidden rwn-fade-up rwn-delay-2">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-[#0a1122] border-b border-[#1e2d4a] text-xs font-bold text-slate-300">
              <tr>
                <th className="px-4 py-3">الطالب</th>
                <th className="px-4 py-3">الباركود</th>
                <th className="px-4 py-3">الموبايل / ولي الأمر</th>
                <th className="px-4 py-3">الصف / المجموعة</th>
                <th className="px-4 py-3">تاريخ التسجيل</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2d4a]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    جاري تحميل الطلاب...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    مفيش طلاب مطابقين للبحث حالياً.
                  </td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr key={st.id} className="hover:bg-[#0a1122]/80">
                    <td className="px-4 py-3 font-bold text-white">
                      {st.fullName}
                    </td>
                    <td className="px-4 py-3">
                      <code
                        dir="ltr"
                        className="rounded-lg bg-[#131e36] px-2 py-1 text-xs font-bold text-slate-100"
                      >
                        {st.barcode}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div dir="ltr" className="text-right font-semibold">
                        {st.phone}
                      </div>
                      <div dir="ltr" className="text-right text-slate-400">
                        ولي الأمر: {st.guardianPhone}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-slate-100">
                        {st.gradeLevel}
                      </div>
                      <div className="text-blue-400">
                        {st.group?.name || "بدون مجموعة"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {formatArDate(st.enrolledAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          st.status === "ACTIVE"
                            ? "success"
                            : st.status === "ARCHIVED"
                              ? "secondary"
                              : "danger"
                        }
                      >
                        {st.status === "ACTIVE"
                          ? "نشط"
                          : st.status === "ARCHIVED"
                            ? "مؤرشف"
                            : "موقوف"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openProfile(st.id)}
                          title="عرض الملف"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(st)}
                          title="تعديل"
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleArchive(st)}
                          title={st.status === "ARCHIVED" ? "استعادة" : "أرشفة"}
                        >
                          {st.status === "ARCHIVED" ? (
                            <RotateCcw className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <Archive className="h-4 w-4 text-amber-400" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add/Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "تعديل بيانات الطالب" : "إضافة طالب جديد"}
        description="هيتم إنشاء باركود Code 128 فريد لكل طالب تلقائياً."
      >
        <form onSubmit={saveStudent} className="space-y-4">
          <div>
            <Label>الاسم بالكامل *</Label>
            <Input
              required
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>رقم موبايل الطالب *</Label>
              <Input
                dir="ltr"
                required
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
            <div>
              <Label>موبايل ولي الأمر *</Label>
              <Input
                dir="ltr"
                required
                value={form.guardianPhone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, guardianPhone: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>الصف الدراسي *</Label>
              <Input
                required
                placeholder="مثال: الصف الثالث الثانوي"
                value={form.gradeLevel}
                onChange={(e) =>
                  setForm((p) => ({ ...p, gradeLevel: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>المجموعة</Label>
              <Select
                value={form.groupId}
                onChange={(e) => setForm((p) => ({ ...p, groupId: e.target.value }))}
              >
                <option value="">بدون مجموعة حالياً</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label>ملاحظات</Label>
            <Input
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setFormOpen(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "جاري الحفظ..." : "حفظ الطالب"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Student Profile Modal */}
      <Modal
        open={!!profileDetail}
        onClose={() => setProfileDetail(null)}
        title={profileDetail ? `ملف الطالب: ${profileDetail.fullName}` : ""}
        maxWidthClass="max-w-2xl"
      >
        {profileDetail ? (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-[#1e2d4a] bg-[#0a1122] p-4">
              <div className="space-y-1 text-sm">
                <div>
                  <span className="text-slate-400">الصف الدراسي:</span>{" "}
                  <strong>{profileDetail.gradeLevel}</strong>
                </div>
                <div>
                  <span className="text-slate-400">المجموعة:</span>{" "}
                  <strong>{profileDetail.group?.name || "بدون مجموعة"}</strong>
                </div>
                <div>
                  <span className="text-slate-400">الموبايل:</span>{" "}
                  <strong dir="ltr">{profileDetail.phone}</strong>
                </div>
                <div>
                  <span className="text-slate-400">ولي الأمر:</span>{" "}
                  <strong dir="ltr">{profileDetail.guardianPhone}</strong>
                </div>
              </div>
              <div className="rounded-xl border border-[#26385b] bg-white p-2 text-center">
                <BarcodeSvg value={profileDetail.barcode} height={46} width={1.4} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 text-center">
              <div className="rounded-xl bg-emerald-500/12 p-3">
                <div className="text-xs text-emerald-400">سجل الحضور</div>
                <div className="text-xl font-extrabold text-emerald-200">
                  {profileDetail.attendance.length}
                </div>
              </div>
              <div className="rounded-xl bg-blue-500/15 p-3">
                <div className="text-xs text-blue-400">المدفوعات</div>
                <div className="text-xl font-extrabold text-blue-200">
                  {profileDetail.payments.length}
                </div>
              </div>
              <div className="rounded-xl bg-sky-500/12 p-3">
                <div className="text-xs text-sky-400">الامتحانات</div>
                <div className="text-xl font-extrabold text-sky-200">
                  {profileDetail.examResults.length}
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold text-white">آخر الحضور</h3>
              {profileDetail.attendance.length === 0 ? (
                <p className="text-xs text-slate-400">مفيش حضور مسجل لسه.</p>
              ) : (
                <div className="space-y-1.5">
                  {profileDetail.attendance.slice(0, 6).map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-lg bg-[#0a1122] px-3 py-2 text-xs"
                    >
                      <span>{a.lesson.title}</span>
                      <Badge variant="success">
                        {ATTENDANCE_STATUS_LABELS[a.status] || a.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold text-white">آخر المدفوعات</h3>
              {profileDetail.payments.length === 0 ? (
                <p className="text-xs text-slate-400">مفيش مدفوعات مسجلة.</p>
              ) : (
                <div className="space-y-1.5">
                  {profileDetail.payments.slice(0, 6).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg bg-[#0a1122] px-3 py-2 text-xs"
                    >
                      <span>
                        شهر {p.billingMonth} — مدفوع {formatEgp(p.amountPaid)} (متبقي{" "}
                        {formatEgp(p.remainingAmount)})
                      </span>
                      <Badge variant={p.status === "PAID" ? "success" : "warning"}>
                        {PAYMENT_STATUS_LABELS[p.status] || p.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold text-white">نتائج الامتحانات</h3>
              {profileDetail.examResults.length === 0 ? (
                <p className="text-xs text-slate-400">مفيش امتحانات مسجلة.</p>
              ) : (
                <div className="space-y-1.5">
                  {profileDetail.examResults.slice(0, 6).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-lg bg-[#0a1122] px-3 py-2 text-xs"
                    >
                      <span>{r.exam.title}</span>
                      <span className="font-bold">
                        {r.score} / {r.exam.maxScore} ({r.percentage}%)
                        {r.rank ? ` — المركز #${r.rank}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Printable Barcode Cards Sheet */}
      {printCardsOpen ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#080c16] p-6">
          <div className="no-print mb-6 flex items-center justify-between border-b pb-4">
            <div>
              <h2 className="text-xl font-extrabold">طباعة كروت الباركود Code 128</h2>
              <p className="text-sm text-slate-400">
                عدد الكروت الجاهزة للطباعة: {students.length}
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                اطبع الآن
              </Button>
              <Button variant="outline" onClick={() => setPrintCardsOpen(false)}>
                إغلاق
              </Button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {students.map((st) => (
              <div
                key={st.id}
                className="print-break-avoid print-surface flex flex-col items-center rounded-2xl border-2 border-slate-300 bg-white text-slate-900 p-4 text-center"
              >
                <div className="text-xs font-bold text-blue-700">RWN Teacher OS</div>
                <div className="mt-1 text-base font-extrabold text-slate-900">
                  {st.fullName}
                </div>
                <div className="text-xs text-slate-600">
                  {st.gradeLevel} • {st.group?.name || "عام"}
                </div>
                <div className="mt-2">
                  <BarcodeSvg value={st.barcode} height={44} width={1.4} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
