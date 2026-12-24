import prisma from "@/lib/prisma";

/** RWN Tech launch offer: the first 100 teachers get the BASIC package free, permanently. */
export const FOUNDER_LIMIT = 100;
export const FOUNDER_NOTE = "FREE_FOUNDER";
/** "Permanent" free subscription horizon (100 years). */
export const FOUNDER_DURATION_MS = 100 * 365 * 24 * 60 * 60 * 1000;

export async function getFounderStats(): Promise<{
  limit: number;
  used: number;
  remaining: number;
}> {
  try {
    const used = await prisma.teacher.count();
    return {
      limit: FOUNDER_LIMIT,
      used,
      remaining: Math.max(0, FOUNDER_LIMIT - used),
    };
  } catch {
    return { limit: FOUNDER_LIMIT, used: 0, remaining: FOUNDER_LIMIT };
  }
}
