import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import {
  ATTENDANCE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/utils";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "attendance";
  const format = searchParams.get("format") || "json";
  const groupId = searchParams.get("groupId");

  let title = "";
  let rows: Array<Record<string, string | number>> = [];
  let summary: Record<string, string | number> = {};

  if (type === "attendance") {
    title = "تقرير الحضور والغياب";
    const records = await prisma.attendance.findMany({
      where: { tenantId, ...(groupId && groupId !== "ALL" ? { groupId } : {}) },
      orderBy: { scannedAt: "desc" },
      take: 500,
      include: {
        student: { select: { fullName: true, barcode: true } },
        lesson: { select: { title: true, lessonDate: true } },
        group: { select: { name: true } },
      },
    });
    rows = records.map((r) => ({
      "الطالب": r.student.fullName,
      "الباركود": r.student.barcode,
      "المجموعة": r.group.name,
      "الحصة": r.lesson.title,
      "الحالة": ATTENDANCE_STATUS_LABELS[r.status] || r.status,
      "طريقة التسجيل": r.method,
      "التوقيت": r.scannedAt.toISOString().slice(0, 16).replace("T", " "),
    }));
    const present = records.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
    summary = {
      "إجمالي السجلات": records.length,
      "الحضور": present,
      "الغياب": records.filter((r) => r.status === "ABSENT").length,
      "نسبة الحضور %": records.length > 0 ? Math.round((present / records.length) * 100) : 0,
    };
  } else if (type === "students") {
    title = "تقرير الطلاب";
    const students = await prisma.student.findMany({
      where: {
        tenantId,
        deletedAt: null,
        ...(groupId && groupId !== "ALL" ? { groupId } : {}),
      },
      orderBy: { fullName: "asc" },
      include: {
        group: { select: { name: true } },
        _count: { select: { attendance: true, payments: true, examResults: true } },
      },
    });
    rows = students.map((s) => ({
      "الاسم": s.fullName,
      "الباركود": s.barcode,
      "الموبايل": s.phone,
      "ولي الأمر": s.guardianPhone,
      "الصف": s.gradeLevel,
      "المجموعة": s.group?.name || "بدون مجموعة",
      "عدد الحصص": s._count.attendance,
      "عدد الامتحانات": s._count.examResults,
      "الحالة": s.status === "ACTIVE" ? "نشط" : "مؤرشف",
    }));
    summary = {
      "إجمالي الطلاب": students.length,
      "الطلاب النشطين": students.filter((s) => s.status === "ACTIVE").length,
    };
  } else if (type === "payments" || type === "outstanding") {
    title = type === "outstanding" ? "تقرير المبالغ المتأخرة" : "تقرير المدفوعات والتحصيل";
    const payments = await prisma.payment.findMany({
      where: {
        tenantId,
        ...(groupId && groupId !== "ALL" ? { groupId } : {}),
        ...(type === "outstanding" ? { remainingAmount: { gt: 0 } } : {}),
      },
      orderBy: { paidAt: "desc" },
      include: {
        student: { select: { fullName: true, phone: true } },
        group: { select: { name: true } },
      },
    });
    rows = payments.map((p) => ({
      "رقم الإيصال": p.receiptNumber,
      "الطالب": p.student.fullName,
      "المجموعة": p.group?.name || "—",
      "الشهر": p.billingMonth,
      "المطلوب (ج.م)": p.amountDue,
      "المدفوع (ج.م)": p.amountPaid,
      "المتبقي (ج.م)": p.remainingAmount,
      "الطريقة": PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod,
      "الحالة": PAYMENT_STATUS_LABELS[p.status] || p.status,
    }));
    summary = {
      "عدد الإيصالات": payments.length,
      "إجمالي التحصيل (ج.م)": payments.reduce((s, p) => s + p.amountPaid, 0),
      "إجمالي المتأخرات (ج.م)": payments.reduce((s, p) => s + p.remainingAmount, 0),
    };
  } else if (type === "exams") {
    title = "تقرير نتائج الامتحانات";
    const results = await prisma.examResult.findMany({
      where: {
        tenantId,
        ...(groupId && groupId !== "ALL" ? { exam: { groupId } } : {}),
      },
      orderBy: [{ exam: { examDate: "desc" } }, { rank: "asc" }],
      include: {
        student: { select: { fullName: true, barcode: true } },
        exam: {
          select: { title: true, maxScore: true, group: { select: { name: true } } },
        },
      },
    });
    rows = results.map((r) => ({
      "الامتحان": r.exam.title,
      "المجموعة": r.exam.group.name,
      "الطالب": r.student.fullName,
      "الدرجة": r.score,
      "الدرجة النهائية": r.exam.maxScore,
      "النسبة %": r.percentage,
      "الترتيب": r.rank ?? "—",
    }));
    summary = {
      "إجمالي النتائج": results.length,
      "متوسط النسبة %":
        results.length > 0
          ? Math.round(
              (results.reduce((s, r) => s + r.percentage, 0) / results.length) * 10
            ) / 10
          : 0,
    };
  } else if (type === "groups") {
    title = "تقرير المجموعات";
    const groups = await prisma.group.findMany({
      where: { tenantId },
      include: {
        _count: { select: { students: { where: { status: "ACTIVE", deletedAt: null } }, lessons: true } },
        payments: { select: { amountPaid: true, remainingAmount: true } },
      },
    });
    rows = groups.map((g) => ({
      "المجموعة": g.name,
      "الصف الدراسي": g.gradeLevel,
      "المواعيد": g.scheduleText,
      "الاشتراك (ج.م)": g.monthlyFee,
      "عدد الطلاب": g._count.students,
      "عدد الحصص": g._count.lessons,
      "إجمالي التحصيل (ج.م)": g.payments.reduce((s, p) => s + p.amountPaid, 0),
      "المتأخرات (ج.م)": g.payments.reduce((s, p) => s + p.remainingAmount, 0),
    }));
    summary = {
      "عدد المجموعات": groups.length,
    };
  }

  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ "ملاحظة": "لا توجد بيانات" }]);
    XLSX.utils.book_append_sheet(wb, ws, "التقرير");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="rwn-report-${type}-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      },
    });
  }

  return NextResponse.json({
    type,
    title,
    generatedAt: new Date().toISOString(),
    centerName: guard.auth.teacher.profile?.centerName || "RWN Teacher OS",
    teacherName: guard.auth.teacher.profile?.fullName || guard.auth.user.fullName,
    summary,
    rows,
  });
}
