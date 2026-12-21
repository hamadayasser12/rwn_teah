"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Gift,
  Layers,
  Megaphone,
  QrCode,
  Sparkles,
  Sun,
  TrendingUp,
  Trophy,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/animated-number";
import { formatArDate, formatArDateTime, formatArNumber, formatEgp } from "@/lib/utils";

interface DashboardData {
  teacher: {
    profile: { fullName: string; centerName: string } | null;
    subscription?: {
      isTrial?: boolean;
      trialDaysLeft?: number | null;
      expiresAt?: string;
      packageNameAr?: string;
    } | null;
  };
  stats: {
    totalStudents: number;
    activeStudents: number;
    totalGroups: number;
    todayLessonsCount: number;
    todayPresent: number;
    todayAbsent: number;
    totalCollectedEgp: number;
    totalOutstandingEgp: number;
    unpaidPaymentsCount: number;
  };
  todayLessons: Array<{
    id: string;
    title: string;
    startTime: string;
    status: string;
    group: { name: string; gradeLevel: string };
    _count: { attendance: number };
  }>;
  recentActivities: Array<{
    id: string;
    type: "ATTENDANCE" | "PAYMENT";
    title: string;
    subtitle: string;
    timestamp: string;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    description: string;
    priceEgp: number | null;
    ctaLabel: string;
    imageUrl: string | null;
  }>;
}

