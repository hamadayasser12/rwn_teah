import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getFounderStats } from "@/lib/founder";

const PUBLIC_PACKAGE_DESCRIPTIONS: Record<string, string> = {
  STARTER: "بداية سريعة وبسيطة لتنظيم شغلك اليومي بسهولة",
  BASIC: "الأكثر اختياراً — إدارة كاملة للسنتر بالباركود والامتحانات",
  PRO: "إمكانيات متقدمة وتقارير PDF وتطبيق ويندوز أوفلاين",
  PREMIUM: "كل المميزات والإضافات الحديثة مفتوحة في مكان واحد",
};

export async function GET() {
  try {
    const [packages, founderOffer] = await Promise.all([
      prisma.package.findMany({
        where: { isActive: true, code: { not: "CUSTOM" } },
        orderBy: { sortOrder: "asc" },
        include: {
          packageFeatures: {
            where: { enabled: true },
            include: { feature: true },
          },
        },
      }),
      getFounderStats(),
    ]);

    // Public catalog intentionally hides prices, student limits, and device quotas
    // during the "Free Forever for the First 100 Teachers" launch campaign
    return NextResponse.json(
      {
        founderOffer,
        packages: packages.map((pkg) => ({
          id: pkg.id,
          code: pkg.code,
          nameAr: pkg.nameAr,
          descriptionAr: PUBLIC_PACKAGE_DESCRIPTIONS[pkg.code] ?? null,
          features: pkg.packageFeatures.map((pf) => ({
            key: pf.feature.key,
            nameAr: pf.feature.nameAr,
          })),
        })),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("[packages GET]", error);
    return NextResponse.json(
      {
        founderOffer: { limit: 100, used: 0, remaining: 100 },
        packages: [],
      },
      { status: 200 }
    );
  }
}
