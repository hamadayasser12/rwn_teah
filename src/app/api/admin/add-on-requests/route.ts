import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";

export async function GET(request: Request) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const requests = await prisma.addOnRequest.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      teacher: {
        include: {
          profile: {
            select: { fullName: true, phone: true, email: true, centerName: true },
          },
        },
      },
      announcement: {
        select: { id: true, title: true, priceEgp: true, targetAddonKey: true },
      },
    },
  });

  return NextResponse.json({ requests });
}
