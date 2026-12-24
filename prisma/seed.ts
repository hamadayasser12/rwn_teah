import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, PackageCode, UserRole } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaNeon } from "@prisma/adapter-neon";

function resolveSeedDbUrl(): string {
  const suffixes = [
    "DIRECT_URL",
    "DATABASE_URL_UNPOOLED",
    "POSTGRES_URL_NON_POOLING",
    "DATABASE_URL",
    "POSTGRES_PRISMA_URL",
    "POSTGRES_URL",
  ];
  const isUsable = (val: string | undefined): val is string => {
    if (!val || !val.trim()) return false;
    const v = val.trim();
    if (!v.startsWith("postgres://") && !v.startsWith("postgresql://")) return false;
    if (process.env.VERCEL === "1" && (v.includes("localhost") || v.includes("127.0.0.1"))) {
      return false;
    }
    return true;
  };
  for (const name of suffixes) {
    if (isUsable(process.env[name])) return process.env[name]!.trim();
  }
  const keys = Object.keys(process.env);
  for (const suffix of suffixes) {
    const k = keys.find((key) => key.endsWith(`_${suffix}`) && isUsable(process.env[key]));
    if (k) return process.env[k]!.trim();
  }
  return "postgresql://postgres:postgres@localhost:5432/rwn_teacher_os";
}

