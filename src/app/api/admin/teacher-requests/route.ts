import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import type { RegistrationRequestStatus } from "@/generated/prisma/client";

export async function GET(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const q = searchParams.get("q")?.trim();

  const where: Record<string, unknown> = {};
  if (
    statusParam &&
    ["PENDING_APPROVAL", "APPROVED", "REJECTED", "NEEDS_INFORMATION"].includes(
      statusParam
    )
  ) {
    where.status = statusParam as RegistrationRequestStatus;
  }

  if (q) {
    where.teacher = {
      profile: {
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { centerName: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { subject: { contains: q, mode: "insensitive" } },
        ],
      },
    };
  }

  const [requests, packages] = await Promise.all([
    prisma.teacherRegistrationRequest.findMany({
      where,
      orderBy: { submittedAt: "desc" },
      include: {
        teacher: {
          include: {
            profile: true,
            user: { select: { id: true, email: true, phone: true, isActive: true } },
            subscriptions: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { package: true },
            },
          },
        },
        reviewedBy: { select: { fullName: true } },
      },
    }),
    prisma.package.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  return NextResponse.json({ requests, packages });
}
