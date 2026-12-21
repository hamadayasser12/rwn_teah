"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface GroupItem {
  id: string;
  name: string;
}

interface ExamItem {
  id: string;
  title: string;
  examDate: string;
  maxScore: number;
  isOnline?: boolean;
  publicCode?: string | null;
  durationMinutes?: number | null;
  group?: { id: string; name: string };
  _count?: { results: number };
}

interface QuestionDraft {
  questionText: string;
  options: string[];
  correctIndex: number;
  points: number;
}

export default function OnlineExamsPage() {
  const [exams, setExams] = React.useState<ExamItem[]>([]);
  const [groups, setGroups] = React.useState<GroupItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  const [showBuilder, setShowBuilder] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [groupId, setGroupId] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState(30);
  const [questions, setQuestions] = React.useState<QuestionDraft[]>([
    {
      questionText: "",
      options: ["", "", "", ""],
      correctIndex: 0,
      points: 2,
    },
  ]);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, gRes] = await Promise.all([
        fetch("/api/teacher/exams"),
        fetch("/api/teacher/groups"),
      ]);
      const eData = await eRes.json();
      const gData = await gRes.json();
      setExams(eData.exams || []);
      const gList = gData.groups || [];
      setGroups(gList);
      if (gList.length > 0 && !groupId) setGroupId(gList[0].id);
    } catch {
      setError("تعذر تحميل البيانات");
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const addQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      { questionText: "", options: ["", "", "", ""], correctIndex: 0, points: 2 },
    ]);
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateOnlineExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!groupId) {
      setError("اختر المجموعة أولاً");
      return;
    }
    setSaving(true);
    try {
      const totalPoints = questions.reduce((s, q) => s + Number(q.points || 1), 0);
      // 1. Create base exam
      const examRes = await fetch("/api/teacher/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          groupId,
          examDate: new Date().toISOString().slice(0, 10),
          maxScore: totalPoints,
          passingScore: Math.round(totalPoints * 0.5),
          notes: "امتحان إلكتروني بالتصحيح التلقائي",
        }),
      });
      const examData = await examRes.json();
      if (!examRes.ok) {
        setError(examData.error || "تعذر إنشاء الامتحان");
        return;
      }

      const createdId = examData.exam?.id || examData.id;
      // 2. Attach questions & publish online link
      const qRes = await fetch(`/api/teacher/exams/${createdId}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durationMinutes,
          isPublished: true,
          questions,
        }),
      });
      const qData = await qRes.json();
      if (!qRes.ok) {
        setError(qData.error || "تعذر حفظ أسئلة الامتحان (تأكد إنك على الباقة المميزة PREMIUM)");
        return;
      }

      setSuccess("تم إنشاء ونشر الامتحان الإلكتروني! انسخ الرابط وابعته للطلاب — التصحيح ورصد الدرجات هيتم تلقائياً.");
      setTitle("");
      setQuestions([{ questionText: "", options: ["", "", "", ""], correctIndex: 0, points: 2 }]);
      setShowBuilder(false);
      await load();
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async (code: string) => {
    const url = `${window.location.origin}/exam/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore
    }
  };

  const onlineExams = exams.filter((ex) => ex.isOnline && ex.publicCode);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-blue-400" />
            الامتحانات الإلكترونية والتصحيح التلقائي
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            أنشئ امتحان اختيارات، ابعت الرابط للطلاب، والنظام بيصحح تلقائياً ويرصد الدرجات والترتيب ويبعت النتيجة لولي الأمر على واتساب.
          </p>
        </div>
        <Button onClick={() => setShowBuilder((s) => !s)}>
          <Plus className="h-4 w-4" />
          {showBuilder ? "إغلاق المنشئ" : "إنشاء امتحان إلكتروني جديد"}
        </Button>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-sm font-bold text-rose-300">
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-sm font-bold text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {success}
        </div>
      ) : null}

      {showBuilder ? (
        <Card className="border-blue-500/35">
          <CardHeader>
            <CardTitle className="text-base">منشئ الامتحان الإلكتروني (تصحيح تلقائي)</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateOnlineExam} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label>عنوان الامتحان</Label>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: اختبار الوحدة الأولى"
                  />
                </div>
                <div>
                  <Label>المجموعة</Label>
                  <select
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#243554] bg-[#0a1224] px-3 text-sm text-white"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>مدة الامتحان (بالدقائق)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={180}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-4">
                {questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="rounded-2xl border border-[#243554] bg-[#0a1224] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-blue-300">
                        السؤال رقم {qIdx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={q.points}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx ? { ...item, points: Number(e.target.value) } : item
                              )
                            )
                          }
                          className="h-8 w-20 text-xs"
                        />
                        <span className="text-xs text-slate-400">درجة</span>
                        {questions.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => removeQuestion(qIdx)}
                            className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <Input
                      required
                      placeholder="اكتب نص السؤال هنا..."
                      value={q.questionText}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, i) =>
                            i === qIdx ? { ...item, questionText: e.target.value } : item
                          )
                        )
                      }
                    />

                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${qIdx}`}
                            checked={q.correctIndex === optIdx}
                            onChange={() =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx ? { ...item, correctIndex: optIdx } : item
                                )
                              )
                            }
                            className="accent-emerald-500"
                            title="تحديد كإجابة صحيحة"
                          />
                          <Input
                            required={optIdx < 2}
                            placeholder={`الاختيار ${optIdx + 1}${q.correctIndex === optIdx ? " (الإجابة الصحيحة)" : ""}`}
                            value={opt}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx
                                    ? {
                                        ...item,
                                        options: item.options.map((o, oi) =>
                                          oi === optIdx ? e.target.value : o
                                        ),
                                      }
                                    : item
                                )
                              )
                            }
                            className="h-9 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" variant="outline" onClick={addQuestion}>
                  <Plus className="h-4 w-4" />
                  إضافة سؤال آخر
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "جاري النشر..." : "نشر الامتحان وتوليد الرابط"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <div className="text-center py-12 text-sm text-slate-400">جاري التحميل...</div>
      ) : onlineExams.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <Sparkles className="h-10 w-10 text-blue-400 mx-auto" />
            <div className="text-sm font-bold text-white">مفيش امتحانات إلكترونية منشورة لسه</div>
            <p className="text-xs text-slate-400">
              اضغط على «إنشاء امتحان إلكتروني جديد» لتجهيز امتحان بالتصحيح التلقائي ورصد الدرجات أوتوماتيك.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {onlineExams.map((ex) => (
            <Card key={ex.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-extrabold text-white">{ex.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {ex.group?.name || "مجموعة"} • الدرجة النهائية: {ex.maxScore} • المدة:{" "}
                      {ex.durationMinutes || 30} د
                    </div>
                  </div>
                  <Badge variant="success">تصحيح تلقائي</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e2d4a]">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => ex.publicCode && copyLink(ex.publicCode)}
                  >
                    {copiedCode === ex.publicCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        تم نسخ الرابط
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        نسخ رابط الامتحان
                      </>
                    )}
                  </Button>
                  {ex.publicCode ? (
                    <a
                      href={`/exam/${ex.publicCode}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button size="sm" variant="ghost">
                        <ExternalLink className="h-3.5 w-3.5" />
                        معاينة
                      </Button>
                    </a>
                  ) : null}
                  <span className="mr-auto text-xs font-bold text-sky-300">
                    تم التسليم: {ex._count?.results ?? 0} طالب
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
