"use client";

import * as React from "react";
import { Award, BookOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatArDate, formatArNumber } from "@/lib/utils";

interface ExamRow {
  id: string;
  title: string;
  examDate: string;
  maxScore: number;
  passingScore: number | null;
  groupId: string;
  group: { id: string; name: string; gradeLevel: string };
  stats: {
    gradedCount: number;
    avgPercentage: number;
    highestScore: number;
    lowestScore: number;
  };
  results: Array<{
    id: string;
    studentId: string;
    score: number;
    percentage: number;
    rank: number | null;
    student: { id: string; fullName: string; barcode: string };
  }>;
}

export default function ExamsPage() {
  const [exams, setExams] = React.useState<ExamRow[]>([]);
  const [groups, setGroups] = React.useState<Array<{ id: string; name: string }>>([]);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [gradingExam, setGradingExam] = React.useState<ExamRow | null>(null);
  const [groupStudents, setGroupStudents] = React.useState<
    Array<{ id: string; fullName: string; barcode: string }>
  >([]);
  const [scoreInputs, setScoreInputs] = React.useState<Record<string, string>>({});
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    groupId: "",
    title: "",
    examDate: new Date().toISOString().slice(0, 10),
    maxScore: "50",
    passingScore: "25",
  });

  const loadData = React.useCallback(async () => {
    const [eRes, gRes] = await Promise.all([
      fetch("/api/teacher/exams"),
      fetch("/api/teacher/groups"),
    ]);
    const eJson = await eRes.json();
    const gJson = await gRes.json();
    setExams(eJson.exams || []);
    setGroups(gJson.groups || []);
    if (gJson.groups?.[0] && !form.groupId) {
      setForm((p) => ({ ...p, groupId: gJson.groups[0].id }));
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
    const res = await fetch("/api/teacher/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        maxScore: Number(form.maxScore),
        passingScore: Number(form.passingScore),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setCreateOpen(false);
      setForm((p) => ({ ...p, title: "" }));
      loadData();
    }
  };

  const openGrading = async (exam: ExamRow) => {
    setGradingExam(exam);
    const res = await fetch(
      `/api/teacher/students?groupId=${exam.groupId}&status=ACTIVE`
    );
    const data = await res.json();
    const stList = data.students || [];
    setGroupStudents(stList);

    const existingScores: Record<string, string> = {};
    for (const r of exam.results) {
      existingScores[r.studentId] = String(r.score);
    }
    setScoreInputs(existingScores);
  };

  const saveGrades = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingExam) return;
    const grades = Object.entries(scoreInputs)
      .filter(([, val]) => val !== "" && !Number.isNaN(Number(val)))
      .map(([studentId, val]) => ({
        studentId,
        score: Number(val),
      }));

    if (grades.length === 0) return;

    const res = await fetch(`/api/teacher/exams/${gradingExam.id}/grades`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grades }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setGradingExam(null);
      loadData();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">الامتحانات</h1>
          <p className="text-sm text-slate-400">
            إنشاء امتحانات، رصد الدرجات، حساب النسب المئوية وترتيب الطلاب ومقارنة الأداء.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} disabled={groups.length === 0}>
          <Plus className="h-4 w-4" />
          امتحان جديد
        </Button>
      </div>

      {feedback ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-300">
          {feedback}
        </div>
      ) : null}

      {exams.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
            <div className="font-bold text-slate-100">مفيش امتحانات مسجلة لسه</div>
            <p className="text-sm text-slate-400">
              اعمل أول امتحان وارصد درجات طلابك عشان تشوف الترتيب والنسب.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {exams.map((ex, idx) => (
            <Card key={ex.id} className={`rwn-fade-up rwn-delay-${Math.min(idx + 1, 6)}`}>
              <CardHeader className="flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
                <div>
                  <CardTitle>{ex.title}</CardTitle>
                  <div className="text-xs text-slate-400 mt-1">
                    {ex.group.name} • {formatArDate(ex.examDate)} • الدرجة النهائية:{" "}
                    {ex.maxScore}
                  </div>
                </div>
                <Button size="sm" className="w-full sm:w-auto" onClick={() => openGrading(ex)}>
                  رصد / تعديل الدرجات
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
                  <div className="rounded-xl bg-[#0a1122] p-3">
                    <div className="text-slate-400">عدد الممتحنين</div>
                    <div className="text-lg font-extrabold text-white">
                      {formatArNumber(ex.stats.gradedCount)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-blue-500/15 p-3">
                    <div className="text-blue-400">متوسط الأداء</div>
                    <div className="text-lg font-extrabold text-blue-200">
                      {ex.stats.avgPercentage}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-500/12 p-3">
                    <div className="text-emerald-400">أعلى درجة</div>
                    <div className="text-lg font-extrabold text-emerald-200">
                      {ex.stats.highestScore} / {ex.maxScore}
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-500/12 p-3">
                    <div className="text-amber-400">أقل درجة</div>
                    <div className="text-lg font-extrabold text-amber-200">
                      {ex.stats.lowestScore} / {ex.maxScore}
                    </div>
                  </div>
                </div>

                {ex.results.length > 0 ? (
                  <div className="rounded-xl border border-[#1e2d4a] overflow-x-auto">
                    <table className="w-full text-xs text-right">
                      <thead className="bg-[#0a1122] text-slate-300 font-bold">
                        <tr>
                          <th className="px-3 py-2">الترتيب</th>
                          <th className="px-3 py-2">الطالب</th>
                          <th className="px-3 py-2">الدرجة</th>
                          <th className="px-3 py-2">النسبة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1e2d4a]">
                        {ex.results.slice(0, 10).map((r) => (
                          <tr key={r.id}>
                            <td className="px-3 py-2 font-bold">
                              <span className="inline-flex items-center gap-1">
                                {r.rank && r.rank <= 3 ? (
                                  <Award className="h-3.5 w-3.5 text-amber-500" />
                                ) : null}
                                #{r.rank ?? "—"}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-semibold text-white">
                              {r.student.fullName}
                            </td>
                            <td className="px-3 py-2">
                              {r.score} / {ex.maxScore}
                            </td>
                            <td className="px-3 py-2">
                              <Badge
                                variant={
                                  r.percentage >= 85
                                    ? "success"
                                    : r.percentage >= 50
                                      ? "info"
                                      : "danger"
                                }
                              >
                                {r.percentage}%
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Exam Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="إنشاء امتحان جديد">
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
            <Label>عنوان الامتحان *</Label>
            <Input
              required
              placeholder="مثال: امتحان الشهر الأول - شامل"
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
                value={form.examDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, examDate: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>الدرجة النهائية *</Label>
              <Input
                type="number"
                min={1}
                required
                value={form.maxScore}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maxScore: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>درجة النجاح</Label>
              <Input
                type="number"
                min={0}
                value={form.passingScore}
                onChange={(e) =>
                  setForm((p) => ({ ...p, passingScore: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              إلغاء
            </Button>
            <Button type="submit">حفظ الامتحان</Button>
          </div>
        </form>
      </Modal>

      {/* Batch Grades Entry Modal */}
      <Modal
        open={!!gradingExam}
        onClose={() => setGradingExam(null)}
        title={gradingExam ? `رصد درجات: ${gradingExam.title}` : ""}
        description={
          gradingExam
            ? `الدرجة النهائية: ${gradingExam.maxScore} — هيتم حساب النسبة والترتيب تلقائياً.`
            : ""
        }
        maxWidthClass="max-w-xl"
      >
        {gradingExam ? (
          <form onSubmit={saveGrades} className="space-y-4">
            {groupStudents.length === 0 ? (
              <p className="text-sm text-slate-400">مفيش طلاب نشطين في المجموعة دي.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {groupStudents.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#0a1122] px-3.5 py-2"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">
                        {st.fullName}
                      </div>
                      <div className="text-xs text-slate-400" dir="ltr">
                        {st.barcode}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        step="0.5"
                        min={0}
                        max={gradingExam.maxScore}
                        className="w-24 text-center"
                        placeholder="الدرجة"
                        value={scoreInputs[st.id] ?? ""}
                        onChange={(e) =>
                          setScoreInputs((p) => ({ ...p, [st.id]: e.target.value }))
                        }
                      />
                      <span className="text-xs text-slate-400">
                        / {gradingExam.maxScore}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setGradingExam(null)}
              >
                إلغاء
              </Button>
              <Button type="submit" disabled={groupStudents.length === 0}>
                حفظ الدرجات وترتيب الطلاب
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
