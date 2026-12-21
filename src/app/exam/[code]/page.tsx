"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  Maximize2,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ExamMeta {
  id: string;
  title: string;
  groupName: string;
  maxScore: number;
  durationMinutes: number;
  questionCount: number;
  teacherName: string;
  centerName: string;
  subject: string;
}

interface ExamQuestion {
  id: string;
  orderIndex: number;
  questionText: string;
  options: string[];
  difficulty: string;
  points: number;
}

interface ReviewItem {
  questionId: string;
  questionText: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  pointsEarned: number;
  maxPoints: number;
  difficulty: string;
  explanation: string | null;
}

interface GradeResult {
  studentName: string;
  studentCode: string;
  score: number;
  maxScore: number;
  percentage: number;
  rank: number;
  totalStudents: number;
  correctCount: number;
  totalQuestions: number;
  violationCount: number;
  passed: boolean;
  review: ReviewItem[];
}

const DIFF_LABEL: Record<string, { text: string; cls: string }> = {
  EASY: { text: "سهل", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" },
  MEDIUM: { text: "متوسط", cls: "bg-amber-500/15 text-amber-300 border-amber-500/35" },
  HARD: { text: "صعب", cls: "bg-rose-500/15 text-rose-300 border-rose-500/35" },
};

function formatTimer(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function PublicOnlineExamPage() {
  const params = useParams<{ code: string }>();
  const code = params?.code || "";

  const [exam, setExam] = React.useState<ExamMeta | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Pre-start form
  const [studentName, setStudentName] = React.useState("");
  const [studentCode, setStudentCode] = React.useState("");
  const [gradeLevel, setGradeLevel] = React.useState("");
  const [starting, setStarting] = React.useState(false);

  // Locked exam session state
  const [phase, setPhase] = React.useState<"PRE_START" | "LOCKED_EXAM" | "FINISHED">("PRE_START");
  const [attemptId, setAttemptId] = React.useState<string | null>(null);
  const [verifiedStudent, setVerifiedStudent] = React.useState<{
    fullName: string;
    barcode: string;
    gradeLevel?: string;
  } | null>(null);
  const [questions, setQuestions] = React.useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [remainingSeconds, setRemainingSeconds] = React.useState(0);
  const [violationCount, setViolationCount] = React.useState(0);
  const [maxViolations, setMaxViolations] = React.useState(3);
  const [lockWarningOpen, setLockWarningOpen] = React.useState(false);
  const [lockWarningText, setLockWarningText] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<GradeResult | null>(null);

  const answersRef = React.useRef<Record<string, number>>({});
  const attemptIdRef = React.useRef<string | null>(null);
  const submittingRef = React.useRef(false);
  const lastViolationAtRef = React.useRef(0);

  React.useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  React.useEffect(() => {
    attemptIdRef.current = attemptId;
  }, [attemptId]);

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

  const enterFullscreenSafe = React.useCallback(async () => {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Some mobile browsers (iOS Safari) do not support Fullscreen API;
      // the fixed z-[9999] lock overlay and tab-switch/blur detection still enforce lock mode.
    }
  }, []);

  const exitFullscreenSafe = React.useCallback(async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  const submitExam = React.useCallback(
    async (forceSubmittedReason?: string) => {
      if (submittingRef.current || !attemptIdRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch(`/api/public/exams/${encodeURIComponent(code)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: attemptIdRef.current,
            answers: answersRef.current,
            forceSubmittedReason,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "تعذر تسليم الامتحان");
          submittingRef.current = false;
          setSubmitting(false);
          return;
        }
        setResult(data.result);
        setPhase("FINISHED");
        setLockWarningOpen(false);
        await exitFullscreenSafe();
      } catch {
        setError("تعذر الاتصال بالسيرفر أثناء التسليم، حاول مرة تانية");
        submittingRef.current = false;
      } finally {
        setSubmitting(false);
      }
    },
    [code, exitFullscreenSafe]
  );

  const reportViolation = React.useCallback(
    async (reason: string, displayMessage: string) => {
      if (submittingRef.current || !attemptIdRef.current) return;
      const now = Date.now();
      if (now - lastViolationAtRef.current < 2000) return; // debounce duplicate blur+fullscreen events
      lastViolationAtRef.current = now;

      setLockWarningText(displayMessage);
      setLockWarningOpen(true);

      try {
        const res = await fetch(
          `/api/public/exams/${encodeURIComponent(code)}/violation`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              attemptId: attemptIdRef.current,
              reason,
            }),
          }
        );
        const data = await res.json();
        if (data.ok) {
          setViolationCount(data.violationCount);
          setMaxViolations(data.maxViolations ?? 3);
          if (data.shouldForceSubmit) {
            await submitExam("تجاوز الحد الأقصى لمحاولات مغادرة شاشة الامتحان (٣ محاولات)");
          }
        }
      } catch {
        // ignore network glitch during violation log
      }
    },
    [code, submitExam]
  );

  // Strict Lock Screen enforcement listeners while in LOCKED_EXAM phase
  React.useEffect(() => {
    if (phase !== "LOCKED_EXAM") return;

    // Trap browser back button
    window.history.pushState(null, "", window.location.href);
    const onPopState = () => {
      window.history.pushState(null, "", window.location.href);
      void reportViolation(
        "BACK_BUTTON",
        "ممنوع الرجوع أو الخروج من صفحة الامتحان قبل الضغط على «إنهاء وتسليم الامتحان»!"
      );
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "الامتحان ما زال قيد التشغيل — لا يمكنك المغادرة قبل التسليم.";
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        void reportViolation(
          "TAB_SWITCH",
          "تم رصد خروجك من شاشة الامتحان أو تبديل التطبيق! ارجع فوراً قبل إنهاء الامتحان تلقائياً."
        );
      }
    };

    const onBlur = () => {
      void reportViolation(
        "WINDOW_BLUR",
        "تم رصد مغادرة نافذة الامتحان! ممنوع فتح أي برنامج أو تبويب آخر أثناء الامتحان."
      );
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement && !submittingRef.current) {
        void reportViolation(
          "FULLSCREEN_EXIT",
          "تم الخروج من وضع القفل (ملء الشاشة)! اضغط على الزر أدناه للعودة فوراً."
        );
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onClipboard = (e: ClipboardEvent) => e.preventDefault();
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        e.key === "F12" ||
        (e.ctrlKey && ["c", "v", "x", "u", "p", "s", "a"].includes(k)) ||
        (e.ctrlKey && e.shiftKey && ["i", "j", "c"].includes(k))
      ) {
        e.preventDefault();
      }
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("copy", onClipboard);
    document.addEventListener("cut", onClipboard);
    document.addEventListener("paste", onClipboard);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("copy", onClipboard);
      document.removeEventListener("cut", onClipboard);
      document.removeEventListener("paste", onClipboard);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [phase, reportViolation]);

  // Live countdown timer synced to server expiresAt
  React.useEffect(() => {
    if (phase !== "LOCKED_EXAM") return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          void submitExam("انتهاء وقت الامتحان تلقائياً");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, submitExam]);

  const handleStartExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStarting(true);
    try {
      const res = await fetch(`/api/public/exams/${encodeURIComponent(code)}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentName, studentCode, gradeLevel }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر بدء الامتحان");
        return;
      }

      // Immediately request Fullscreen Lock Mode on user click gesture
      await enterFullscreenSafe();

      setAttemptId(data.attemptId);
      setVerifiedStudent(data.student);
      setQuestions(data.questions || []);
      setRemainingSeconds(data.remainingSeconds ?? (exam?.durationMinutes ?? 30) * 60);
      setViolationCount(data.violationCount ?? 0);
      setMaxViolations(data.maxViolations ?? 3);
      setPhase("LOCKED_EXAM");
    } catch {
      setError("تعذر الاتصال بالسيرفر، تأكد من الإنترنت وحاول تاني");
    } finally {
      setStarting(false);
    }
  };

  const handleManualFinish = () => {
    const unanswered = questions.length - Object.keys(answers).length;
    const msg =
      unanswered > 0
        ? `لسه فيه ${unanswered} سؤال بدون إجابة. هل أنت متأكد إنك عايز تنهي وتسلّم الامتحان دلوقتي؟`
        : "هل أنت متأكد من إنهاء وتسليم الامتحان الآن؟ لا يمكن التعديل بعد التسليم.";
    if (window.confirm(msg)) {
      void submitExam();
    }
  };

  const answeredCount = Object.keys(answers).length;

  // =========================================================================
  // PHASE 2: FULLSCREEN LOCKED EXAM MODE (Zero external links / navigation)
  // =========================================================================
  if (phase === "LOCKED_EXAM" && exam) {
    return (
      <div className="fixed inset-0 z-[9999] bg-[#060a14] text-slate-50 flex flex-col select-none overflow-hidden">
        {/* Strict Lock Screen Violation Overlay */}
        {lockWarningOpen ? (
          <div className="fixed inset-0 z-[10000] bg-rose-950/95 backdrop-blur-md flex items-center justify-center p-4">
            <div className="max-w-md w-full rounded-3xl border-2 border-rose-500 bg-[#14080d] p-6 sm:p-8 text-center space-y-5 shadow-2xl">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/20 border border-rose-500 text-rose-400">
                <ShieldAlert className="h-9 w-9" />
              </div>
              <div className="space-y-2">
                <Badge variant="danger">
                  تنبيه أمني — مخالفة رقم {violationCount} من {maxViolations}
                </Badge>
                <h2 className="text-xl font-extrabold text-white">
                  الشاشة مقفولة لحين إنهاء الامتحان!
                </h2>
                <p className="text-sm text-rose-200 leading-relaxed">
                  {lockWarningText ||
                    "تم رصد محاولة خروج من شاشة الامتحان. عند تكرارها ٣ مرات سيتم إنهاء وتسليم الامتحان تلقائياً وإبلاغ المدرس."}
                </p>
              </div>
              <Button
                size="lg"
                className="w-full bg-rose-600 hover:bg-rose-500 text-white"
                onClick={async () => {
                  await enterFullscreenSafe();
                  setLockWarningOpen(false);
                }}
              >
                <Maximize2 className="h-4 w-4" />
                العودة فوراً لوضع القفل واستكمال الامتحان
              </Button>
            </div>
          </div>
        ) : null}

        {/* Locked Top Bar */}
        <header className="shrink-0 border-b border-blue-500/30 bg-[#0b1222] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-400">
              <Lock className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white truncate">{exam.title}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {verifiedStudent?.fullName}
                {verifiedStudent?.gradeLevel ? ` • ${verifiedStudent.gradeLevel}` : ""} • كود{" "}
                <span className="text-sky-300 font-bold" dir="ltr">
                  {verifiedStudent?.barcode}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="rounded-xl border border-[#243554] bg-[#080d1a] px-3 py-1.5 text-xs font-bold text-slate-300">
              أجبت: <span className="text-emerald-400">{answeredCount}</span> / {questions.length}
            </div>
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-extrabold ${
                remainingSeconds <= 120
                  ? "border-rose-500/60 bg-rose-500/20 text-rose-300 animate-pulse"
                  : "border-blue-500/40 bg-blue-500/15 text-blue-200"
              }`}
              dir="ltr"
            >
              <Clock className="h-4 w-4" />
              {formatTimer(remainingSeconds)}
            </div>
            {violationCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-xl border border-amber-500/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                {violationCount}/{maxViolations}
              </span>
            ) : null}
            <Button
              size="sm"
              disabled={submitting}
              onClick={handleManualFinish}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? "جاري التصحيح..." : "إنهاء وتسليم (Finish)"}
            </Button>
          </div>
        </header>

        {/* Scrollable Questions Body */}
        <main className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-3xl space-y-4 pb-16">
            {error ? (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs font-bold text-rose-300">
                {error}
              </div>
            ) : null}

            {questions.map((q, idx) => {
              const diff = DIFF_LABEL[q.difficulty] || DIFF_LABEL.MEDIUM;
              return (
                <Card key={q.id} className="border-[#1e2d4a] bg-[#0b1222]">
                  <CardContent className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-sm sm:text-base font-bold text-white leading-relaxed">
                        <span className="text-blue-400 ml-1.5">س{idx + 1}:</span>
                        {q.questionText}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold ${diff.cls}`}
                        >
                          {diff.text}
                        </span>
                        <span className="rounded-lg bg-blue-600/15 border border-blue-500/30 px-2 py-0.5 text-[11px] font-bold text-blue-300">
                          {q.points} درجة
                        </span>
                      </div>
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
                            className={`text-right rounded-xl border px-4 py-3 text-sm font-semibold transition-all cursor-pointer flex items-center gap-2.5 ${
                              selected
                                ? "border-blue-500 bg-blue-600/25 text-white shadow-[0_0_20px_-6px_rgba(37,99,235,0.6)]"
                                : "border-[#1e2d4a] bg-[#080e1c] text-slate-300 hover:border-blue-500/40"
                            }`}
                          >
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-extrabold ${
                                selected
                                  ? "border-blue-400 bg-blue-500 text-white"
                                  : "border-slate-600 text-slate-400"
                              }`}
                            >
                              {String.fromCharCode(1571 + optIdx)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            <Button
              size="lg"
              disabled={submitting}
              onClick={handleManualFinish}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-6 text-base"
            >
              <Send className="h-5 w-5" />
              {submitting
                ? "جاري التصحيح التلقائي ورصد الدرجة..."
                : `إنهاء وتسليم الامتحان الآن (${answeredCount} / ${questions.length})`}
            </Button>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // PHASE 1 (PRE-START) & PHASE 3 (FINISHED RESULT + ANSWER REVIEW)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#080c16] text-slate-50 py-8 px-4">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <RwnLogo size="sm" subtitle="الامتحانات الإلكترونية المحمية" />
          <Link href="/portal" className="text-xs font-bold text-blue-400 hover:underline">
            بوابة ولي الأمر والطالب
          </Link>
        </div>

        {loading ? (
          <Card>
            <CardContent className="p-10 text-center text-sm text-slate-400">
              جاري تحميل بيانات الامتحان...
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
        ) : phase === "FINISHED" && result ? (
          <div className="space-y-6">
            <Card className="border-emerald-500/35 bg-gradient-to-b from-[#0f1d36] to-[#0b1222]">
              <CardContent className="p-7 text-center space-y-5">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
                  <Award className="h-8 w-8" />
                </div>
                <div>
                  <Badge variant={result.passed ? "success" : "warning"}>
                    {result.passed
                      ? "ناجح — تم التصحيح والرصد تلقائياً ✓"
                      : "تم التصحيح والرصد تلقائياً"}
                  </Badge>
                  <h1 className="text-2xl font-extrabold text-white mt-2">
                    {result.studentName} (كود {result.studentCode})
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
                  إجاباتك الصحيحة: {result.correctCount} من {result.totalQuestions} — تم حفظ درجتك تلقائياً لدى المدرس.
                </p>

                {result.violationCount > 0 ? (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs font-bold text-amber-300">
                    تم تسجيل {result.violationCount} محاولة خروج من شاشة الامتحان في تقرير المدرس.
                  </div>
                ) : null}

                <Link href="/portal">
                  <Button variant="outline">متابعة كل درجاتك من بوابة الطالب</Button>
                </Link>
              </CardContent>
            </Card>

            {/* Detailed Answer Review & Explanations */}
            <div className="space-y-3">
              <h2 className="text-base font-extrabold text-white">
                نموذج الإجابة والتصحيح التفصيلي
              </h2>
              {result.review.map((item, idx) => (
                <Card
                  key={item.questionId}
                  className={
                    item.isCorrect ? "border-emerald-500/30" : "border-rose-500/35"
                  }
                >
                  <CardContent className="p-4 space-y-2 text-xs sm:text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-white">
                        س{idx + 1}: {item.questionText}
                      </div>
                      <span className="shrink-0 flex items-center gap-1 font-extrabold">
                        {item.isCorrect ? (
                          <span className="text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="h-4 w-4" />
                            {item.pointsEarned}/{item.maxPoints}
                          </span>
                        ) : (
                          <span className="text-rose-400 inline-flex items-center gap-1">
                            <XCircle className="h-4 w-4" />
                            0/{item.maxPoints}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="text-xs space-y-1">
                      <div className="text-slate-300">
                        إجابتك:{" "}
                        <span
                          className={
                            item.isCorrect
                              ? "text-emerald-300 font-bold"
                              : "text-rose-300 font-bold"
                          }
                        >
                          {item.selectedIndex !== null
                            ? item.options[item.selectedIndex]
                            : "لم يتم الاختيار"}
                        </span>
                      </div>
                      {!item.isCorrect ? (
                        <div className="text-emerald-300 font-bold">
                          الإجابة الصحيحة: {item.options[item.correctIndex]}
                        </div>
                      ) : null}
                      {item.explanation ? (
                        <div className="rounded-lg bg-[#091224] border border-[#1e2d4a] p-2.5 text-xs text-sky-200 mt-1.5">
                          <span className="font-bold text-sky-400">التعليل: </span>
                          {item.explanation}
                        </div>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ) : (
          <Card className="border-blue-500/35 bg-gradient-to-b from-[#101c36] to-[#0b1222]">
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2 text-center">
                <Badge variant="default">
                  <Lock className="h-3.5 w-3.5" />
                  نظام القفل التلقائي (Lock Screen)
                </Badge>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center justify-center gap-2">
                  <BookOpen className="h-6 w-6 text-blue-400" />
                  {exam.title}
                </h1>
                <p className="text-xs sm:text-sm text-slate-400">
                  {exam.centerName} • أ/ {exam.teacherName} • {exam.groupName}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-[#243554] bg-[#091020] p-3">
                  <div className="text-[11px] text-slate-400">عدد الأسئلة</div>
                  <div className="text-lg font-extrabold text-white mt-0.5">
                    {exam.questionCount}
                  </div>
                </div>
                <div className="rounded-xl border border-[#243554] bg-[#091020] p-3">
                  <div className="text-[11px] text-slate-400">الدرجة النهائية</div>
                  <div className="text-lg font-extrabold text-sky-400 mt-0.5">
                    {exam.maxScore}
                  </div>
                </div>
                <div className="rounded-xl border border-[#243554] bg-[#091020] p-3">
                  <div className="text-[11px] text-slate-400">المدة</div>
                  <div className="text-lg font-extrabold text-amber-300 mt-0.5">
                    {exam.durationMinutes} د
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-100 space-y-1.5 leading-relaxed">
                <div className="font-extrabold text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  تعليمات وضع القفل (Lock Screen) قبل البدء:
                </div>
                <ul className="list-disc pr-5 space-y-1">
                  <li>أول ما تضغط «ابدأ الامتحان» هتتقفل الشاشة بوضع ملء الشاشة تلقائياً.</li>
                  <li>ممنوع الخروج من الامتحان أو فتح تطبيقات/تبويبات أخرى قبل الضغط على «إنهاء وتسليم».</li>
                  <li>أي محاولة خروج بتتسجل تلقائياً للمدرس، وعند تكرارها ٣ مرات بيتسلّم الامتحان فوراً.</li>
                </ul>
              </div>

              {error ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs font-bold text-rose-300">
                  {error}
                </div>
              ) : null}

              <form onSubmit={handleStartExam} className="space-y-4">
                <div>
                  <Label htmlFor="studentName" className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-blue-400" />
                    اسم الطالب الكامل (كما هو مسجل عند المدرس)
                  </Label>
                  <Input
                    id="studentName"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="مثال: أحمد محمد محمود"
                  />
                </div>
                <div>
                  <Label htmlFor="studentCode" className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                    كود الطالب الخاص بك
                  </Label>
                  <Input
                    id="studentCode"
                    dir="ltr"
                    required
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    placeholder="مثال: 201"
                  />
                </div>
                <div>
                  <Label htmlFor="gradeLevel" className="flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                    الصف الدراسي (إجباري)
                  </Label>
                  <select
                    id="gradeLevel"
                    required
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#243554] bg-[#0a1224] px-3 text-sm text-white"
                  >
                    <option value="">— اختر الصف الدراسي —</option>
                    <option value="الأول الإعدادي">الصف الأول الإعدادي</option>
                    <option value="الثاني الإعدادي">الصف الثاني الإعدادي</option>
                    <option value="الثالث الإعدادي">الصف الثالث الإعدادي</option>
                    <option value="الأول الثانوي">الصف الأول الثانوي</option>
                    <option value="الثاني الثانوي">الصف الثاني الثانوي</option>
                    <option value="الثالث الثانوي">الصف الثالث الثانوي</option>
                    <option value="المرحلة الابتدائية">المرحلة الابتدائية</option>
                    <option value="جامعي / آخر">جامعي / مرحلة أخرى</option>
                  </select>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={starting}
                  className="w-full py-6 text-base"
                >
                  <Lock className="h-5 w-5" />
                  {starting ? "جاري التحقق وتفعيل القفل..." : "ابدأ الامتحان (Start & Lock Screen)"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
