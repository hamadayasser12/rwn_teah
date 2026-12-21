import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { dispatchAutomatedWhatsApp } from "@/lib/whatsapp";
import { barcodeScanSchema } from "@/lib/validations";
import { currentBillingMonth } from "@/lib/utils";

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;

  try {
    const body = await request.json();
    const parsed = barcodeScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات المسح غير صحيحة" },
        { status: 400 }
      );
    }

    const { barcode, lessonId, method, status, allowCrossGroup, notes } = parsed.data;

    // 1. Identify active lesson strictly inside tenant
    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId },
      include: { group: { select: { id: true, name: true } } },
    });

    if (!lesson) {
      return NextResponse.json(
        { error: "الحصة المختارة مش موجودة", code: "LESSON_NOT_FOUND" },
        { status: 404 }
      );
    }
    if (lesson.status === "CANCELLED") {
      return NextResponse.json(
        { error: "الحصة دي ملغية، مش هينفع تسجل فيها حضور", code: "LESSON_CANCELLED" },
        { status: 400 }
      );
    }

    // 2. Identify student strictly inside tenant by Code 128 barcode
    const student = await prisma.student.findFirst({
      where: {
        tenantId,
        deletedAt: null,
        barcode: { equals: barcode.trim(), mode: "insensitive" },
      },
      include: {
        group: { select: { id: true, name: true, monthlyFee: true } },
      },
    });

    if (!student) {
      return NextResponse.json(
        {
          error: `مفيش طالب مسجل بالباركود ده (${barcode})`,
          code: "STUDENT_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    if (student.status !== "ACTIVE") {
      return NextResponse.json(
        {
          error: `حساب الطالب ${student.fullName} غير نشط حالياً`,
          code: "STUDENT_INACTIVE",
        },
        { status: 400 }
      );
    }

    // 3. Verify group membership
    if (student.groupId !== lesson.groupId && !allowCrossGroup) {
      return NextResponse.json(
        {
          error: `الطالب ${student.fullName} مسجل في "${student.group?.name || "بدون مجموعة"}" مش في مجموعة "${lesson.group.name}"`,
          code: "GROUP_MISMATCH",
          student: {
            id: student.id,
            fullName: student.fullName,
            barcode: student.barcode,
            groupName: student.group?.name ?? null,
          },
        },
        { status: 409 }
      );
    }

    // 4. Prevent duplicate attendance for same lesson & student
    const existing = await prisma.attendance.findUnique({
      where: {
        lessonId_studentId: {
          lessonId: lesson.id,
          studentId: student.id,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          error: `تم تسجيل حضور الطالب ${student.fullName} في الحصة دي قبل كده`,
          code: "DUPLICATE_ATTENDANCE",
          attendance: existing,
          student: {
            id: student.id,
            fullName: student.fullName,
            barcode: student.barcode,
          },
        },
        { status: 409 }
      );
    }

    // 5. Record attendance
    const attendance = await prisma.attendance.create({
      data: {
        tenantId,
        lessonId: lesson.id,
        studentId: student.id,
        groupId: lesson.groupId,
        status,
        method,
        notes: notes || null,
      },
      include: {
        student: { select: { id: true, fullName: true, barcode: true, phone: true } },
        lesson: { select: { id: true, title: true } },
      },
    });

    // Check if student paid this month so UI can show a subtle payment reminder
    const month = currentBillingMonth();
    const payment = await prisma.payment.findFirst({
      where: {
        tenantId,
        studentId: student.id,
        billingMonth: month,
      },
    });

    const unpaidWarning =
      !payment || payment.status !== "PAID"
        ? `تنبيه: الطالب لسه مدفعش اشتراك شهر ${month} بالكامل`
        : null;

    // Auto-dispatch WhatsApp notification to parent (PREMIUM)
    const centerName = guard.auth.teacher.profile?.centerName || "السنتر";
    const statusAr =
      status === "ABSENT" ? "غائب ❌" : status === "LATE" ? "متأخر ⏰" : "حاضر ✅";
    void dispatchAutomatedWhatsApp({
      tenantId,
      studentId: student.id,
      recipientPhone: student.guardianPhone || student.phone,
      eventType: status === "ABSENT" ? "ABSENT" : "ATTENDANCE",
      messageBody: `السلام عليكم ولي أمر الطالب/ة ${student.fullName}،\nتم تسجيل ${statusAr} في حصة "${lesson.title}" بـ ${centerName}.${unpaidWarning ? `\n${unpaidWarning}` : ""}`,
    });

    return NextResponse.json(
      {
        ok: true,
        attendance,
        unpaidWarning,
        message: "تم تسجيل حضور الطالب بنجاح",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[teacher/attendance/scan POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء تسجيل الحضور بالباركود" },
      { status: 500 }
    );
  }
}
