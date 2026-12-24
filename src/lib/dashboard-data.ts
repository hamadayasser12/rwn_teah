import prisma from "@/lib/prisma";
import type { ApprovedTeacherAuth } from "@/lib/auth";
import { getAnnouncementsForTeacher } from "@/lib/announcements";
import { currentBillingMonth } from "@/lib/utils";

export interface TeacherDashboardPayload {
  teacher: {
    id: string;
    status: string;
    tenantStatus: string;
    profile: { fullName: string; centerName: string } | null;
    subscription: {
      id: string;
      packageCode: string;
      packageNameAr: string;
      status: string;
      startsAt: string;
      expiresAt: string;
      isTrial: boolean;
      isFreeFounder: boolean;
      trialDaysLeft: number | null;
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

export async function getTeacherDashboardData(
  auth: ApprovedTeacherAuth
): Promise<TeacherDashboardPayload> {
  const { tenantId } = auth;
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const month = currentBillingMonth();

  // Consolidated single parallel wave — minimized Neon PostgreSQL round-trips
  const [
    studentStatusGroups,
    totalGroups,
    todayLessons,
    todayAttendanceGroups,
    paymentsAgg,
    unpaidCount,
    recentAttendance,
    recentPayments,
    announcements,
  ] = await Promise.all([
    prisma.student.groupBy({
      by: ["status"],
      where: { tenantId, deletedAt: null },
      _count: { _all: true },
    }),
    prisma.group.count({ where: { tenantId, isActive: true } }),
    prisma.lesson.findMany({
      where: {
        tenantId,
        lessonDate: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        id: true,
        title: true,
        startTime: true,
        status: true,
        group: { select: { name: true, gradeLevel: true } },
        _count: { select: { attendance: true } },
      },
      orderBy: { startTime: "asc" },
      take: 10,
    }),
    prisma.attendance.groupBy({
      by: ["status"],
      where: {
        tenantId,
        scannedAt: { gte: startOfDay, lte: endOfDay },
      },
      _count: { _all: true },
    }),
    prisma.payment.aggregate({
      where: { tenantId },
      _sum: { amountPaid: true, remainingAmount: true },
    }),
    prisma.payment.count({
      where: {
        tenantId,
        billingMonth: month,
        status: { in: ["UNPAID", "PARTIAL"] },
      },
    }),
    prisma.attendance.findMany({
      where: { tenantId },
      orderBy: { scannedAt: "desc" },
      take: 5,
      select: {
        id: true,
        scannedAt: true,
        student: { select: { fullName: true } },
        lesson: { select: { title: true } },
      },
    }),
    prisma.payment.findMany({
      where: { tenantId },
      orderBy: { paidAt: "desc" },
      take: 5,
      select: {
        id: true,
        amountPaid: true,
        receiptNumber: true,
        paidAt: true,
        student: { select: { fullName: true } },
      },
    }),
    getAnnouncementsForTeacher(auth),
  ]);

  let totalStudents = 0;
  let activeStudents = 0;
  for (const row of studentStatusGroups) {
    totalStudents += row._count._all;
    if (row.status === "ACTIVE") activeStudents = row._count._all;
  }

  let todayPresent = 0;
  let todayAbsent = 0;
  for (const row of todayAttendanceGroups) {
    if (row.status === "PRESENT" || row.status === "LATE") {
      todayPresent += row._count._all;
    } else if (row.status === "ABSENT") {
      todayAbsent += row._count._all;
    }
  }

  const recentActivities = [
    ...recentAttendance.map((a) => ({
      id: `att-${a.id}`,
      type: "ATTENDANCE" as const,
      title: `حضور ${a.student.fullName}`,
      subtitle: a.lesson.title,
      timestamp: a.scannedAt.toISOString(),
    })),
    ...recentPayments.map((p) => ({
      id: `pay-${p.id}`,
      type: "PAYMENT" as const,
      title: `دفع ${p.amountPaid} ج.م من ${p.student.fullName}`,
      subtitle: `إيصال ${p.receiptNumber}`,
      timestamp: p.paidAt.toISOString(),
    })),
  ]
    .sort((a, b) => (b.timestamp > a.timestamp ? 1 : -1))
    .slice(0, 6);

  const sub = auth.teacher.subscription;

  return {
    teacher: {
      id: auth.teacher.id,
      status: auth.teacher.status,
      tenantStatus: auth.teacher.tenantStatus,
      profile: auth.teacher.profile
        ? {
            fullName: auth.teacher.profile.fullName,
            centerName: auth.teacher.profile.centerName,
          }
        : null,
      subscription: sub
        ? {
            id: sub.id,
            packageCode: sub.packageCode,
            packageNameAr: sub.packageNameAr,
            status: sub.status,
            startsAt: sub.startsAt.toISOString(),
            expiresAt: sub.expiresAt.toISOString(),
            isTrial: sub.isTrial,
            isFreeFounder: sub.isFreeFounder,
            trialDaysLeft: sub.trialDaysLeft,
          }
        : null,
    },
    stats: {
      totalStudents,
      activeStudents,
      totalGroups,
      todayLessonsCount: todayLessons.length,
      todayPresent,
      todayAbsent,
      totalCollectedEgp: paymentsAgg._sum.amountPaid ?? 0,
      totalOutstandingEgp: paymentsAgg._sum.remainingAmount ?? 0,
      unpaidPaymentsCount: unpaidCount,
    },
    todayLessons,
    recentActivities,
    announcements: announcements.slice(0, 2).map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      priceEgp: a.priceEgp,
      ctaLabel: a.ctaLabel,
      imageUrl: a.imageUrl,
    })),
  };
}
