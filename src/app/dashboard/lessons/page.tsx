"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, Plus, QrCode, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatArDate, formatArNumber } from "@/lib/utils";

interface LessonRow {
  id: string;
  title: string;
  lessonDate: string;
  startTime: string;
  endTime: string | null;
  status: "SCHEDULED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  notes: string | null;
  group: {
    id: string;
    name: string;
    gradeLevel: string;
    _count: { students: number };
  };
  _count: { attendance: number };
}

const LESSON_STATUS_AR: Record<string, string> = {
  SCHEDULED: "مجدولة",
  ACTIVE: "شغالة دلوقتي",
  COMPLETED: "انتهت",
  CANCELLED: "ملغية",
};

export default function LessonsPage() {
  const [lessons, setLessons] = React.useState<LessonRow[]>([]);
  const [groups, setGroups] = React.useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [form, setForm] = React.useState({
    groupId: "",
    title: "",
    lessonDate: new Date().toISOString().slice(0, 10),
    startTime: "16:00",
    endTime: "18:00",
    status: "ACTIVE",
    notes: "",
  });

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, gRes] = await Promise.all([
        fetch("/api/teacher/lessons"),
        fetch("/api/teacher/groups"),
      ]);
      const lJson = await lRes.json();
      const gJson = await gRes.json();
      setLessons(lJson.lessons || []);
      setGroups(gJson.groups || []);
      if (gJson.groups?.[0] && !form.groupId) {
        setForm((p) => ({ ...p, groupId: gJson.groups[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }, [form.groupId]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/teacher/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setOpen(false);
        setForm((p) => ({ ...p, title: "", notes: "" }));
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    await fetch(`/api/teacher/lessons/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">الحصص</h1>
          <p className="text-sm text-slate-400">
            إنشاء حصص للمجموعات، تسجيل ملاحظات الشرح، والانتقال السريع لتسجيل الحضور.
          </p>
        </div>
        <Button onClick={() => setOpen(true)} disabled={groups.length === 0}>
          <Plus className="h-4 w-4" />
          حصة جديدة
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#16223d]" />
          ))}
        </div>
      ) : lessons.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <CalendarDays className="mx-auto h-10 w-10 text-slate-400" />
            <div className="font-bold text-slate-100">مفيش حصص مسجلة لسه</div>
            <p className="text-sm text-slate-400">
              {groups.length === 0
                ? "اعمل مجموعة الأول من صفحة المجموعات عشان تقدر تضيف حصص."
                : "ابدأ بإنشاء حصة النهارده عشان تسجل حضور الطلاب بالباركود."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {lessons.map((lesson, idx) => (
            <Card key={lesson.id} className={`rwn-fade-up rwn-delay-${Math.min(idx + 1, 6)}`}>
              <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold text-white">
                      {lesson.title}
                    </h3>
                    <Badge
                      variant={
                        lesson.status === "ACTIVE"
                          ? "success"
                          : lesson.status === "COMPLETED"
                            ? "info"
                            : lesson.status === "CANCELLED"
                              ? "danger"
                              : "warning"
                      }
                    >
                      {LESSON_STATUS_AR[lesson.status]}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-300">
                    {lesson.group.name} • {formatArDate(lesson.lessonDate)} • من{" "}
                    {lesson.startTime}
                    {lesson.endTime ? ` إلى ${lesson.endTime}` : ""}
                  </div>
                  <div className="text-xs font-semibold text-blue-400">
                    سجل الحضور: {formatArNumber(lesson._count.attendance)} من{" "}
                    {formatArNumber(lesson.group._count.students)} طالب
                  </div>
                  {lesson.notes ? (
                    <p className="text-xs text-slate-400 pt-1">
                      ملاحظات: {lesson.notes}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/dashboard/attendance?lessonId=${lesson.id}`}>
                    <Button size="sm">
                      <QrCode className="h-4 w-4" />
                      تسجيل الحضور
                    </Button>
                  </Link>
                  {lesson.status !== "COMPLETED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateStatus(lesson.id, "COMPLETED")}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      إنهاء الحصة
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="إنشاء حصة جديدة">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>المجموعة *</Label>
            <Select
              required
              value={form.groupId}
              onChange={(e) => setForm((p) => ({ ...p, groupId: e.target.value }))}
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>عنوان الحصة *</Label>
            <Input
              required
              placeholder="مثال: مراجعة الفصل الأول - الكهربية"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>التاريخ *</Label>
              <Input
                type="date"
                required
                value={form.lessonDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, lessonDate: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>وقت البداية *</Label>
              <Input
                type="time"
                required
                value={form.startTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, startTime: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>وقت النهاية</Label>
              <Input
                type="time"
                value={form.endTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, endTime: e.target.value }))
                }
              />
            </div>
          </div>
          <div>
            <Label>ملاحظات الحصة</Label>
            <Textarea
              placeholder="الواجب المطلوب، الجزء المشروح، ملاحظات عامة..."
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "جاري الحفظ..." : "حفظ الحصة"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
