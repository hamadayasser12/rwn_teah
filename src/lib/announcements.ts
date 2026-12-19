import prisma from "@/lib/prisma";
import type { ApprovedTeacherAuth } from "@/lib/auth";
import type { Announcement } from "@/generated/prisma/client";

export function isAnnouncementTargetedToTeacher(
  announcement: Announcement,
  auth: ApprovedTeacherAuth
): boolean {
  const now = new Date();

  // Handle published or due scheduled announcements
  const isLive =
    announcement.status === "PUBLISHED" ||
    (announcement.status === "SCHEDULED" &&
      announcement.scheduledFor !== null &&
      announcement.scheduledFor <= now);

  if (!isLive) return false;
  if (announcement.expiresAt && announcement.expiresAt <= now) return false;

  const pkgCode = auth.teacher.subscription?.packageCode;
  const enabledFeatures = auth.teacher.subscription?.enabledFeatures ?? [];

  switch (announcement.targetAudience) {
    case "ALL_TEACHERS":
      return true;
    case "SELECTED_TEACHERS": {
      const ids = Array.isArray(announcement.targetTeacherIds)
        ? (announcement.targetTeacherIds as string[])
        : [];
      return ids.includes(auth.teacher.id);
    }
    case "BASIC_TEACHERS":
      return pkgCode === "BASIC";
    case "PRO_TEACHERS":
      return pkgCode === "PRO";
    case "PREMIUM_TEACHERS":
      return pkgCode === "PREMIUM";
    case "WITHOUT_ADDON": {
      if (!announcement.targetAddonKey) return true;
      return !enabledFeatures.includes(announcement.targetAddonKey);
    }
    default:
      return false;
  }
}

export async function getAnnouncementsForTeacher(auth: ApprovedTeacherAuth) {
  const now = new Date();
  const candidates = await prisma.announcement.findMany({
    where: {
      OR: [
        { status: "PUBLISHED" },
        { status: "SCHEDULED", scheduledFor: { lte: now } },
      ],
      AND: [
        {
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      ],
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    include: {
      views: {
        where: { teacherId: auth.teacher.id },
        take: 1,
      },
      addOnRequests: {
        where: { teacherId: auth.teacher.id },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  return candidates.filter((a) => isAnnouncementTargetedToTeacher(a, auth));
}