export default function TeacherDashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/teacher/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "تعذر تحميل البيانات");
        setData(json);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-3xl bg-[#131e36]" />
        <div className="grid gap-2.5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 sm:h-28 animate-pulse rounded-2xl bg-[#131e36]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 text-sm font-semibold text-rose-300">
        {error || "حصل خطأ في تحميل الرئيسية"}
      </div>
    );
  }

  const s = data.stats;
  const sub = data.teacher.subscription;
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? "صباح الخير والنشاط"
      : hour < 17
        ? "يومك سعيد ومليان توفيق"
        : "مساء الخير والتألق";

  const statCards = [
    { label: "إجمالي الطلاب", rawValue: s.totalStudents, isCurrency: false, icon: Users, color: "bg-blue-500/15 text-blue-400 border-blue-500/25" },
    { label: "الطلاب النشطين", rawValue: s.activeStudents, isCurrency: false, icon: UserCheck, color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25" },
    { label: "المجموعات", rawValue: s.totalGroups, isCurrency: false, icon: Layers, color: "bg-sky-500/15 text-sky-400 border-sky-500/25" },
    { label: "حصص النهارده", rawValue: s.todayLessonsCount, isCurrency: false, icon: CalendarDays, color: "bg-indigo-500/15 text-indigo-400 border-indigo-500/25" },
    { label: "حضور النهارده", rawValue: s.todayPresent, isCurrency: false, icon: CheckCircle2, color: "bg-green-500/15 text-green-400 border-green-500/25" },
    { label: "غياب النهارده", rawValue: s.todayAbsent, isCurrency: false, icon: UserX, color: "bg-rose-500/15 text-rose-400 border-rose-500/25" },
    { label: "إجمالي التحصيل", rawValue: s.totalCollectedEgp, isCurrency: true, icon: TrendingUp, color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25" },
    { label: "المبالغ المتأخرة", rawValue: s.totalOutstandingEgp, isCurrency: true, icon: CreditCard, color: "bg-amber-500/15 text-amber-400 border-amber-500/25" },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Uplifting Energy Welcome Banner */}
      <div className="rwn-fade-up relative overflow-hidden flex flex-col md:flex-row md:items-center md:justify-between gap-4 sm:gap-5 rounded-2xl sm:rounded-3xl border border-blue-500/40 bg-gradient-to-l from-amber-500/15 via-[#13244a] to-[#0b1326] p-5 sm:p-7 rwn-glow">
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-amber-400/12 blur-3xl rwn-drift" />
        <div className="pointer-events-none absolute -right-12 -bottom-16 h-48 w-48 rounded-full bg-sky-500/18 blur-3xl" />
        <div className="relative space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-300">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-0.5">
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              {greeting} ✨
            </span>
            {sub?.isTrial ? (
              <Badge variant="warning" className="rwn-shimmer">
                <Gift className="h-3 w-3" />
                تجربة مجانية — باقي {formatArNumber(sub.trialDaysLeft ?? 0)} يوم
              </Badge>
            ) : sub?.packageNameAr ? (
              <Badge variant="default">
                <Sparkles className="h-3 w-3" />
                {sub.packageNameAr}
              </Badge>
            ) : null}
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-white">
            أهلاً بيك يا مستر {data.teacher.profile?.fullName} 👋
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            عندك <strong className="text-white"><AnimatedNumber value={s.totalStudents} /></strong> طالب مسجل في{" "}
            <strong className="text-white"><AnimatedNumber value={s.totalGroups} /></strong> مجموعة نشطة — يوم جديد مليان نجاح وتفوق لطلابك!
            {sub?.isTrial && sub.expiresAt ? (
              <> • تنتهي التجربة المجانية يوم {formatArDate(sub.expiresAt)}</>
            ) : null}
          </p>
        </div>
        <div className="relative flex flex-col sm:flex-row sm:flex-wrap gap-2 shrink-0">
          <Link href="/dashboard/attendance" className="w-full sm:w-auto">
            <Button className="w-full sm:w-auto rwn-pulse-ring">
              <QrCode className="h-4 w-4" />
              حضور بالباركود
            </Button>
          </Link>
          <Link href="/dashboard/online-exams" className="w-full sm:w-auto">
            <Button variant="outline" className="w-full sm:w-auto border-sky-500/40 text-sky-200 hover:bg-sky-500/15">
              <Sparkles className="h-4 w-4 text-sky-400" />
              امتحان من مذكرة
            </Button>
          </Link>
          <Link href="/grades" target="_blank" className="w-full sm:w-auto">
            <Button variant="outline" className="w-full sm:w-auto border-amber-400/40 text-amber-200 hover:bg-amber-500/15">
              <Trophy className="h-4 w-4 text-amber-400" />
              صفحة درجات الطلاب
            </Button>
          </Link>
        </div>
      </div>

      {/* Unpaid Alert */}
      {s.unpaidPaymentsCount > 0 ? (
        <div className="rwn-fade-up rwn-delay-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 sm:px-5 py-3 text-amber-200">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
            <AlertCircle className="h-5 w-5 text-amber-400 shrink-0" />
            <span>
              لسه فيه {formatArNumber(s.unpaidPaymentsCount)} طلاب مدفعوش الاشتراك بالكامل
            </span>
          </div>
          <Link href="/dashboard/payments" className="w-full sm:w-auto">
            <Button size="sm" variant="amber" className="w-full sm:w-auto">
              عرض المدفوعات والمتأخرات
            </Button>
          </Link>
        </div>
      ) : null}

      {/* Dynamic RWN Tech Announcements */}
      {data.announcements.length > 0 ? (
        <div className="grid gap-3 sm:gap-4 md:grid-cols-2 rwn-fade-up rwn-delay-2">
          {data.announcements.slice(0, 2).map((ann) => (
            <Card
              key={ann.id}
              className="border-blue-500/35 bg-gradient-to-l from-blue-600/15 to-[#0e1629] overflow-hidden"
            >
              <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                {ann.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ann.imageUrl}
                    alt={ann.title}
                    className="h-20 w-28 shrink-0 rounded-xl object-cover border border-[#243554]"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
                    <Megaphone className="h-7 w-7" />
                  </div>
                )}
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="default">من RWN Tech</Badge>
                    {ann.priceEgp !== null ? (
                      <Badge variant="warning">{formatEgp(ann.priceEgp)}</Badge>
                    ) : null}
                  </div>
                  <h3 className="font-extrabold text-white">{ann.title}</h3>
                  <p className="text-xs text-slate-300 line-clamp-2">{ann.description}</p>
                  <Link href="/dashboard/announcements" className="inline-block pt-1">
                    <Button size="sm">{ann.ctaLabel}</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {/* 8 KPI Cards */}
      <div className="grid gap-2.5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map((c, idx) => (
          <Card
            key={c.label}
            className={`rwn-fade-up rwn-delay-${Math.min(idx + 1, 8)} hover:border-blue-500/45 hover:-translate-y-0.5 transition-all duration-300`}
          >
            <CardContent className="p-3.5 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs font-semibold text-slate-400 truncate">
                  {c.label}
                </div>
                <div className="mt-1 sm:mt-1.5 text-lg sm:text-2xl font-extrabold text-white truncate">
                  <AnimatedNumber value={c.rawValue} isCurrency={c.isCurrency} />
                </div>
              </div>
              <div
                className={`flex h-9 w-9 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl border ${c.color}`}
              >
                <c.icon className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Today's Lessons & Recent Activities */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 rwn-fade-up rwn-delay-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>حصص النهارده</CardTitle>
            <Link href="/dashboard/lessons">
              <Button variant="ghost" size="sm">
                كل الحصص
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {data.todayLessons.length === 0 ? (
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-6 text-center text-sm text-slate-400">
                مفيش حصص مجدولة النهارده. تقدر تضيف حصة جديدة من صفحة الحصص.
              </div>
            ) : (
              <div className="space-y-3">
                {data.todayLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-3.5"
                  >
                    <div>
                      <div className="font-bold text-white">{lesson.title}</div>
                      <div className="text-xs text-slate-400">
                        {lesson.group.name} • الساعة {lesson.startTime} • حضور:{" "}
                        {formatArNumber(lesson._count.attendance)}
                      </div>
                    </div>
                    <Link href={`/dashboard/attendance?lessonId=${lesson.id}`}>
                      <Button size="sm" variant="outline">
                        تسجيل حضور
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>آخر الأنشطة</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentActivities.length === 0 ? (
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-6 text-center text-sm text-slate-400">
                لسه مفيش أنشطة مسجلة. ابدأ بإضافة طلاب وتسجيل الحضور والمدفوعات.
              </div>
            ) : (
              <div className="space-y-3">
                {data.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#1e2d4a] bg-[#0a1122] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={
                          act.type === "ATTENDANCE"
                            ? "flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400"
                            : "flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400"
                        }
                      >
                        {act.type === "ATTENDANCE" ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <CreditCard className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">
                          {act.title}
                        </div>
                        <div className="text-xs text-slate-400">{act.subtitle}</div>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {formatArDateTime(act.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
