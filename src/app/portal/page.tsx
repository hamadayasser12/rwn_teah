"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CalendarCheck,
  CreditCard,
  GraduationCap,
  Search,
  Sparkles,
} from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatArDate, formatEgp } from "@/lib/utils";

interface PortalStudent {
  fullName: string;
  barcode: string;
  gradeLevel: string | null;
  groupName: string;
  scheduleText: string;
  centerName: string;
  teacherName: string;
  subject: string;
  attendanceRate: number;
  presentCount: number;
  totalAttendance: number;
  avgExamPercentage: number | null;
  attendance: Array<{
    id: string;
    status: string;
    lessonTitle: string;
    lessonDate: string;
  }>;
  examResults: Array<{
    id: string;
    examTitle: string;
    examDate: string;
    score: number;
    maxScore: number;
    percentage: number;
    rank: number | null;
    autoGraded: boolean;
  }>;
  payments: Array<{
    id: string;
    billingMonth: string;
    amountDue: number;
    amountPaid: number;
    remainingAmount: number;
    status: string;
  }>;
}

export default function ParentPortalPage() {
  const [studentCode, setStudentCode] = React.useState("");
  const [guardianPhone, setGuardianPhone] = React.useState("");
  const [studentPhone, setStudentPhone] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [data, setData] = React.useState<PortalStudent | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/portal/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode, guardianPhone, studentPhone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "تعذر عرض البيانات");
        setData(null);
        return;
      }
      setData(json.student);
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-50 py-8 px-4 sm:px-6 relative overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-25" />
      <div className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 h-[380px] w-[620px] rounded-full bg-blue-600/20 blur-[110px]" />

      <div className="relative z-10 mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-blue-400"
          >
            <ArrowRight className="h-4 w-4" />
            الرئيسية
          </Link>
          <RwnLogo size="sm" subtitle="بوابة ولي الأمر والطالب" />
        </div>

        <Card className="border-blue-500/30 bg-[#0d1629]/95">
          <CardContent className="p-6 sm:p-7 space-y-5">
            <div className="text-center space-y-2">
              <Badge variant="default">
                <Sparkles className="h-3.5 w-3.5" />
                الباقة المميزة (PREMIUM)
              </Badge>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center justify-center gap-2">
                <GraduationCap className="h-7 w-7 text-blue-400" />
                بوابة ولي الأمر والطالب
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
                اكتب كود الطالب ورقم تليفون ولي الأمر ورقم تليفون الطالب لمتابعة الحضور والدرجات وموقف المصروفات لحظة بلحظة.
              </p>
            </div>

            <form onSubmit={handleLookup} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
              <div>
                <Label htmlFor="code">كود الطالب</Label>
                <Input
                  id="code"
                  dir="ltr"
                  required
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="مثال: 201"
                />
              </div>
              <div>
                <Label htmlFor="guardianPhone">رقم تليفون ولي الأمر</Label>
                <Input
                  id="guardianPhone"
                  dir="ltr"
                  required
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="01012345678"
                />
              </div>
              <div>
                <Label htmlFor="studentPhone">رقم تليفون الطالب</Label>
                <Input
                  id="studentPhone"
                  dir="ltr"
                  required
                  value={studentPhone}
                  onChange={(e) => setStudentPhone(e.target.value)}
                  placeholder="01098765432"
                />
              </div>
              <Button type="submit" disabled={loading} className="h-10 w-full">
                <Search className="h-4 w-4" />
                {loading ? "جاري البحث..." : "عرض متابعة ابني"}
              </Button>
            </form>

            {error ? (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs font-bold text-rose-300 text-center">
                {error}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {data ? (
          <div className="space-y-6">
            <Card className="border-emerald-500/30">
              <CardContent className="p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xl font-extrabold text-white">{data.fullName}</div>
                  <div className="text-xs text-slate-400 mt-1">
                    {data.centerName} • أ/ {data.teacherName} • المجموعة: {data.groupName}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <div className="rounded-xl border border-[#243554] bg-[#0a1224] px-4 py-2 text-center">
                    <div className="text-[11px] text-slate-400">نسبة الحضور</div>
                    <div className="text-lg font-extrabold text-emerald-400">
                      {data.attendanceRate}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#243554] bg-[#0a1224] px-4 py-2 text-center">
                    <div className="text-[11px] text-slate-400">متوسط الدرجات</div>
                    <div className="text-lg font-extrabold text-sky-400">
                      {data.avgExamPercentage !== null ? `${data.avgExamPercentage}%` : "—"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Award className="h-5 w-5 text-amber-400" />
                    نتائج الامتحانات
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {data.examResults.length === 0 ? (
                    <p className="text-xs text-slate-400">لا توجد امتحانات مسجلة بعد</p>
                  ) : (
                    data.examResults.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl border border-[#1e2d4a] bg-[#0a1224] p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">{r.examTitle}</div>
                          <div className="text-slate-400">
                            {formatArDate(r.examDate)}
                            {r.autoGraded ? " • تصحيح تلقائي" : ""}
                          </div>
                        </div>
                        <div className="text-left">
                          <div className="font-extrabold text-emerald-400">
                            {r.score} / {r.maxScore} ({r.percentage}%)
                          </div>
                          {r.rank ? (
                            <div className="text-[11px] text-sky-300">الترتيب #{r.rank}</div>
                          ) : null}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <CalendarCheck className="h-5 w-5 text-emerald-400" />
                    سجل الحضور والغياب
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {data.attendance.length === 0 ? (
                    <p className="text-xs text-slate-400">لا توجد سجلات حضور بعد</p>
                  ) : (
                    data.attendance.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-xl border border-[#1e2d4a] bg-[#0a1224] p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">{a.lessonTitle}</div>
                          <div className="text-slate-400">{formatArDate(a.lessonDate)}</div>
                        </div>
                        <Badge
                          variant={
                            a.status === "PRESENT"
                              ? "success"
                              : a.status === "LATE"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {a.status === "PRESENT"
                            ? "حاضر"
                            : a.status === "LATE"
                              ? "متأخر"
                              : "غائب"}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-blue-400" />
                  سجل المدفوعات
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.payments.length === 0 ? (
                  <p className="text-xs text-slate-400">لا توجد مدفوعات مسجلة بعد</p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {data.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-[#1e2d4a] bg-[#0a1224] p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">شهر {p.billingMonth}</div>
                          <div className="text-slate-400">
                            المدفوع: {formatEgp(p.amountPaid)} من {formatEgp(p.amountDue)}
                          </div>
                        </div>
                        <Badge
                          variant={
                            p.status === "PAID"
                              ? "success"
                              : p.status === "PARTIAL"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {p.status === "PAID"
                            ? "مدفوع"
                            : p.status === "PARTIAL"
                              ? `متبقي ${formatEgp(p.remainingAmount)}`
                              : "غير مدفوع"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
