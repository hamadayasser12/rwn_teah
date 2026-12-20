import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { getAnnouncementsForTeacher } from "@/lib/announcements";
import { currentBillingMonth } from "@/lib/utils";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const month = currentBillingMonth();

  const [
    totalStudents,
    activeStudents,
    totalGroups,
    todayLessons,
    todayPresent,
    todayAbsent,
    paymentsAgg,
    unpaidCount,
    recentAttendance,
    recentPayments,
    announcements,
  ] = await Promise.all([
    prisma.student.count({ where: { tenantId, deletedAt: null } }),
    prisma.student.count({ where: { tenantId, status: "ACTIVE", deletedAt: null } }),
    prisma.group.count({ where: { tenantId, isActive: true } }),
    prisma.lesson.findMany({
      where: {
        tenantId,
        lessonDate: { gte: startOfDay, lte: endOfDay },
      },
      include: {
        group: { select: { name: true, gradeLevel: true } },
        _count: { select: { attendance: true } },
      },
      orderBy: { startTime: "asc" },
    }),
    prisma.attendance.count({
      where: {
        tenantId,
        scannedAt: { gte: startOfDay, lte: endOfDay },
        status: { in: ["PRESENT", "LATE"] },
      },
    }),
    prisma.attendance.count({
      where: {
        tenantId,
        scannedAt: { gte: startOfDay, lte: endOfDay },
        status: "ABSENT",
      },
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
      take: 6,
      include: {
        student: { select: { fullName: true, barcode: true } },
        lesson: { select: { title: true } },
      },
    }),
    prisma.payment.findMany({
      where: { tenantId },
      orderBy: { paidAt: "desc" },
      take: 6,
      include: {
        student: { select: { fullName: true } },
      },
    }),
    getAnnouncementsForTeacher(guard.auth),
  ]);

  // Also count active students in groups with monthlyFee > 0 who haven't paid for current month
  const paidStudentIds = await prisma.payment.findMany({
    where: { tenantId, billingMonth: month, status: "PAID" },
    select: { studentId: true },
  });
  const paidSet = new Set(paidStudentIds.map((p) => p.studentId));
  const activeWithFees = await prisma.student.findMany({
    where: {
      tenantId,
      status: "ACTIVE",
      deletedAt: null,
      group: { monthlyFee: { gt: 0 } },
    },
    select: { id: true },
  });
  const unpaidThisMonth = activeWithFees.filter((s) => !paidSet.has(s.id)).length;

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
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8);

  const sub = guard.auth.teacher.subscription;
  const safeTeacher = {
    id: guard.auth.teacher.id,
    status: guard.auth.teacher.status,
    tenantStatus: guard.auth.teacher.tenantStatus,
    profile: guard.auth.teacher.profile,
    subscription: sub
      ? {
          id: sub.id,
          packageCode: sub.packageCode,
          packageNameAr: sub.packageNameAr,
          status: sub.status,
          startsAt: sub.startsAt,
          expiresAt: sub.expiresAt,
          isTrial: sub.isTrial,
          trialDaysLeft: sub.trialDaysLeft,
        }
      : null,
  };

  return NextResponse.json({
    teacher: safeTeacher,
    stats: {
      totalStudents,
      activeStudents,
      totalGroups,
      todayLessonsCount: todayLessons.length,
      todayPresent,
      todayAbsent,
      totalCollectedEgp: paymentsAgg._sum.amountPaid ?? 0,
      totalOutstandingEgp: paymentsAgg._sum.remainingAmount ?? 0,
      unpaidPaymentsCount: Math.max(unpaidCount, unpaidThisMonth),
    },
    todayLessons,
    recentActivities,
    announcements: announcements.slice(0, 3),
  });
}
