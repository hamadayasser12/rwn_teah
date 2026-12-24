import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const rawEvent = typeof body.event === "string" ? body.event.toLowerCase() : "view";
  const event = rawEvent === "click" ? "click" : "view";

  const announcement = await prisma.announcement.findUnique({ where: { id } });
  if (!announcement) {
    return NextResponse.json({ error: "الإعلان مش موجود" }, { status: 404 });
  }

  const record = await prisma.announcementView.upsert({
    where: {
      announcementId_teacherId: {
        announcementId: id,
        teacherId: guard.auth.teacher.id,
      },
    },
    update:
      event === "click"
        ? { clickCount: { increment: 1 }, clickedAt: new Date() }
        : { viewCount: { increment: 1 } },
    create: {
      announcementId: id,
      teacherId: guard.auth.teacher.id,
      tenantId: guard.auth.tenantId,
      viewCount: 1,
      clickCount: event === "click" ? 1 : 0,
      clickedAt: event === "click" ? new Date() : null,
    },
  });

  return NextResponse.json({ ok: true, view: record });
}
