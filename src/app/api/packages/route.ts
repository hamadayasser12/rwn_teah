import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

const PUBLIC_PACKAGE_DESCRIPTIONS: Record<string, string> = {
  STARTER: "بداية سريعة وبسيطة لتنظيم شغلك اليومي بسهولة",
  BASIC: "الأكثر اختياراً — إدارة كاملة للسنتر بالباركود والامتحانات",
  PRO: "إمكانيات متقدمة وتقارير PDF وتطبيق ويندوز أوفلاين",
  PREMIUM: "كل المميزات والإضافات الحديثة مفتوحة في مكان واحد",
};

export async function GET() {
  try {
    const packages = await prisma.package.findMany({
      where: { isActive: true, code: { not: "CUSTOM" } },
      orderBy: { sortOrder: "asc" },
      include: {
        packageFeatures: {
          where: { enabled: true },
          include: { feature: true },
        },
      },
    });

    // Public catalog shows pricing & features, hiding student/device quotas
    return NextResponse.json(
      {
        packages: packages.map((pkg) => ({
          id: pkg.id,
          code: pkg.code,
          nameAr: pkg.nameAr,
          descriptionAr: PUBLIC_PACKAGE_DESCRIPTIONS[pkg.code] ?? null,
          priceEgp: pkg.priceEgp,
          durationDays: pkg.durationDays,
          features: pkg.packageFeatures.map((pf) => ({
            key: pf.feature.key,
            nameAr: pf.feature.nameAr,
          })),
        })),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (error) {
    console.error("[packages GET]", error);
    return NextResponse.json({ packages: [] }, { status: 200 });
  }
}
