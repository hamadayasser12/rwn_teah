"use client";

import * as React from "react";
import { Edit3, Layers, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatArNumber, formatEgp } from "@/lib/utils";

interface GroupRow {
  id: string;
  name: string;
  gradeLevel: string;
  subject: string | null;
  scheduleText: string;
  monthlyFee: number;
  maxStudents: number | null;
  isActive: boolean;
  notes: string | null;
  studentsCount: number;
  lessonsCount: number;
  totalPaid: number;
  totalRemaining: number;
  attendanceRate: number;
}

export default function GroupsPage() {
  const [groups, setGroups] = React.useState<GroupRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [editing, setEditing] = React.useState<GroupRow | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({
    name: "",
    gradeLevel: "",
    scheduleText: "",
    monthlyFee: "300",
    maxStudents: "",
    notes: "",
  });

  const loadGroups = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/groups");
      const data = await res.json();
      setGroups(data.groups || []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadGroups();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadGroups]);

  const openNew = () => {
    setEditing(null);
    setForm({
      name: "",
      gradeLevel: "",
      scheduleText: "",
      monthlyFee: "300",
      maxStudents: "",
      notes: "",
    });
    setOpen(true);
  };

  const openEdit = (g: GroupRow) => {
    setEditing(g);
    setForm({
      name: g.name,
      gradeLevel: g.gradeLevel,
      scheduleText: g.scheduleText,
      monthlyFee: String(g.monthlyFee),
      maxStudents: g.maxStudents ? String(g.maxStudents) : "",
      notes: g.notes || "",
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const url = editing
        ? `/api/teacher/groups/${editing.id}`
        : "/api/teacher/groups";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          gradeLevel: form.gradeLevel,
          scheduleText: form.scheduleText,
          monthlyFee: Number(form.monthlyFee || 0),
          maxStudents: form.maxStudents ? Number(form.maxStudents) : null,
          notes: form.notes || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(data.message || "تم حفظ المجموعة");
        setOpen(false);
        loadGroups();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("متأكد إنك عايز تحذف المجموعة دي؟")) return;
    await fetch(`/api/teacher/groups/${id}`, { method: "DELETE" });
    loadGroups();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">المجموعات</h1>
          <p className="text-sm text-slate-400">
            إدارة المجموعات، المواعيد، أسعار الاشتراكات، ونسب الحضور والتحصيل.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          مجموعة جديدة
        </Button>
      </div>

      {feedback ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-300">
          {feedback}
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl bg-[#16223d]" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <Layers className="mx-auto h-10 w-10 text-slate-400" />
            <div className="font-bold text-slate-100">لسه معملتش أي مجموعة</div>
            <p className="text-sm text-slate-400">
              اعمل أول مجموعة وحدد مواعيدها وسعر الاشتراك الشهري.
            </p>
            <Button onClick={openNew}>إنشاء أول مجموعة</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((g, idx) => (
            <Card
              key={g.id}
              className={`rwn-fade-up rwn-delay-${Math.min(idx + 1, 6)} flex flex-col justify-between hover:border-blue-500/40 transition-colors`}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle>{g.name}</CardTitle>
                    <div className="text-xs text-slate-400 mt-0.5">{g.gradeLevel}</div>
                  </div>
                  <Badge variant={g.isActive ? "success" : "secondary"}>
                    {g.isActive ? "نشطة" : "متوقفة"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-xl bg-[#0a1122] p-3 text-xs space-y-1">
                  <div>
                    <span className="text-slate-400">المواعيد:</span>{" "}
                    <strong className="text-slate-100">{g.scheduleText}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">الاشتراك الشهري:</span>{" "}
                    <strong className="text-blue-400">{formatEgp(g.monthlyFee)}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-blue-500/15 p-2">
                    <div className="text-slate-400">الطلاب</div>
                    <div className="font-extrabold text-blue-200">
                      {formatArNumber(g.studentsCount)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-emerald-500/12 p-2">
                    <div className="text-slate-400">الحضور</div>
                    <div className="font-extrabold text-emerald-200">
                      {formatArNumber(g.attendanceRate)}%
                    </div>
                  </div>
                  <div className="rounded-lg bg-amber-500/12 p-2">
                    <div className="text-slate-400">متأخرات</div>
                    <div className="font-extrabold text-amber-200">
                      {formatEgp(g.totalRemaining)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#1e2d4a] pt-3">
                  <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                    <Users className="h-3.5 w-3.5" />
                    تحصيل: {formatEgp(g.totalPaid)}
                  </span>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(g)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-400 hover:bg-rose-500/12"
                      onClick={() => handleDelete(g.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "تعديل المجموعة" : "إنشاء مجموعة جديدة"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label>اسم المجموعة *</Label>
            <Input
              required
              placeholder="مثال: مجموعة ٣ ثانوي - سبت وتلات"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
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
            <Label>المواعيد *</Label>
            <Input
              required
              placeholder="مثال: السبت والثلاثاء الساعة ٤ عصراً"
              value={form.scheduleText}
              onChange={(e) =>
                setForm((p) => ({ ...p, scheduleText: e.target.value }))
              }
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>سعر الاشتراك الشهري (ج.م) *</Label>
              <Input
                type="number"
                min={0}
                required
                value={form.monthlyFee}
                onChange={(e) =>
                  setForm((p) => ({ ...p, monthlyFee: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>الحد الأقصى للطلاب (اختياري)</Label>
              <Input
                type="number"
                min={1}
                value={form.maxStudents}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maxStudents: e.target.value }))
                }
              />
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
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "جاري الحفظ..." : "حفظ المجموعة"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
