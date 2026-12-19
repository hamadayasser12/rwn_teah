"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Layers,
  Megaphone,
  QrCode,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatArDateTime, formatArNumber, formatEgp } from "@/lib/utils";

interface DashboardData {
  teacher: {
    profile: { fullName: string; centerName: string } | null;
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
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">
        {error || "حصل خطأ في تحميل الرئيسية"}
      </div>
    );
  }

  const s = data.stats;

  const statCards = [
    { label: "إجمالي الطلاب", value: formatArNumber(s.totalStudents), icon: Users, color: "bg-teal-50 text-teal-700" },
    { label: "الطلاب النشطين", value: formatArNumber(s.activeStudents), icon: UserCheck, color: "bg-emerald-50 text-emerald-700" },
    { label: "المجموعات", value: formatArNumber(s.totalGroups), icon: Layers, color: "bg-sky-50 text-sky-700" },
    { label: "حصص النهارده", value: formatArNumber(s.todayLessonsCount), icon: CalendarDays, color: "bg-indigo-50 text-indigo-700" },
    { label: "حضور النهارده", value: formatArNumber(s.todayPresent), icon: CheckCircle2, color: "bg-green-50 text-green-700" },
    { label: "غياب النهارده", value: formatArNumber(s.todayAbsent), icon: UserX, color: "bg-rose-50 text-rose-700" },
    { label: "إجمالي التحصيل", value: formatEgp(s.totalCollectedEgp), icon: TrendingUp, color: "bg-emerald-50 text-emerald-800" },
    { label: "المبالغ المتأخرة", value: formatEgp(s.totalOutstandingEgp), icon: CreditCard, color: "bg-amber-50 text-amber-800" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-3xl bg-gradient-to-l from-teal-700 to-teal-900 p-6 text-white shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold">
            أهلاً بيك في RWN Teacher OS، {data.teacher.profile?.fullName}
          </h1>
          <p className="mt-1.5 text-sm text-teal-100">
            عندك {formatArNumber(s.totalStudents)} طالب مسجل في{" "}
            {formatArNumber(s.totalGroups)} مجموعة نشطة.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/dashboard/attendance">
            <Button variant="secondary" className="bg-white text-teal-900 hover:bg-teal-50">
              <QrCode className="h-4 w-4" />
              تسجيل حضور بالباركود
            </Button>
          </Link>
          <Link href="/dashboard/students">
            <Button variant="outline" className="border-teal-300/60 bg-teal-800/40 text-white hover:bg-teal-800">
              <Users className="h-4 w-4" />
              إضافة طالب
            </Button>
          </Link>
        </div>
      </div>

      {/* Unpaid Alert */}
      {s.unpaidPaymentsCount > 0 ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-amber-950">
          <div className="flex items-center gap-2.5 text-sm font-bold">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0" />
            <span>
              لسه فيه {formatArNumber(s.unpaidPaymentsCount)} طلاب مدفعوش الاشتراك بالكامل
            </span>
          </div>
          <Link href="/dashboard/payments">
            <Button size="sm" variant="amber">
              عرض المدفوعات والمتأخرات
            </Button>
          </Link>
        </div>
      ) : null}

      {/* Dynamic RWN Tech Announcements */}
      {data.announcements.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {data.announcements.slice(0, 2).map((ann) => (
            <Card
              key={ann.id}
              className="border-teal-200 bg-gradient-to-l from-teal-50/80 to-white overflow-hidden"
            >
              <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                {ann.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ann.imageUrl}
                    alt={ann.title}
                    className="h-20 w-28 shrink-0 rounded-xl object-cover border border-slate-200"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white">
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
                  <h3 className="font-extrabold text-slate-900">{ann.title}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2">{ann.description}</p>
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-500">{c.label}</div>
                <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
                  {c.value}
                </div>
              </div>
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${c.color}`}>
                <c.icon className="h-6 w-6" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Today's Lessons & Recent Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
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
              <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                مفيش حصص مجدولة النهارده. تقدر تضيف حصة جديدة من صفحة الحصص.
              </div>
            ) : (
              <div className="space-y-3">
                {data.todayLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{lesson.title}</div>
                      <div className="text-xs text-slate-500">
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
              <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                لسه مفيش أنشطة مسجلة. ابدأ بإضافة طلاب وتسجيل الحضور والمدفوعات.
              </div>
            ) : (
              <div className="space-y-3">
                {data.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={
                          act.type === "ATTENDANCE"
                            ? "flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"
                            : "flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700"
                        }
                      >
                        {act.type === "ATTENDANCE" ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <CreditCard className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {act.title}
                        </div>
                        <div className="text-xs text-slate-500">{act.subtitle}</div>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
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
