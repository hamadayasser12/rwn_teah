"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileUp,
  Lock,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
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

type Difficulty = "EASY" | "MEDIUM" | "HARD";

interface QuestionDraft {
  questionText: string;
  options: string[];
  correctIndex: number;
  difficulty: Difficulty;
  points: number;
  explanation?: string;
  sourceQuote?: string;
}

const DIFF_META: Record<Difficulty, { label: string; cls: string }> = {
  EASY: { label: "سهل", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" },
  MEDIUM: { label: "متوسط", cls: "bg-amber-500/15 text-amber-300 border-amber-500/35" },
  HARD: { label: "صعب", cls: "bg-rose-500/15 text-rose-300 border-rose-500/35" },
};

export default function OnlineExamsPage() {
  const [exams, setExams] = React.useState<ExamItem[]>([]);
  const [groups, setGroups] = React.useState<GroupItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);
  const [publishedShare, setPublishedShare] = React.useState<{
    title: string;
    code: string;
    url: string;
  } | null>(null);

  const [showBuilder, setShowBuilder] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [groupId, setGroupId] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState(30);
  const [questions, setQuestions] = React.useState<QuestionDraft[]>([
    {
      questionText: "",
      options: ["", "", "", ""],
      correctIndex: 0,
      difficulty: "MEDIUM",
      points: 2,
      explanation: "",
    },
  ]);
  const [saving, setSaving] = React.useState(false);

  // AI Notes Exam Generator state
  const [notesFile, setNotesFile] = React.useState<File | null>(null);
  const [notesText, setNotesText] = React.useState("");
  const [aiQuestionCount, setAiQuestionCount] = React.useState(10);
  const [aiTotalPoints, setAiTotalPoints] = React.useState(20);
  const [difficultyMode, setDifficultyMode] = React.useState<
    "GRADED" | "CUSTOM" | "EASY" | "MEDIUM" | "HARD"
  >("GRADED");
  const [easyCount, setEasyCount] = React.useState(3);
  const [mediumCount, setMediumCount] = React.useState(4);
  const [hardCount, setHardCount] = React.useState(3);
  const [teacherInstructions, setTeacherInstructions] = React.useState("");
  const [generating, setGenerating] = React.useState(false);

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
      {
        questionText: "",
        options: ["", "", "", ""],
        correctIndex: 0,
        difficulty: "MEDIUM",
        points: 2,
        explanation: "",
      },
    ]);
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGenerateFromNotes = async () => {
    setError(null);
    setSuccess(null);
    if (!notesFile && notesText.trim().length < 40) {
      setError("ارفع ملف المذكرة (PDF أو Word أو صورة) أو الصق نص الدرس الأول");
      return;
    }

    setGenerating(true);
    try {
      const fd = new FormData();
      if (notesFile) fd.append("file", notesFile);
      if (notesText.trim()) fd.append("notesText", notesText.trim());
      fd.append(
        "questionCount",
        String(
          difficultyMode === "CUSTOM"
            ? easyCount + mediumCount + hardCount
            : aiQuestionCount
        )
      );
      fd.append("totalPoints", String(aiTotalPoints));
      fd.append("difficultyMode", difficultyMode);
      fd.append("easyCount", String(easyCount));
      fd.append("mediumCount", String(mediumCount));
      fd.append("hardCount", String(hardCount));
      if (teacherInstructions.trim()) {
        fd.append("teacherInstructions", teacherInstructions.trim());
      }

      const res = await fetch("/api/teacher/exams/generate-from-notes", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر توليد الأسئلة من المذكرة");
        return;
      }

      if (data.suggestedTitle && !title.trim()) {
        setTitle(data.suggestedTitle);
      }
      setQuestions(
        (data.questions || []).map((q: QuestionDraft) => ({
          questionText: q.questionText,
          options: q.options,
          correctIndex: q.correctIndex,
          difficulty: q.difficulty || "MEDIUM",
          points: q.points,
          explanation: q.explanation || "",
          sourceQuote: q.sourceQuote || "",
        }))
      );
      setSuccess(
        `تم توليد وتدقيق ${data.questions.length} سؤال صارم من المذكرة (${data.breakdown?.easy ?? 0} سهل • ${data.breakdown?.medium ?? 0} متوسط • ${data.breakdown?.hard ?? 0} صعب) بإجمالي ${data.totalPoints} درجة. راجعهم أو عدّل أي سؤال ثم اضغط نشر!`
      );
    } catch {
      setError("تعذر الاتصال بالسيرفر أثناء توليد الامتحان");
    } finally {
      setGenerating(false);
    }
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
      const totalPoints =
        Math.round(
          questions.reduce((s, q) => s + Number(q.points || 1), 0) * 100
        ) / 100;
      const examRes = await fetch("/api/teacher/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          groupId,
          examDate: new Date().toISOString().slice(0, 10),
          maxScore: totalPoints,
          passingScore: Math.round(totalPoints * 0.5 * 100) / 100,
          notes: "امتحان إلكتروني محمي بنظام Lock Screen وتصحيح تلقائي",
        }),
      });
      const examData = await examRes.json();
      if (!examRes.ok) {
        setError(examData.error || "تعذر إنشاء الامتحان");
        return;
      }

      const createdId = examData.exam?.id || examData.id;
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
        setError(
          qData.error || "تعذر حفظ أسئلة الامتحان (تأكد إنك على الباقة المميزة PREMIUM)"
        );
        return;
      }

      const createdCode = qData.exam?.publicCode || "";
      const fullUrl =
        typeof window !== "undefined" && createdCode
          ? `${window.location.origin}/exam/${createdCode}`
          : qData.publicUrl || "";

      if (createdCode) {
        setPublishedShare({
          title,
          code: createdCode,
          url: fullUrl,
        });
      }

      setSuccess(
        "تم إنشاء ونشر الامتحان بوضع Lock Screen بنجاح! انسخ اللينك أو ابعته للطلاب على واتساب مباشرة."
      );
      setTitle("");
      setNotesFile(null);
      setNotesText("");
      setQuestions([
        {
          questionText: "",
          options: ["", "", "", ""],
          correctIndex: 0,
          difficulty: "MEDIUM",
          points: 2,
          explanation: "",
        },
      ]);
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
  const currentTotalPoints =
    Math.round(questions.reduce((s, q) => s + Number(q.points || 0), 0) * 100) / 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-blue-400" />
            الامتحانات الإلكترونية (Lock Screen + توليد من المذكرة)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            ارفع المذكرة أو الدرس (PDF / Word / صورة) والنظام يولّد امتحان صارم ومتدرج الصعوبة ويقسّم الدرجات تلقائياً، والطلاب يمتحنوا في وضع القفل (Lock Screen) بالاسم والكود.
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

      {publishedShare ? (
        <Card className="border-emerald-500/50 bg-gradient-to-l from-emerald-500/15 via-[#0d1c2e] to-[#0a1224]">
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                <Lock className="h-4 w-4 text-emerald-400 shrink-0" />
                لينك الامتحان جاهز للإرسال للطلاب: {publishedShare.title}
              </div>
              <Badge variant="success">الاسم + الكود + الصف + Lock Screen</Badge>
            </div>
            <div
              dir="ltr"
              className="rounded-xl border border-[#243554] bg-[#070d1b] px-3 py-2.5 text-xs sm:text-sm font-mono text-sky-300 break-all"
            >
              {publishedShare.url}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => void copyLink(publishedShare.code)}
                className="w-full sm:w-auto"
              >
                {copiedCode === publishedShare.code ? (
                  <>
                    <Check className="h-4 w-4" />
                    تم نسخ اللينك ✓
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    نسخ لينك الامتحان
                  </>
                )}
              </Button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `امتحان إلكتروني جديد: ${publishedShare.title}\nادخل على اللينك واكتب اسمك وكودك والصف الدراسي (الشاشة بتتقفل تلقائي لحين التسليم):\n${publishedShare.url}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto"
              >
                <Button
                  size="sm"
                  className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  إرسال اللينك للطلاب على واتساب
                </Button>
              </a>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {showBuilder ? (
        <div className="space-y-5">
          {/* AI SMART GENERATOR FROM UPLOADED NOTES */}
          <Card className="border-sky-500/40 bg-gradient-to-b from-[#0f1d38] to-[#0a1224]">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-sky-200">
                <Wand2 className="h-5 w-5 text-sky-400" />
                توليد الامتحان تلقائياً من المذكرة أو الدرس (تدقيق علمي صارم وتدرج صعوبة)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>ارفع ملف المذكرة / الدرس (PDF أو Word .docx أو صورة أو نص)</Label>
                  <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sky-500/40 bg-[#081022] p-5 text-center cursor-pointer hover:border-sky-400 transition-colors">
                    <FileUp className="h-7 w-7 text-sky-400" />
                    <div className="text-xs font-bold text-white">
                      {notesFile
                        ? `تم اختيار الملف: ${notesFile.name}`
                        : "اضغط لرفع ملف المذكرة (PDF / Word / JPG / PNG / TXT)"}
                    </div>
                    <div className="text-[11px] text-slate-400">الحد الأقصى ١٢ ميجابايت</div>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt,.md,image/*"
                      onChange={(e) => setNotesFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <Label>أو الصق نص الدرس / ملاحظات المذكرة هنا</Label>
                  <textarea
                    rows={4}
                    value={notesText}
                    onChange={(e) => setNotesText(e.target.value)}
                    placeholder="الصق فقرة أو درس من المذكرة (اختياري لو رفعت ملف)..."
                    className="w-full rounded-xl border border-[#243554] bg-[#081022] p-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <Label>توزيع مستوى الأسئلة</Label>
                  <select
                    value={difficultyMode}
                    onChange={(e) =>
                      setDifficultyMode(
                        e.target.value as "GRADED" | "CUSTOM" | "EASY" | "MEDIUM" | "HARD"
                      )
                    }
                    className="h-10 w-full rounded-xl border border-[#243554] bg-[#081022] px-3 text-xs font-bold text-white"
                  >
                    <option value="GRADED">متدرج تلقائي (سهل + متوسط + صعب)</option>
                    <option value="CUSTOM">تخصيص يدوي لعدد كل مستوى</option>
                    <option value="EASY">أسئلة سهلة فقط</option>
                    <option value="MEDIUM">أسئلة متوسطة فقط</option>
                    <option value="HARD">أسئلة صعبة ومتفوقين فقط</option>
                  </select>
                </div>

                {difficultyMode !== "CUSTOM" ? (
                  <div>
                    <Label>عدد الأسئلة المطلوبة</Label>
                    <Input
                      type="number"
                      min={3}
                      max={30}
                      value={aiQuestionCount}
                      onChange={(e) => setAiQuestionCount(Number(e.target.value))}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <Label className="text-[11px] text-emerald-300">سهل</Label>
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        value={easyCount}
                        onChange={(e) => setEasyCount(Number(e.target.value))}
                        className="h-10 text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-amber-300">متوسط</Label>
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        value={mediumCount}
                        onChange={(e) => setMediumCount(Number(e.target.value))}
                        className="h-10 text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-rose-300">صعب</Label>
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        value={hardCount}
                        onChange={(e) => setHardCount(Number(e.target.value))}
                        className="h-10 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <Label>الدرجة الكلية (تتوزع تلقائياً)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={200}
                    value={aiTotalPoints}
                    onChange={(e) => setAiTotalPoints(Number(e.target.value))}
                  />
                </div>

                <div>
                  <Label>توجيهات إضافية للمدرس (اختياري)</Label>
                  <Input
                    value={teacherInstructions}
                    onChange={(e) => setTeacherInstructions(e.target.value)}
                    placeholder="مثال: ركز على المسائل والقوانين"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-[11px] text-sky-200/80 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  يتم توليد الأسئلة ثم مراجعتها آلياً بمرحلة تدقيق مستقلة للتأكد من صحة الإجابة ١٠٠٪ قبل عرضها لك.
                </div>
                <Button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerateFromNotes}
                  className="bg-sky-600 hover:bg-sky-500 text-white"
                >
                  <Wand2 className="h-4 w-4" />
                  {generating
                    ? "جاري قراءة المذكرة وتوليد وتدقيق الأسئلة..."
                    : "توليد الامتحان تلقائياً من المذكرة"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* EXAM REVIEW & PUBLISH FORM */}
          <Card className="border-blue-500/35">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  مراجعة وتعديل الأسئلة قبل النشر ({questions.length} سؤال • الإجمالي{" "}
                  {currentTotalPoints} درجة)
                </CardTitle>
                <Badge variant="default">
                  <Lock className="h-3 w-3" />
                  يُفتح تلقائياً بنظام Lock Screen
                </Badge>
              </div>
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
                  {questions.map((q, qIdx) => {
                    const dm = DIFF_META[q.difficulty] || DIFF_META.MEDIUM;
                    return (
                      <div
                        key={qIdx}
                        className="rounded-2xl border border-[#243554] bg-[#0a1224] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-blue-300">
                              السؤال رقم {qIdx + 1}
                            </span>
                            <select
                              value={q.difficulty}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx
                                      ? { ...item, difficulty: e.target.value as Difficulty }
                                      : item
                                  )
                                )
                              }
                              className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold bg-[#081022] ${dm.cls}`}
                            >
                              <option value="EASY">سهل</option>
                              <option value="MEDIUM">متوسط</option>
                              <option value="HARD">صعب</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              min={0.5}
                              step={0.5}
                              value={q.points}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx
                                      ? { ...item, points: Number(e.target.value) }
                                      : item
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
                                title="حذف السؤال"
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
                                placeholder={`الاختيار ${optIdx + 1}${q.correctIndex === optIdx ? " (الإجابة الصحيحة ✓)" : ""}`}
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
                                className={`h-9 text-xs ${
                                  q.correctIndex === optIdx ? "border-emerald-500/60" : ""
                                }`}
                              />
                            </div>
                          ))}
                        </div>

                        <Input
                          placeholder="تعليل الإجابة الصحيحة (يظهر للطالب بعد التسليم — اختياري)"
                          value={q.explanation || ""}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx ? { ...item, explanation: e.target.value } : item
                              )
                            )
                          }
                          className="h-8 text-[11px] text-sky-200"
                        />

                        {q.sourceQuote ? (
                          <div className="text-[11px] text-slate-400 bg-[#080e1c] rounded-lg px-2.5 py-1.5 border border-[#1a2742]">
                            <span className="font-bold text-emerald-400">مرجع المذكرة: </span>
                            {q.sourceQuote}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="outline" onClick={addQuestion}>
                    <Plus className="h-4 w-4" />
                    إضافة سؤال يدوياً
                  </Button>
                  <Button type="submit" disabled={saving}>
                    <Lock className="h-4 w-4" />
                    {saving
                      ? "جاري النشر..."
                      : "اعتماد ونشر الامتحان بوضع القفل وتوليد الرابط"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {loading ? (
        <div className="text-center py-12 text-sm text-slate-400">جاري التحميل...</div>
      ) : onlineExams.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <Sparkles className="h-10 w-10 text-blue-400 mx-auto" />
            <div className="text-sm font-bold text-white">مفيش امتحانات إلكترونية منشورة لسه</div>
            <p className="text-xs text-slate-400">
              اضغط «إنشاء امتحان إلكتروني جديد» وارفع مذكرتك لتوليد امتحان صارم ومقفول بشاشة Lock Screen.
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
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant="success">تصحيح تلقائي</Badge>
                    <Badge variant="default">
                      <Lock className="h-3 w-3" />
                      Lock Screen
                    </Badge>
                  </div>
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