function createSeedPrisma() {
  const connectionString = resolveSeedDbUrl();

  const isNeon = connectionString.includes("neon.tech");
  if (isNeon) {
    const adapter = new PrismaNeon({ connectionString });
    return new PrismaClient({ adapter });
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

const prisma = createSeedPrisma();

const FEATURES = [
  {
    key: "students_management",
    nameAr: "إدارة الطلاب",
    descriptionAr: "إضافة وتعديل وأرشفة الطلاب وعرض ملف الطالب",
    isAddon: false,
    addonPriceEgp: null,
  },
  {
    key: "groups_lessons",
    nameAr: "المجموعات والحصص",
    descriptionAr: "تنظيم المجموعات والمواعيد وجدولة الحصص اليومية",
    isAddon: false,
    addonPriceEgp: null,
  },
  {
    key: "barcode_attendance",
    nameAr: "حضور بالباركود Code 128",
    descriptionAr: "تسجيل الحضور بماسح USB أو الكاميرا وطباعة كروت الباركود",
    isAddon: false,
    addonPriceEgp: null,
  },
  {
    key: "payments_receipts",
    nameAr: "المدفوعات والإيصالات",
    descriptionAr: "تسجيل الدفع الكلي والجزئي ومتابعة المتأخرات وطباعة الإيصالات",
    isAddon: false,
    addonPriceEgp: null,
  },
  {
    key: "exams_grading",
    nameAr: "الامتحانات والدرجات",
    descriptionAr: "تسجيل درجات الامتحانات وحساب النسب والترتيب",
    isAddon: false,
    addonPriceEgp: null,
  },
  {
    key: "excel_import_export",
    nameAr: "استيراد وتصدير Excel",
    descriptionAr: "استيراد الطلاب وتصدير التقارير لملفات Excel",
    isAddon: false,
    addonPriceEgp: null,
  },
  {
    key: "pdf_reports",
    nameAr: "تقارير PDF احترافية",
    descriptionAr: "إنشاء وطباعة تقارير الحضور والمدفوعات والامتحانات",
    isAddon: false,
    addonPriceEgp: null,
  },
  {
    key: "desktop_offline_sync",
    nameAr: "تطبيق ويندوز والعمل أوفلاين",
    descriptionAr: "تشغيل التطبيق على ويندوز بدون إنترنت ومزامنة تلقائية",
    isAddon: false,
    addonPriceEgp: null,
  },
  {
    key: "online_exams_addon",
    nameAr: "الامتحانات الإلكترونية",
    descriptionAr: "إنشاء امتحانات أونلاين للطلاب وتصحيح تلقائي ومتابعة المستوى",
    isAddon: true,
    addonPriceEgp: 299,
  },
  {
    key: "whatsapp_alerts_addon",
    nameAr: "إشعارات واتساب تلقائية لأولياء الأمور",
    descriptionAr: "إرسال رسائل تلقائية لولي الأمر بالحضور والغياب والدرجات والمدفوعات",
    isAddon: true,
    addonPriceEgp: 250,
  },
  {
    key: "parent_portal_addon",
    nameAr: "بوابة ولي الأمر والطالب",
    descriptionAr: "بوابة مخصصة لولي الأمر والطالب لمتابعة الحضور والدرجات والمدفوعات بالكود",
    isAddon: true,
    addonPriceEgp: 200,
  },
];

const PACKAGES: Array<{
  code: PackageCode;
  nameAr: string;
  descriptionAr: string;
  priceEgp: number;
  durationDays: number;
  maxDevices: number;
  maxStudents: number;
  sortOrder: number;
  features: string[];
}> = [
  {
    code: PackageCode.STARTER,
    nameAr: "باقة البداية",
    descriptionAr: "بداية سريعة وبسيطة لتنظيم شغلك اليومي بسهولة",
    priceEgp: 300,
    durationDays: 30,
    maxDevices: 1,
    maxStudents: 100,
    sortOrder: 1,
    features: ["students_management", "groups_lessons", "payments_receipts"],
  },
  {
    code: PackageCode.BASIC,
    nameAr: "الباقة الأساسية",
    descriptionAr: "الأكثر اختياراً — إدارة كاملة للسنتر بالباركود والامتحانات",
    priceEgp: 500,
    durationDays: 30,
    maxDevices: 2,
    maxStudents: 350,
    sortOrder: 2,
    features: [
      "students_management",
      "groups_lessons",
      "barcode_attendance",
      "payments_receipts",
      "exams_grading",
      "excel_import_export",
    ],
  },
  {
    code: PackageCode.PRO,
    nameAr: "باقة المحترفين",
    descriptionAr: "إمكانيات متقدمة وتقارير PDF وتطبيق ويندوز أوفلاين",
    priceEgp: 850,
    durationDays: 30,
    maxDevices: 4,
    maxStudents: 1000,
    sortOrder: 3,
    features: [
      "students_management",
      "groups_lessons",
      "barcode_attendance",
      "payments_receipts",
      "exams_grading",
      "excel_import_export",
      "pdf_reports",
      "desktop_offline_sync",
    ],
  },
  {
    code: PackageCode.PREMIUM,
    nameAr: "الباقة المميزة",
    descriptionAr: "كل المميزات والإضافات الحديثة مفتوحة في مكان واحد",
    priceEgp: 1400,
    durationDays: 30,
    maxDevices: 10,
    maxStudents: 5000,
    sortOrder: 4,
    features: [
      "students_management",
      "groups_lessons",
      "barcode_attendance",
      "payments_receipts",
      "exams_grading",
      "excel_import_export",
      "pdf_reports",
      "desktop_offline_sync",
      "online_exams_addon",
      "whatsapp_alerts_addon",
      "parent_portal_addon",
    ],
  },
  {
    code: PackageCode.CUSTOM,
    nameAr: "باقة مخصصة",
    descriptionAr: "باقة مرنة يتم ضبطها حسب احتياج السنتر أو الأكاديمية",
    priceEgp: 0,
    durationDays: 30,
    maxDevices: 5,
    maxStudents: 2000,
    sortOrder: 5,
    features: [
      "students_management",
      "groups_lessons",
      "barcode_attendance",
      "payments_receipts",
      "exams_grading",
      "excel_import_export",
      "pdf_reports",
      "desktop_offline_sync",
    ],
  },
];

async function main() {
  console.log("Seeding RWN Teacher OS database...");

  // 1. Seed Features
  const featureMap = new Map<string, string>();
  for (const f of FEATURES) {
    const record = await prisma.feature.upsert({
      where: { key: f.key },
      update: {
        nameAr: f.nameAr,
        descriptionAr: f.descriptionAr,
        isAddon: f.isAddon,
        addonPriceEgp: f.addonPriceEgp,
      },
      create: f,
    });
    featureMap.set(f.key, record.id);
  }

  // 2. Seed Packages & PackageFeatures
  for (const pkg of PACKAGES) {
    const record = await prisma.package.upsert({
      where: { code: pkg.code },
      update: {
        nameAr: pkg.nameAr,
        descriptionAr: pkg.descriptionAr,
        sortOrder: pkg.sortOrder,
      },
      create: {
        code: pkg.code,
        nameAr: pkg.nameAr,
        descriptionAr: pkg.descriptionAr,
        priceEgp: pkg.priceEgp,
        durationDays: pkg.durationDays,
        maxDevices: pkg.maxDevices,
        maxStudents: pkg.maxStudents,
        sortOrder: pkg.sortOrder,
        isActive: true,
      },
    });

    for (const [key, featureId] of featureMap.entries()) {
      const enabled = pkg.features.includes(key);
      await prisma.packageFeature.upsert({
        where: {
          packageId_featureId: {
            packageId: record.id,
            featureId,
          },
        },
        update: {},
        create: {
          packageId: record.id,
          featureId,
          enabled,
        },
      });
    }
  }

  // 2.5 Upgrade existing 3-day trial subscriptions (within first 100 teachers) to permanent FREE_FOUNDER
  try {
    const basicPkg = await prisma.package.findUnique({ where: { code: "BASIC" } });
    if (basicPkg) {
      const legacyTrials = await prisma.subscription.findMany({
        where: { notes: "TRIAL_3_DAYS" },
        orderBy: { createdAt: "asc" },
        take: 100,
      });
      if (legacyTrials.length > 0) {
        const forever = new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000);
        for (const sub of legacyTrials) {
          await prisma.subscription.update({
            where: { id: sub.id },
            data: {
              packageId: basicPkg.id,
              status: "ACTIVE",
              priceEgp: 0,
              expiresAt: forever,
              maxDevices: Math.max(3, basicPkg.maxDevices),
              maxStudents: Math.max(5000, basicPkg.maxStudents),
              notes: "FREE_FOUNDER",
            },
          });
          await prisma.license.updateMany({
            where: { subscriptionId: sub.id },
            data: { status: "ACTIVE", expiresAt: forever, maxDevices: Math.max(3, basicPkg.maxDevices) },
          });
        }
        console.log(`Upgraded ${legacyTrials.length} trial subscriptions to permanent FREE_FOUNDER.`);
      }
    }
  } catch (err) {
    console.warn("[seed] Skipped trial->founder upgrade:", err);
  }

  // 3. Seed Super Admin
  // On Vercel / production we NEVER create an admin with the public default password.
  const isDeployed = process.env.VERCEL === "1" || process.env.NODE_ENV === "production";
  const envPassword = process.env.SUPER_ADMIN_PASSWORD?.trim();

  if (isDeployed && (!envPassword || envPassword.length < 10)) {
    console.warn(
      "[seed] SUPER_ADMIN_PASSWORD is missing or shorter than 10 characters — " +
        "skipping Super Admin creation. Add SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD " +
        "in Vercel → Settings → Environment Variables, then redeploy."
    );
    console.log("Seed completed (packages & features only).");
    return;
  }

  const adminEmail = (process.env.SUPER_ADMIN_EMAIL || "admin@rwntech.com").toLowerCase().trim();
  const adminPassword = envPassword || "ChangeMe@RWN2026!";
  const adminName = process.env.SUPER_ADMIN_NAME || "إدارة RWN Tech";
  const adminPhone = process.env.SUPER_ADMIN_PHONE || "01000000000";

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.user.create({
      data: {
        email: adminEmail,
        phone: adminPhone,
        fullName: adminName,
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        isActive: true,
      },
    });
    console.log(`Created RWN Tech Super Admin: ${adminEmail}`);
  } else {
    console.log(`RWN Tech Super Admin already exists: ${adminEmail}`);
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
