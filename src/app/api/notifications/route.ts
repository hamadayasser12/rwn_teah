import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth";

export async function GET(request: Request) {
  const guard = await requireAuthenticatedUser(request);
  if (!guard.ok) return guard.response;

  const notifications = await prisma.notification.findMany({
    where: { userId: guard.auth.user.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(request: Request) {
  const guard = await requireAuthenticatedUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => ({}));
  const id = body.id ? String(body.id) : null;

  if (id) {
    await prisma.notification.updateMany({
      where: { id, userId: guard.auth.user.id },
      data: { isRead: true, readAt: new Date() },
    });
  } else {
    await prisma.notification.updateMany({
      where: { userId: guard.auth.user.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }

  return NextResponse.json({ ok: true });
}
