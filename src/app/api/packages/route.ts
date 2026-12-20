import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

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

    return NextResponse.json({
      packages: packages.map((pkg) => ({
        id: pkg.id,
        code: pkg.code,
        nameAr: pkg.nameAr,
        descriptionAr: pkg.descriptionAr,
        priceEgp: pkg.priceEgp,
        durationDays: pkg.durationDays,
        maxDevices: pkg.maxDevices,
        maxStudents: pkg.maxStudents,
        features: pkg.packageFeatures.map((pf) => ({
          key: pf.feature.key,
          nameAr: pf.feature.nameAr,
        })),
      })),
    });
  } catch (error) {
    console.error("[packages GET]", error);
    return NextResponse.json({ packages: [] }, { status: 200 });
  }
}
