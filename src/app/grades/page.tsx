"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Search,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatArDate } from "@/lib/utils";

interface CenterMatch {
  tenantId: string;
  centerName: string;
  teacherName: string;
  subject: string;
  gradeLevel: string;
}

interface StudentGradesData {
  fullName: string;
  code: string;
  gradeLevel: string;
  groupName: string;
  centerName: string;
  teacherName: string;
  subject: string;
  avgPercentage: number | null;
  highestPercentage: number | null;
  bestRank: number | null;
  attendanceRate: number | null;
  examCount: number;
  motivation: {
    badge: string;
    headline: string;
    subtext: string;
    tone: "gold" | "emerald" | "blue" | "amber";
  };
  exams: Array<{
    id: string;
    examTitle: string;
    examDate: string;
    score: number;
    maxScore: number;
    percentage: number;
    rank: number | null;
    autoGraded: boolean;
    passed: boolean;
  }>;
}

const TONE_STYLES: Record<string, string> = {
  gold: "border-amber-400/45 bg-gradient-to-l from-amber-500/20 via-orange-500/10 to-[#0d1629]",
  emerald: "border-emerald-400/45 bg-gradient-to-l from-emerald-500/20 via-teal-500/10 to-[#0d1629]",
  blue: "border-blue-400/45 bg-gradient-to-l from-blue-500/20 via-sky-500/10 to-[#0d1629]",
  amber: "border-sky-400/40 bg-gradient-to-l from-sky-500/15 via-indigo-500/10 to-[#0d1629]",
};

