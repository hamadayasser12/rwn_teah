import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const studentCode = String(body.studentCode || "").trim();
    const guardianPhone = String(body.guardianPhone || body.phone || "").trim();
    const studentPhone = String(body.studentPhone || "").trim();

    if (!studentCode || !guardianPhone || !studentPhone) {
      return NextResponse.json(
        {
          error:
            "لازم تكتب كود الطالب ورقم تليفون ولي الأمر ورقم تليفون الطالب لمتابعة ابنك بأمان",
        },
        { status: 400 }
      );
    }

    const guardianDigits = guardianPhone.replace(/\D/g, "");
    const studentDigits = studentPhone.replace(/\D/g, "");

    if (guardianDigits.length < 9 || studentDigits.length < 9) {
      return NextResponse.json(
        { error: "تأكد من كتابة رقم تليفون ولي الأمر ورقم تليفون الطالب بشكل صحيح" },
        { status: 400 }
      );
    }

    const student = await prisma.student.findFirst({
      where: {
        deletedAt: null,
        barcode: { equals: studentCode, mode: "insensitive" },
        guardianPhone: { contains: guardianDigits.slice(-9) },
        phone: { contains: studentDigits.slice(-9) },
      },
      include: {
        group: { select: { name: true, scheduleText: true } },
        tenant: {
          include: {
            teacherProfiles: {
              take: 1,
              select: { fullName: true, centerName: true, subject: true, phone: true },
            },
            subscriptions: {
              where: { status: "ACTIVE", expiresAt: { gt: new Date() } },
              orderBy: { createdAt: "desc" },
              take: 1,
              include: {
                package: {
                  include: {
                    packageFeatures: {
                      where: { enabled: true },
                      include: { feature: true },
                    },
                  },
                },
              },
            },
          },
        },
        attendance: {
          orderBy: { scannedAt: "desc" },
          take: 25,
          include: { lesson: { select: { title: true, lessonDate: true } } },
        },
        examResults: {
          orderBy: { createdAt: "desc" },
          take: 20,
          include: {
            exam: { select: { title: true, examDate: true, maxScore: true, isOnline: true } },
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 15,
        },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "مفيش طالب مطابق للكود ورقم الموبايل ده. راجع البيانات مع المدرس." },
        { status: 404 }
      );
    }

    // Verify PREMIUM / parent_portal_addon is enabled for this teacher
    const activeSub = student.tenant.subscriptions[0] ?? null;
    const enabledAddons = Array.isArray(activeSub?.enabledAddonKeys)
      ? (activeSub.enabledAddonKeys as string[])
      : [];
    const pkgFeatures =
      activeSub?.package.packageFeatures.map((pf) => pf.feature.key) ?? [];
    const hasPortal =
      activeSub?.package.code === "PREMIUM" ||
      pkgFeatures.includes("parent_portal_addon") ||
      enabledAddons.includes("parent_portal_addon");

    if (!hasPortal) {
      return NextResponse.json(
        {
          error:
            "بوابة ولي الأمر والطالب متاحة للسناتر المشتركة في الباقة المميزة (PREMIUM). تواصل مع المدرس لتفعيلها.",
        },
        { status: 403 }
      );
    }

    const totalAttendance = student.attendance.length;
    const presentCount = student.attendance.filter(
      (a) => a.status === "PRESENT" || a.status === "LATE"
    ).length;
    const attendanceRate =
      totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 100;

    const avgExamPercentage =
      student.examResults.length > 0
        ? Math.round(
            student.examResults.reduce((s, r) => s + r.percentage, 0) /
              student.examResults.length
          )
        : null;

    const profile = student.tenant.teacherProfiles[0] ?? null;

    return NextResponse.json({
      ok: true,
      student: {
        fullName: student.fullName,
        barcode: student.barcode,
        gradeLevel: student.gradeLevel,
        groupName: student.group?.name ?? "غير محدد",
        scheduleText: student.group?.scheduleText ?? "",
        centerName: profile?.centerName ?? student.tenant.name,
        teacherName: profile?.fullName ?? "",
        subject: profile?.subject ?? "",
        attendanceRate,
        presentCount,
        totalAttendance,
        avgExamPercentage,
        attendance: student.attendance.map((a) => ({
          id: a.id,
          status: a.status,
          scannedAt: a.scannedAt,
          lessonTitle: a.lesson.title,
          lessonDate: a.lesson.lessonDate,
        })),
        examResults: student.examResults.map((r) => ({
          id: r.id,
          examTitle: r.exam.title,
          examDate: r.exam.examDate,
          score: r.score,
          maxScore: r.exam.maxScore,
          percentage: r.percentage,
          rank: r.rank,
          autoGraded: r.autoGraded,
        })),
        payments: student.payments.map((p) => ({
          id: p.id,
          billingMonth: p.billingMonth,
          amountDue: p.amountDue,
          amountPaid: p.amountPaid,
          remainingAmount: p.remainingAmount,
          status: p.status,
          paidAt: p.paidAt,
        })),
      },
    });
  } catch (error) {
    console.error("[portal/lookup POST]", error);
    return NextResponse.json(
      { error: "تعذر الاستعلام عن بيانات الطالب حالياً" },
      { status: 500 }
    );
  }
}
