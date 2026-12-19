import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";

export async function GET(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const now = new Date();
  const activeSessionCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    totalTeachers,
    approvedTeachers,
    pendingTeachers,
    suspendedTeachers,
    rejectedTeachers,
    needsInfoTeachers,
    activeRecentlyCount,
    totalStudents,
    activeSubscriptions,
    expiredSubscriptions,
    revenueAgg,
    newRequests,
    pendingAddOnRequests,
    recentAuditLogs,
  ] = await Promise.all([
    prisma.teacher.count(),
    prisma.teacher.count({ where: { status: "APPROVED" } }),
    prisma.teacher.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.teacher.count({ where: { status: "SUSPENDED" } }),
    prisma.teacher.count({ where: { status: "REJECTED" } }),
    prisma.teacher.count({ where: { status: "NEEDS_INFORMATION" } }),
    prisma.user.count({
      where: {
        role: "TEACHER",
        isActive: true,
        lastLoginAt: { gte: activeSessionCutoff },
      },
    }),
    prisma.student.count({ where: { deletedAt: null } }),
    prisma.subscription.count({
      where: { status: "ACTIVE", expiresAt: { gt: now } },
    }),
    prisma.subscription.count({
      where: { OR: [{ status: "EXPIRED" }, { expiresAt: { lte: now } }] },
    }),
    prisma.subscription.aggregate({
      _sum: { priceEgp: true },
    }),
    prisma.teacherRegistrationRequest.findMany({
      where: { status: { in: ["PENDING_APPROVAL", "NEEDS_INFORMATION"] } },
      orderBy: { submittedAt: "desc" },
      take: 6,
      include: {
        teacher: {
          include: { profile: true },
        },
      },
    }),
    prisma.addOnRequest.count({ where: { status: "PENDING" } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        actor: { select: { fullName: true, email: true, role: true } },
      },
    }),
  ]);

  return NextResponse.json({
    stats: {
      totalTeachers,
      approvedTeachers,
      pendingTeachers,
      suspendedTeachers,
      rejectedTeachers,
      needsInfoTeachers,
      activeCurrently: activeRecentlyCount,
      totalStudents,
      activeSubscriptions,
      expiredSubscriptions,
      totalRevenueEgp: revenueAgg._sum.priceEgp ?? 0,
      pendingAddOnRequests,
    },
    newRequests,
    recentAuditLogs,
  });
}
