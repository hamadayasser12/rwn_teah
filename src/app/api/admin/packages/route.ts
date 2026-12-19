import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";

export async function GET(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const [packages, features] = await Promise.all([
    prisma.package.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        packageFeatures: {
          include: { feature: true },
        },
        _count: {
          select: {
            subscriptions: { where: { status: "ACTIVE" } },
          },
        },
      },
    }),
    prisma.feature.findMany({ orderBy: { key: "asc" } }),
  ]);

  return NextResponse.json({ packages, features });
}
