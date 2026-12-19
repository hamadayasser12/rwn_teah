import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { getAnnouncementsForTeacher } from "@/lib/announcements";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const [announcements, myRequests] = await Promise.all([
    getAnnouncementsForTeacher(guard.auth),
    prisma.addOnRequest.findMany({
      where: { tenantId: guard.auth.tenantId, teacherId: guard.auth.teacher.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json({ announcements, myRequests });
}
