import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const students = await prisma.student.findMany({
    where: { tenantId: guard.auth.tenantId, deletedAt: null },
    orderBy: { fullName: "asc" },
    include: { group: { select: { name: true } } },
  });

  const rows = students.map((s) => ({
    "الاسم": s.fullName,
    "الباركود": s.barcode,
    "الموبايل": s.phone,
    "موبايل ولي الأمر": s.guardianPhone,
    "الصف الدراسي": s.gradeLevel,
    "المجموعة": s.group?.name || "بدون مجموعة",
    "الحالة": s.status === "ACTIVE" ? "نشط" : s.status === "ARCHIVED" ? "مؤرشف" : "موقوف",
    "تاريخ التسجيل": s.enrolledAt.toISOString().slice(0, 10),
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "الطلاب");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="rwn-students-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
