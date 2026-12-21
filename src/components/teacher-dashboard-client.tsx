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
import { formatArDate, formatArDateTime, formatArNumber, formatEgp } from "@/lib/utils";
import type { TeacherDashboardPayload } from "@/lib/dashboard-data";

export function TeacherDashboardClient({
  initialData,
}: {
  initialData: TeacherDashboardPayload;
}) {
  const data = initialData;
  const s = data.stats;
  const sub = data.teacher.subscription;

  const statCards = [
    {
      label: "إجمالي الطلاب",
      value: formatArNumber(s.totalStudents),
      icon: Users,
      color: "bg-blue-500/15 text-blue-400 border-blue-500/25",
    },
    {
      label: "الطلاب النشطين",
      value: formatArNumber(s.activeStudents),
      icon: UserCheck,
      color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
    },
    {
      label: "المجموعات",
      value: formatArNumber(s.totalGroups),
      icon: Layers,
      color: "bg-sky-500/15 text-sky-400 border-sky-500/25",
    },
    {
      label: "حصص النهارده",
      value: formatArNumber(s.todayLessonsCount),
      icon: CalendarDays,
      color: "bg-indigo-500/15 text-indigo-400 border-indigo-500/25",
    },
    {
      label: "حضور النهارده",
      value: formatArNumber(s.todayPresent),
      icon: CheckCircle2,
      color: "bg-green-500/15 text-green-400 border-green-500/25",
    },
    {
      label: "غياب النهارده",
      value: formatArNumber(s.todayAbsent),
      icon: UserX,
      color: "bg-rose-500/15 text-rose-400 border-rose-500/25",
    },
    {
      label: "إجمالي التحصيل",
      value: formatEgp(s.totalCollectedEgp),
      icon: TrendingUp,
      color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
    },
    {
      label: "المبالغ المتأخرة",
      value: formatEgp(s.totalOutstandingEgp),
      icon: CreditCard,
      color: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 max-w-full overflow-x-hidden">
      {/* Mobile-First Welcome Banner */}
      <div className="rounded-2xl sm:rounded-3xl border border-blue-500/35 bg-gradient-to-l from-[#14254c] via-[#0f1b36] to-[#0b1326] p-4 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-bold text-amber-300">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5">
              <Sun className="h-3 w-3 text-amber-300" />
              أهلاً بيك في سنترك
            </span>
            {sub?.isTrial ? (
              <Badge variant="warning">
                <Gift className="h-3 w-3" />
                تجربة: باقي {formatArNumber(sub.trialDaysLeft ?? 0)} يوم
              </Badge>
            ) : sub?.packageNameAr ? (
              <Badge variant="default">
                <Sparkles className="h-3 w-3" />
                {sub.packageNameAr}
              </Badge>
            ) : null}
          </div>

          <h1 className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-white leading-snug">
            أهلاً يا مستر {data.teacher.profile?.fullName}
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            عندك <strong className="text-white">{formatArNumber(s.totalStudents)}</strong> طالب في{" "}
            <strong className="text-white">{formatArNumber(s.totalGroups)}</strong> مجموعة نشطة.
            {sub?.isTrial && sub.expiresAt ? (
              <span className="block sm:inline sm:mr-1 text-amber-200/90 mt-0.5">
                • تنتهي التجربة يوم {formatArDate(sub.expiresAt)}
              </span>
            ) : null}
          </p>
        </div>

        {/* Clean 2-column mobile grid / inline desktop buttons */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <Link href="/dashboard/attendance" className="col-span-2 sm:col-span-1">
            <Button className="w-full sm:w-auto text-xs sm:text-sm">
              <QrCode className="h-4 w-4 shrink-0" />
              حضور بالباركود
            </Button>
          </Link>
          <Link href="/dashboard/online-exams">
            <Button
              variant="outline"
              className="w-full sm:w-auto text-xs sm:text-sm border-sky-500/40 text-sky-200 hover:bg-sky-500/15 px-2.5 sm:px-4"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              امتحان من مذكرة
            </Button>
          </Link>
          <Link href="/grades" target="_blank">
            <Button
              variant="outline"
              className="w-full sm:w-auto text-xs sm:text-sm border-amber-400/40 text-amber-200 hover:bg-amber-500/15 px-2.5 sm:px-4"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              درجات الطلاب
            </Button>
          </Link>
        </div>
      </div>

      {/* Unpaid Alert */}
      {s.unpaidPaymentsCount > 0 ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 sm:px-5 text-amber-200">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
            <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 text-amber-400 shrink-0" />
            <span>
              فيه {formatArNumber(s.unpaidPaymentsCount)} مدفوعات غير مكتملة الشهر ده
            </span>
          </div>
          <Link href="/dashboard/payments" className="w-full sm:w-auto">
            <Button size="sm" variant="amber" className="w-full sm:w-auto text-xs">
              عرض المتأخرات
            </Button>
          </Link>
        </div>
      ) : null}

      {/* 8 KPI Cards — Optimized for 360px Mobile & Desktop */}
      <div className="grid gap-2.5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map((c) => (
          <Card key={c.label} className="hover:border-blue-500/40 transition-colors">
            <CardContent className="p-3 sm:p-5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs font-semibold text-slate-400 truncate">
                  {c.label}
                </div>
                <div className="mt-1 text-base sm:text-2xl font-extrabold text-white truncate">
                  {c.value}
                </div>
              </div>
              <div
                className={`flex h-8 w-8 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border ${c.color}`}
              >
                <c.icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Dynamic RWN Tech Announcements */}
      {data.announcements.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {data.announcements.map((ann) => (
            <Card
              key={ann.id}
              className="border-blue-500/35 bg-gradient-to-l from-blue-600/15 to-[#0e1629] overflow-hidden"
            >
              <CardContent className="p-4 flex items-start gap-3">
                {ann.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ann.imageUrl}
                    alt={ann.title}
                    loading="lazy"
                    className="h-16 w-20 shrink-0 rounded-xl object-cover border border-[#243554]"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <Megaphone className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="default">من RWN Tech</Badge>
                    {ann.priceEgp !== null ? (
                      <Badge variant="warning">{formatEgp(ann.priceEgp)}</Badge>
                    ) : null}
                  </div>
                  <h3 className="text-sm font-extrabold text-white truncate">{ann.title}</h3>
                  <p className="text-xs text-slate-300 line-clamp-2">{ann.description}</p>
                  <Link href="/dashboard/announcements" className="inline-block pt-1">
                    <Button size="sm" className="h-8 text-xs">
                      {ann.ctaLabel}
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {/* Today's Lessons & Recent Activities */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between p-4 sm:p-6 pb-2 sm:pb-3">
            <CardTitle className="text-base">حصص النهارده</CardTitle>
            <Link href="/dashboard/lessons">
              <Button variant="ghost" size="sm" className="text-xs">
                كل الحصص
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 pt-2">
            {data.todayLessons.length === 0 ? (
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-5 text-center text-xs sm:text-sm text-slate-400">
                مفيش حصص مجدولة النهارده. تقدر تضيف حصة جديدة من صفحة الحصص.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.todayLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {lesson.title}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {lesson.group.name} • {lesson.startTime} • حضور:{" "}
                        {formatArNumber(lesson._count.attendance)}
                      </div>
                    </div>
                    <Link
                      href={`/dashboard/attendance?lessonId=${lesson.id}`}
                      className="w-full sm:w-auto shrink-0"
                    >
                      <Button size="sm" variant="outline" className="w-full sm:w-auto text-xs">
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
          <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-3">
            <CardTitle className="text-base">آخر الأنشطة</CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 pt-2">
            {data.recentActivities.length === 0 ? (
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-5 text-center text-xs sm:text-sm text-slate-400">
                لسه مفيش أنشطة مسجلة. ابدأ بإضافة طلاب وتسجيل الحضور والمدفوعات.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-[#1e2d4a] bg-[#0a1122] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={
                          act.type === "ATTENDANCE"
                            ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400"
                            : "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400"
                        }
                      >
                        {act.type === "ATTENDANCE" ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <CreditCard className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-white truncate">
                          {act.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {act.subtitle}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] sm:text-[11px] text-slate-500 shrink-0">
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