export default function StudentGradesPage() {
  const [studentCode, setStudentCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [matches, setMatches] = React.useState<CenterMatch[]>([]);
  const [data, setData] = React.useState<StudentGradesData | null>(null);

  const performLookup = async (codeToSearch: string, tenantId?: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/student-grades/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode: codeToSearch, tenantId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "تعذر عرض الدرجات");
        setData(null);
        setMatches([]);
        return;
      }
      if (json.needsCenterSelection) {
        setMatches(json.matches || []);
        setData(null);
      } else {
        setMatches([]);
        setData(json.student);
      }
    } catch {
      setError("تعذر الاتصال بالسيرفر، تأكد من الإنترنت وحاول تاني");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(studentCode);
  };

  return (
    <div className="min-h-screen bg-[#070b15] text-slate-50 relative overflow-x-clip py-8 px-4 sm:px-6">
      {/* Uplifting Ambient Light */}
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-25" />
      <div className="pointer-events-none fixed -top-32 right-1/4 h-[380px] w-[520px] rounded-full bg-amber-500/12 blur-[120px]" />
      <div className="pointer-events-none fixed top-20 left-1/4 h-[380px] w-[520px] rounded-full bg-blue-600/20 blur-[120px]" />

      <div className="relative z-10 mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-300 hover:text-amber-300 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            الرئيسية
          </Link>
          <RwnLogo size="sm" subtitle="نتائج ودرجات الطلاب" />
        </div>

        {/* Hero Search Card */}
        <Card className="border-amber-400/35 bg-gradient-to-b from-[#132040] via-[#0d162a] to-[#0a1020] shadow-[0_24px_70px_-20px_rgba(37,99,235,0.45)] overflow-hidden">
          <div className="relative h-36 sm:h-44 w-full overflow-hidden border-b border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/rwn-student-celebrate.jpg"
              alt="تفوق ودرجات الطلاب"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d162a] via-[#0d162a]/40 to-transparent" />
          </div>
          <CardContent className="p-6 sm:p-8 -mt-8 relative z-10 space-y-5 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3.5 py-1 text-xs font-extrabold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              اعرف درجاتك وترتيبك في ثانية واحدة بالكود فقط!
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-4xl font-extrabold text-white flex items-center justify-center gap-2.5">
                <Trophy className="h-7 w-7 sm:h-8 sm:w-8 text-amber-400" />
                نتائج ودرجات الطالب
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
                اكتب كودك المتسلسل (مثل <span dir="ltr" className="text-sky-300 font-bold">201</span> أو <span dir="ltr" className="text-sky-300 font-bold">202</span>) وشوف درجاتك في كل الامتحانات، النسبة المئوية، والترتيب على مجموعتك فوراً.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mx-auto max-w-md flex flex-col sm:flex-row gap-2.5 pt-1"
            >
              <Input
                dir="ltr"
                required
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="اكتب كود الطالب (مثال: 201)"
                className="h-12 text-center text-base font-extrabold tracking-wider border-blue-500/40 bg-[#070d1c]"
              />
              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="h-12 px-7 shrink-0 bg-gradient-to-l from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 text-white shadow-lg shadow-blue-600/30"
              >
                <Search className="h-4 w-4" />
                {loading ? "جاري البحث..." : "اعرض درجاتي"}
              </Button>
            </form>

            {error ? (
              <div className="mx-auto max-w-md rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs font-bold text-rose-300">
                {error}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Disambiguation if multiple teachers share the same code */}
        {matches.length > 0 ? (
          <Card className="border-sky-500/35">
            <CardContent className="p-5 space-y-3">
              <div className="text-sm font-extrabold text-white">
                اختار السنتر أو المدرس بتاعك لعرض درجاتك:
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {matches.map((m) => (
                  <button
                    key={m.tenantId}
                    type="button"
                    onClick={() => void performLookup(studentCode, m.tenantId)}
                    className="text-right rounded-2xl border border-[#243554] bg-[#0b1326] p-4 hover:border-blue-500 transition-all cursor-pointer"
                  >
                    <div className="text-sm font-extrabold text-white">
                      {m.centerName}
                    </div>
                    <div className="text-xs text-sky-300 mt-0.5">
                      أ/ {m.teacherName} {m.subject ? `• ${m.subject}` : ""}
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Student Grades Dashboard */}
        {data ? (
          <div className="space-y-5 rwn-fade-up">
            {/* Motivational Uplifting Banner */}
            <div
              className={`rounded-3xl border p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                TONE_STYLES[data.motivation.tone] || TONE_STYLES.blue
              }`}
            >
              <div className="space-y-1.5">
                <Badge variant="default" className="bg-amber-500/20 text-amber-200 border-amber-400/40">
                  {data.motivation.badge}
                </Badge>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                  أهلاً يا {data.fullName} 👋
                </h2>
                <p className="text-sm font-bold text-sky-200">
                  {data.motivation.headline}
                </p>
                <p className="text-xs text-slate-300">{data.motivation.subtext}</p>
                <div className="text-[11px] text-slate-400 pt-1">
                  {data.centerName} • أ/ {data.teacherName} • {data.groupName} • كود{" "}
                  <span dir="ltr" className="text-amber-300 font-bold">
                    {data.code}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 shrink-0">
                <div className="rounded-2xl border border-white/10 bg-[#080e1d]/80 px-4 py-3 text-center">
                  <div className="text-[11px] text-slate-400">المتوسط العام</div>
                  <div className="text-2xl font-extrabold text-emerald-400 mt-0.5">
                    {data.avgPercentage !== null ? `${data.avgPercentage}%` : "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#080e1d]/80 px-4 py-3 text-center">
                  <div className="text-[11px] text-slate-400">أفضل ترتيب</div>
                  <div className="text-2xl font-extrabold text-amber-300 mt-0.5">
                    {data.bestRank !== null ? `#${data.bestRank}` : "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#080e1d]/80 px-4 py-3 text-center">
                  <div className="text-[11px] text-slate-400">أعلى نسبة</div>
                  <div className="text-xl font-extrabold text-sky-400 mt-0.5">
                    {data.highestPercentage !== null ? `${data.highestPercentage}%` : "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#080e1d]/80 px-4 py-3 text-center">
                  <div className="text-[11px] text-slate-400">نسبة الحضور</div>
                  <div className="text-xl font-extrabold text-blue-300 mt-0.5">
                    {data.attendanceRate !== null ? `${data.attendanceRate}%` : "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Exams Cards Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                  <Award className="h-5 w-5 text-amber-400" />
                  سجل درجات الامتحانات ({data.examCount})
                </h3>
                <Link
                  href="/portal"
                  className="text-xs font-bold text-blue-400 hover:underline flex items-center gap-1"
                >
                  <GraduationCap className="h-4 w-4" />
                  بوابة ولي الأمر الكاملة
                </Link>
              </div>

              {data.exams.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center space-y-2">
                    <BookOpen className="h-10 w-10 text-blue-400 mx-auto" />
                    <div className="text-sm font-bold text-white">
                      لسه مفيش امتحانات مرصودة لكودك حالياً
                    </div>
                    <p className="text-xs text-slate-400">
                      بمجرد ما تمتحن أو المستر يرصد الدرجات هتظهرلك هنا تلقائياً!
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {data.exams.map((ex) => (
                    <Card
                      key={ex.id}
                      className={`transition-all hover:-translate-y-0.5 ${
                        ex.percentage >= 85
                          ? "border-emerald-500/35"
                          : ex.passed
                            ? "border-blue-500/30"
                            : "border-amber-500/35"
                      }`}
                    >
                      <CardContent className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm sm:text-base font-extrabold text-white">
                              {ex.examTitle}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {formatArDate(ex.examDate)}
                              {ex.autoGraded ? " • تصحيح تلقائي ⚡" : ""}
                            </div>
                          </div>
                          {ex.rank ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-extrabold text-amber-300 shrink-0">
                              <Star className="h-3 w-3 fill-amber-400" />
                              الترتيب #{ex.rank}
                            </span>
                          ) : null}
                        </div>

                        {/* Visual Progress Bar */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-300">
                              الدرجة:{" "}
                              <span className="text-white text-sm font-extrabold">
                                {ex.score} / {ex.maxScore}
                              </span>
                            </span>
                            <span
                              className={
                                ex.percentage >= 85
                                  ? "text-emerald-400"
                                  : ex.passed
                                    ? "text-sky-400"
                                    : "text-amber-300"
                              }
                            >
                              {ex.percentage}%
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#091020] overflow-hidden border border-[#1e2d4a]">
                            <div
                              className={`h-full rounded-full transition-all ${
                                ex.percentage >= 85
                                  ? "bg-gradient-to-l from-emerald-400 to-teal-500"
                                  : ex.passed
                                    ? "bg-gradient-to-l from-blue-400 to-sky-500"
                                    : "bg-gradient-to-l from-amber-400 to-orange-500"
                              }`}
                              style={{ width: `${Math.min(100, Math.max(4, ex.percentage))}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] pt-1">
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                            {ex.passed ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                ناجح ومتقدم
                              </>
                            ) : (
                              <>
                                <TrendingUp className="h-3.5 w-3.5 text-amber-300" />
                                <span className="text-amber-300">تحتاج مراجعة بسيطة</span>
                              </>
                            )}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
