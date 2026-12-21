"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Send,
  Sparkles,
} from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ExamQuestion {
  id: string;
  orderIndex: number;
  questionText: string;
  options: string[];
  points: number;
}

interface PublicExam {
  id: string;
  title: string;
  groupName: string;
  maxScore: number;
  durationMinutes: number;
  teacherName: string;
  centerName: string;
  subject: string;
  questions: ExamQuestion[];
}

interface GradeResult {
  studentName: string;
  score: number;
  maxScore: number;
  percentage: number;
  rank: number;
  totalStudents: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
}

export default function PublicOnlineExamPage() {
  const params = useParams<{ code: string }>();
  const code = params?.code || "";

  const [exam, setExam] = React.useState<PublicExam | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [studentCode, setStudentCode] = React.useState("");
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<GradeResult | null>(null);

  React.useEffect(() => {
    if (!code) return;
    fetch(`/api/public/exams/${encodeURIComponent(code)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data.ok) {
          setError(data.error || "الامتحان غير متاح");
        } else {
          setExam(data.exam);
        }
      })
      .catch(() => setError("تعذر تحميل الامتحان"))
      .finally(() => setLoading(false));
  }, [code]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/exams/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode, answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر تسليم الامتحان");
        return;
      }
      setResult(data.result);
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-50 py-8 px-4">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <RwnLogo size="sm" subtitle="الامتحانات الإلكترونية" />
          <Link href="/portal" className="text-xs font-bold text-blue-400 hover:underline">
            بوابة ولي الأمر والطالب
          </Link>
        </div>

        {loading ? (
          <Card>
            <CardContent className="p-10 text-center text-sm text-slate-400">
              جاري تحميل الامتحان...
            </CardContent>
          </Card>
        ) : !exam ? (
          <Card>
            <CardContent className="p-10 text-center space-y-3">
              <div className="text-base font-extrabold text-rose-300">
                {error || "الامتحان غير موجود"}
              </div>
              <Link href="/">
                <Button variant="outline" size="sm">العودة للرئيسية</Button>
              </Link>
            </CardContent>
          </Card>
        ) : result ? (
          <Card className="border-emerald-500/35 bg-gradient-to-b from-[#0f1d36] to-[#0b1222]">
            <CardContent className="p-7 text-center space-y-5">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
                <Award className="h-8 w-8" />
              </div>
              <div>
                <Badge variant={result.passed ? "success" : "warning"}>
                  {result.passed ? "ناجح — تم رصد الدرجة تلقائياً ✓" : "تم التصحيح والرصد تلقائياً"}
                </Badge>
                <h1 className="text-2xl font-extrabold text-white mt-2">
                  أهلاً يا {result.studentName}
                </h1>
                <p className="text-xs text-slate-400 mt-1">{exam.title}</p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-[#243554] bg-[#091020] p-4">
                  <div className="text-xs text-slate-400">الدرجة</div>
                  <div className="text-2xl font-extrabold text-white mt-1">
                    {result.score} / {result.maxScore}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#243554] bg-[#091020] p-4">
                  <div className="text-xs text-slate-400">النسبة</div>
                  <div className="text-2xl font-extrabold text-emerald-400 mt-1">
                    {result.percentage}%
                  </div>
                </div>
                <div className="rounded-2xl border border-[#243554] bg-[#091020] p-4">
                  <div className="text-xs text-slate-400">الترتيب</div>
                  <div className="text-2xl font-extrabold text-sky-400 mt-1">
                    #{result.rank}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                إجاباتك الصحيحة: {result.correctCount} من {result.totalQuestions} — تم حفظ درجتك وإرسالها تلقائياً في سجل المدرس.
              </p>

              <Link href="/portal">
                <Button variant="outline">متابعة كل درجاتك من بوابة الطالب</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <Card className="border-blue-500/30">
              <CardContent className="p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="default">
                    <Sparkles className="h-3.5 w-3.5" />
                    تصحيح تلقائي فوري
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                    <Clock className="h-4 w-4" />
                    المدة: {exam.durationMinutes} دقيقة
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-blue-400" />
                  {exam.title}
                </h1>
                <div className="text-xs text-slate-400">
                  {exam.centerName} • {exam.teacherName} • {exam.groupName} • الدرجة النهائية: {exam.maxScore}
                </div>

                <div className="pt-2">
                  <Label htmlFor="studentCode">كود الطالب (الباركود) أو رقم موبايل الطالب</Label>
                  <Input
                    id="studentCode"
                    dir="ltr"
                    required
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    placeholder="مثال: RWN-1001 أو 01012345678"
                  />
                </div>
              </CardContent>
            </Card>

            {error ? (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs font-bold text-rose-300">
                {error}
              </div>
            ) : null}

            <div className="space-y-4">
              {exam.questions.map((q, idx) => (
                <Card key={q.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm sm:text-base font-bold text-white leading-relaxed">
                        <span className="text-blue-400 ml-1.5">س{idx + 1}:</span>
                        {q.questionText}
                      </div>
                      <span className="shrink-0 rounded-lg bg-blue-600/15 border border-blue-500/30 px-2 py-0.5 text-[11px] font-bold text-blue-300">
                        {q.points} درجة
                      </span>
                    </div>

                    <div className="grid gap-2">
                      {q.options.map((opt, optIdx) => {
                        const selected = answers[q.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`text-right rounded-xl border px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
                              selected
                                ? "border-blue-500 bg-blue-600/20 text-white"
                                : "border-[#1e2d4a] bg-[#0a1224] text-slate-300 hover:border-blue-500/40"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Button type="submit" size="lg" disabled={submitting} className="w-full">
              <Send className="h-4 w-4" />
              {submitting ? "جاري التصحيح التلقائي..." : "تسليم الامتحان وعرض الدرجة فوراً"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
