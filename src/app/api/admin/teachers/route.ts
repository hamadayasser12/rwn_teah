import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import type { TeacherStatus } from "@/generated/prisma/client";

export async function GET(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const status = searchParams.get("status");

  const where: Record<string, unknown> = {};
  if (
    status &&
    ["PENDING_APPROVAL", "APPROVED", "REJECTED", "NEEDS_INFORMATION", "SUSPENDED"].includes(
      status
    )
  ) {
    where.status = status as TeacherStatus;
  }

  if (q) {
    where.profile = {
      OR: [
        { fullName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { centerName: { contains: q, mode: "insensitive" } },
        { subject: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
      ],
    };
  }

  const [teachers, packages] = await Promise.all([
    prisma.teacher.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        profile: true,
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            isActive: true,
            lastLoginAt: true,
          },
        },
        tenant: {
          include: {
            _count: {
              select: {
                students: true,
                groups: true,
                lessons: true,
              },
            },
          },
        },
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { package: true },
        },
        devices: {
          orderBy: { lastSeenAt: "desc" },
        },
        licenses: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    }),
    prisma.package.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return NextResponse.json({ teachers, packages });
}
