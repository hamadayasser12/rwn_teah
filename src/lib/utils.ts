import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import crypto from "crypto";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatArNumber(value: number | string | null | undefined): string {
  const num = typeof value === "string" ? Number(value) : Number(value ?? 0);
  if (Number.isNaN(num)) return "٠";
  return new Intl.NumberFormat("ar-EG").format(num);
}

export function formatEgp(value: number | string | null | undefined): string {
  const num = typeof value === "string" ? Number(value) : Number(value ?? 0);
  if (Number.isNaN(num)) return "٠ ج.م";
  return `${new Intl.NumberFormat("ar-EG").format(num)} ج.م`;
}

export function formatArDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function formatArDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function generateStudentBarcode(): string {
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `RWN-${rand}`;
}

export function generateReceiptNumber(): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = crypto.randomInt(100000, 999999);
  return `RCP-${ym}-${rand}`;
}

export function generateLicenseKey(): string {
  const parts = Array.from({ length: 4 }, () =>
    crypto.randomBytes(2).toString("hex").toUpperCase()
  );
  return `RWN-${parts.join("-")}`;
}

export function generateTenantSlug(centerName: string): string {
  const ascii = centerName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  const suffix = crypto.randomBytes(4).toString("hex");
  return ascii ? `${ascii}-${suffix}` : `center-${suffix}`;
}

export function currentBillingMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export const EGYPT_GOVERNORATES = [
  "القاهرة",
  "الجيزة",
  "الإسكندرية",
  "الدقهلية",
  "الشرقية",
  "القليوبية",
  "الغربية",
  "المنوفية",
  "البحيرة",
  "كفر الشيخ",
  "دمياط",
  "بورسعيد",
  "الإسماعيلية",
  "السويس",
  "الفيوم",
  "بني سويف",
  "المنيا",
  "أسيوط",
  "سوهاج",
  "قنا",
  "الأقصر",
  "أسوان",
  "البحر الأحمر",
  "الوادي الجديد",
  "مطروح",
  "شمال سيناء",
  "جنوب سيناء",
] as const;

export const EDUCATIONAL_STAGES = [
  "المرحلة الابتدائية",
  "المرحلة الإعدادية",
  "المرحلة الثانوية",
  "الثانوية العامة والأزهرية",
  "التعليم الجامعي",
  "لغات و IG / American",
  "كورسات ومهارات",
] as const;

export const SUBJECTS = [
  "اللغة العربية",
  "اللغة الإنجليزية",
  "الرياضيات",
  "الفيزياء",
  "الكيمياء",
  "الأحياء",
  "الجيولوجيا",
  "العلوم",
  "الدراسات الاجتماعية",
  "التاريخ",
  "الجغرافيا",
  "الفلسفة والمنطق",
  "علم النفس والاجتماع",
  "اللغة الفرنسية",
  "اللغة الألمانية",
  "الحاسب الآلي والبرمجة",
  "مواد أخرى",
] as const;

export const TEACHER_STATUS_LABELS: Record<string, string> = {
  PENDING_APPROVAL: "في انتظار المراجعة",
  APPROVED: "مقبول ومفعل",
  REJECTED: "مرفوض",
  NEEDS_INFORMATION: "مطلوب بيانات إضافية",
  SUSPENDED: "موقوف مؤقتاً",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "كاش",
  VODAFONE_CASH: "فودافون كاش",
  INSTAPAY: "إنستا باي",
  BANK_TRANSFER: "تحويل بنكي",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PAID: "مدفوع بالكامل",
  PARTIAL: "دفع جزئي",
  UNPAID: "غير مدفوع",
};

export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  PRESENT: "حاضر",
  ABSENT: "غائب",
  LATE: "متأخر",
  EXCUSED: "بعذر",
};

export const AUDIENCE_LABELS: Record<string, string> = {
  ALL_TEACHERS: "كل المدرسين",
  SELECTED_TEACHERS: "مدرسين محددين",
  BASIC_TEACHERS: "مدرسين الباقة الأساسية (BASIC)",
  PRO_TEACHERS: "مدرسين باقة المحترفين (PRO)",
  PREMIUM_TEACHERS: "مدرسين الباقة المميزة (PREMIUM)",
  WITHOUT_ADDON: "المدرسين اللي معندهمش ميزة معينة",
};
