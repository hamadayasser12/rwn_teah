import prisma from "@/lib/prisma";

const STARTING_STUDENT_CODE = 200; // First student gets 201, then 202, 203...

/**
 * Computes the next clean sequential numeric student code (201, 202, 203, ...)
 * scoped strictly to the given tenant.
 */
export async function getNextSequentialStudentCode(
  tenantId: string,
  startFrom = STARTING_STUDENT_CODE
): Promise<string> {
  const existing = await prisma.student.findMany({
    where: { tenantId },
    select: { barcode: true },
  });

  let maxNum = startFrom;
  const used = new Set<string>();

  for (const row of existing) {
    const code = row.barcode.trim();
    used.add(code);
    if (/^\d+$/.test(code)) {
      const n = Number.parseInt(code, 10);
      if (Number.isSafeInteger(n) && n >= startFrom && n < 9_999_999 && n > maxNum) {
        maxNum = n;
      }
    }
  }

  let candidate = maxNum + 1;
  while (used.has(String(candidate))) {
    candidate += 1;
  }
  return String(candidate);
}

/**
 * Reserves `count` sequential numeric codes (e.g. ["201", "202", "203"]) for bulk imports.
 */
export async function reserveSequentialStudentCodes(
  tenantId: string,
  count: number,
  startFrom = STARTING_STUDENT_CODE
): Promise<string[]> {
  if (count <= 0) return [];
  const existing = await prisma.student.findMany({
    where: { tenantId },
    select: { barcode: true },
  });

  let maxNum = startFrom;
  const used = new Set<string>();

  for (const row of existing) {
    const code = row.barcode.trim();
    used.add(code);
    if (/^\d+$/.test(code)) {
      const n = Number.parseInt(code, 10);
      if (Number.isSafeInteger(n) && n >= startFrom && n < 9_999_999 && n > maxNum) {
        maxNum = n;
      }
    }
  }

  const codes: string[] = [];
  let candidate = maxNum + 1;
  while (codes.length < count) {
    const s = String(candidate);
    if (!used.has(s)) {
      codes.push(s);
      used.add(s);
    }
    candidate += 1;
  }
  return codes;
}

/**
 * Normalizes Arabic names for fair student verification on exam start
 * (handles alef/hamza/taa-marbuta/alef-maksura and extra spaces).
 */
export function normalizeArabicName(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "") // remove tashkeel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ");
}

/**
 * Returns true if the student's entered name reasonably matches their registered full name
 * (exact match or first name + at least one matching token, preventing someone else from using another student's code).
 */
export function doesStudentNameMatch(enteredName: string, registeredFullName: string): boolean {
  const a = normalizeArabicName(enteredName);
  const b = normalizeArabicName(registeredFullName);
  if (!a || !b) return false;
  if (a === b || b.includes(a) || a.includes(b)) return true;

  const aTokens = a.split(" ").filter((t) => t.length >= 2);
  const bTokens = b.split(" ").filter((t) => t.length >= 2);
  if (aTokens.length === 0 || bTokens.length === 0) return false;

  // First name must match and at least 50% of entered tokens must appear in registered name
  if (aTokens[0] !== bTokens[0]) return false;
  const matched = aTokens.filter((t) => bTokens.includes(t)).length;
  return matched >= Math.min(aTokens.length, 2);
}
