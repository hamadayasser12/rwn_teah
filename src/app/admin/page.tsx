"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  GraduationCap,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  TEACHER_STATUS_LABELS,
  formatArDateTime,
  formatArNumber,
  formatEgp,
} from "@/lib/utils";

interface AdminOverviewData {
  stats: {
    totalTeachers: number;
    approvedTeachers: number;
    pendingTeachers: number;
    suspendedTeachers: number;
    activeCurrently: number;
    totalStudents: number;
    activeSubscriptions: number;
    expiredSubscriptions: number;
    totalRevenueEgp: number;
    pendingAddOnRequests: number;
  };
  newRequests: Array<{
    id: string;
    status: string;
    submittedAt: string;
    teacher: {
      profile: {
        fullName: string;
        centerName: string;
        subject: string;
        city: string;
        avatarUrl: string | null;
      } | null;
    };
  }>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    actor: { fullName: string; email: string } | null;
  }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = React.useState<AdminOverviewData | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#16223d]" />
        ))}
      </div>
    );
  }

  const s = data.stats;
  const cards = [
    { label: "إجمالي المدرسين", value: formatArNumber(s.totalTeachers), icon: Users, tone: "bg-[#131e36] text-slate-200" },
    { label: "المدرسين المقبولين", value: formatArNumber(s.approvedTeachers), icon: UserCheck, tone: "bg-emerald-500/12 text-emerald-400" },
    { label: "المدرسين المعلقين", value: formatArNumber(s.pendingTeachers), icon: Clock, tone: "bg-amber-500/12 text-amber-400" },
    { label: "المدرسين الموقوفين", value: formatArNumber(s.suspendedTeachers), icon: ShieldAlert, tone: "bg-rose-500/12 text-rose-300" },
    { label: "النشطين حالياً", value: formatArNumber(s.activeCurrently), icon: Activity, tone: "bg-indigo-500/15 text-blue-300" },
    { label: "إجمالي الطلاب", value: formatArNumber(s.totalStudents), icon: GraduationCap, tone: "bg-blue-500/15 text-blue-400" },
    { label: "الاشتراكات الفعالة", value: formatArNumber(s.activeSubscriptions), icon: CheckCircle2, tone: "bg-emerald-500/12 text-emerald-400" },
    { label: "الاشتراكات المنتهية", value: formatArNumber(s.expiredSubscriptions), icon: AlertTriangle, tone: "bg-orange-500/12 text-orange-400" },
    { label: "إجمالي الإيرادات", value: formatEgp(s.totalRevenueEgp), icon: TrendingUp, tone: "bg-emerald-500/12 text-emerald-300" },
    { label: "طلبات إضافات معلقة", value: formatArNumber(s.pendingAddOnRequests), icon: CreditCard, tone: "bg-violet-500/15 text-violet-300" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">
            لوحة تحكم إدارة RWN Tech
          </h1>
          <p className="text-sm text-slate-400">
            متابعة شاملة للمدرسين، طلبات التسجيل، الاشتراكات، الإيرادات، والأجهزة.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/teacher-requests">
            <Button size="sm">
              طلبات التسجيل ({formatArNumber(s.pendingTeachers)})
            </Button>
          </Link>
          <Link href="/admin/announcements">
            <Button size="sm" variant="outline">
              نشر إعلان جديد
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-400">{c.label}</div>
                <div className="mt-1 text-xl font-extrabold text-white">
                  {c.value}
                </div>
              </div>
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c.tone}`}>
                <c.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>طلبات التسجيل الجديدة</CardTitle>
            <Link href="/admin/teacher-requests">
              <Button variant="ghost" size="sm">
                عرض الكل
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.newRequests.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">
                مفيش طلبات تسجيل جديدة معلقة حالياً.
              </p>
            ) : (
              data.newRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#1e2d4a] bg-[#0a1122] p-3.5"
                >
                  <div className="flex items-center gap-3">
                    {req.teacher.profile?.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={req.teacher.profile.avatarUrl}
                        alt={req.teacher.profile.fullName}
                        className="h-10 w-10 rounded-full object-cover border border-[#1e2d4a]"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600/20 font-bold text-blue-300">
                        {req.teacher.profile?.fullName?.slice(0, 1) || "م"}
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-bold text-white">
                        {req.teacher.profile?.fullName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {req.teacher.profile?.subject} • {req.teacher.profile?.centerName} ({req.teacher.profile?.city})
                      </div>
                    </div>
                  </div>
                  <Badge variant="warning">
                    {TEACHER_STATUS_LABELS[req.status] || req.status}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>آخر أحداث سجل الأمان</CardTitle>
            <Link href="/admin/audit-logs">
              <Button variant="ghost" size="sm">
                السجل الكامل
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recentAuditLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between rounded-xl border border-[#1e2d4a] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-100">{log.action}</div>
                  <div className="text-slate-400">
                    {log.actor?.fullName || "النظام"} • {log.entityType}
                  </div>
                </div>
                <span className="text-slate-400">
                  {formatArDateTime(log.createdAt)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
