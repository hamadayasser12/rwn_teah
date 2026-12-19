import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { packageUpdateSchema } from "@/lib/validations";
import { getClientIp } from "@/lib/rate-limit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const ip = getClientIp(request);

  try {
    const body = await request.json();
    const parsed = packageUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات الباقة غير صحيحة" },
        { status: 400 }
      );
    }

    const existing = await prisma.package.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "الباقة مش موجودة" }, { status: 404 });
    }

    const data = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const pkg = await tx.package.update({
        where: { id },
        data: {
          nameAr: data.nameAr ?? existing.nameAr,
          descriptionAr:
            data.descriptionAr !== undefined
              ? data.descriptionAr
              : existing.descriptionAr,
          priceEgp: data.priceEgp,
          durationDays: data.durationDays,
          maxDevices: data.maxDevices,
          maxStudents: data.maxStudents,
          isActive: data.isActive ?? existing.isActive,
        },
      });

      if (data.featureKeys) {
        const allFeatures = await tx.feature.findMany();
        for (const f of allFeatures) {
          const enabled = data.featureKeys.includes(f.key);
          await tx.packageFeature.upsert({
            where: {
              packageId_featureId: {
                packageId: pkg.id,
                featureId: f.id,
              },
            },
            update: { enabled },
            create: {
              packageId: pkg.id,
              featureId: f.id,
              enabled,
            },
          });
        }
      }

      return tx.package.findUnique({
        where: { id: pkg.id },
        include: {
          packageFeatures: { include: { feature: true } },
        },
      });
    });

    await logAudit({
      actorUserId: guard.auth.user.id,
      action: "ADMIN_UPDATED_PACKAGE",
      entityType: "Package",
      entityId: id,
      ipAddress: ip,
      details: {
        code: existing.code,
        priceEgp: data.priceEgp,
        maxDevices: data.maxDevices,
        maxStudents: data.maxStudents,
      },
    });

    return NextResponse.json({
      ok: true,
      package: updated,
      message: "تم تحديث إعدادات الباقة بنجاح",
    });
  } catch (error) {
    console.error("[admin/packages/[id] PATCH]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء تعديل الباقة" },
      { status: 500 }
    );
  }
}
