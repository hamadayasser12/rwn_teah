import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { reserveSequentialStudentCodes } from "@/lib/student-code";

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "اختار ملف Excel الأول" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return NextResponse.json({ error: "ملف Excel فاضي" }, { status: 400 });
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[firstSheetName]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "مفيش بيانات طلاب في الملف" }, { status: 400 });
    }

    const maxStudents = guard.auth.teacher.subscription?.maxStudents ?? 200;
    const existingCount = await prisma.student.count({
      where: { tenantId, deletedAt: null, status: { not: "ARCHIVED" } },
    });

    const groups = await prisma.group.findMany({
      where: { tenantId },
      select: { id: true, name: true },
    });
    const groupByName = new Map(
      groups.map((g) => [g.name.trim().toLowerCase(), g.id])
    );

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    const reservedCodes = await reserveSequentialStudentCodes(tenantId, rows.length);
    let codeCursor = 0;

    for (let idx = 0; idx < rows.length; idx++) {
      if (existingCount + imported >= maxStudents) {
        errors.push(`تم إيقاف الاستيراد عند الحد الأقصى للباقة (${maxStudents} طالب)`);
        break;
      }

      const r = rows[idx];
      const fullName = String(
        r["الاسم"] ?? r["اسم الطالب"] ?? r["fullName"] ?? r["Name"] ?? ""
      ).trim();
      const phone = String(
        r["الموبايل"] ?? r["رقم الموبايل"] ?? r["phone"] ?? r["Phone"] ?? ""
      ).trim();
      const guardianPhone = String(
        r["موبايل ولي الأمر"] ??
          r["ولي الأمر"] ??
          r["guardianPhone"] ??
          r["GuardianPhone"] ??
          phone
      ).trim();
      const gradeLevel = String(
        r["الصف الدراسي"] ?? r["الصف"] ?? r["gradeLevel"] ?? r["Grade"] ?? "غير محدد"
      ).trim();
      const groupName = String(
        r["المجموعة"] ?? r["group"] ?? r["Group"] ?? ""
      ).trim();

      if (!fullName || !phone) {
        skipped++;
        continue;
      }

      const groupId = groupName
        ? groupByName.get(groupName.toLowerCase()) ?? null
        : null;

      await prisma.student.create({
        data: {
          tenantId,
          fullName,
          phone,
          guardianPhone: guardianPhone || phone,
          gradeLevel: gradeLevel || "غير محدد",
          groupId,
          status: "ACTIVE",
          barcode: reservedCodes[codeCursor++] || String(201 + codeCursor),
        },
      });
      imported++;
    }

    return NextResponse.json({
      ok: true,
      imported,
      skipped,
      errors,
      message: `تم استيراد ${imported} طالب بنجاح${skipped > 0 ? ` وتخطي ${skipped} صف ناقص` : ""}`,
    });
  } catch (error) {
    console.error("[students/import POST]", error);
    return NextResponse.json(
      { error: "تعذر قراءة ملف Excel، اتأكد من صيغة الملف (.xlsx أو .xls)" },
      { status: 400 }
    );
  }
}
