import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

function getMotivationalBanner(avg: number | null): {
  badge: string;
  headline: string;
  subtext: string;
  tone: "gold" | "emerald" | "blue" | "amber";
} {
  if (avg === null) {
    return {
      badge: "بداية قوية ✨",
      headline: "رحلتك للتفوق لسه بتبدأ — بالتوفيق في امتحاناتك الجاية!",
      subtext: "أول ما تمتحن وتترصد درجتك هتظهرلك هنا فوراً بالنسبة والترتيب.",
      tone: "blue",
    };
  }
  if (avg >= 90) {
    return {
      badge: "متفوق وممتاز 🏆",
      headline: "أداء استثنائي يا بطل! حافظ على القمة 🌟",
      subtext: "مجهودك باين في كل درجة — استمر بنفس الحماس وهتوصل لأعلى حلمك.",
      tone: "gold",
    };
  }
  if (avg >= 75) {
    return {
      badge: "مستوى رائع 🚀",
      headline: "ممتاز جداً! خطوة صغيرة كمان وتكون من الأوائل",
      subtext: "إنت ماشي على الطريق الصح — راجع أخطاءك البسيطة وهتقفل الامتحان الجاي.",
      tone: "emerald",
    };
  }
  if (avg >= 55) {
    return {
      badge: "تقدم مستمر 💪",
      headline: "شغل كويس وتقدر تحقق أعلى من كده بكتير!",
      subtext: "كل امتحان فرصة جديدة للتطور — ركز في المراجعة وهتشوف فرق كبير.",
      tone: "blue",
    };
  }
  return {
    badge: "بداية جديدة ☀️",
    headline: "ولا يهمك! كل بطل بيبدأ بخطوة — ركّز وهتتفوق",
    subtext: "راجع الدروس مع مسترك وابدأ الصفحة الجديدة بطاقة وثقة في نفسك.",
    tone: "amber",
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const studentCode = String(body.studentCode || "").trim();
    const tenantId = body.tenantId ? String(body.tenantId).trim() : null;

    if (!studentCode) {
      return NextResponse.json(
        { error: "اكتب كود الطالب بتاعك الأول (مثال: 201)" },
        { status: 400 }
      );
    }

    const students = await prisma.student.findMany({
      where: {
        deletedAt: null,
        barcode: { equals: studentCode, mode: "insensitive" },
        ...(tenantId ? { tenantId } : {}),
      },
      include: {
        group: { select: { name: true } },
        tenant: {
          include: {
            teacherProfiles: {
              take: 1,
              select: { fullName: true, centerName: true, subject: true },
            },
          },
        },
        examResults: {
          orderBy: { createdAt: "desc" },
          take: 30,
          include: {
            exam: {
              select: {
                id: true,
                title: true,
                examDate: true,
                maxScore: true,
                passingScore: true,
                isOnline: true,
              },
            },
          },
        },
        attendance: {
          select: { status: true },
          take: 60,
        },
      },
      take: 10,
    });

    if (students.length === 0) {
      return NextResponse.json(
        {
          error:
            "مفيش طالب مسجل بالكود ده. تأكد من الكود بتاعك (مثل 201 أو 202) من المستر وحاول تاني.",
        },
        { status: 404 }
      );
    }

    // If multiple centers have a student with code "201", ask student to pick their teacher/center
    if (students.length > 1 && !tenantId) {
      return NextResponse.json({
        ok: true,
        needsCenterSelection: true,
        matches: students.map((s) => {
          const p = s.tenant.teacherProfiles[0];
          return {
            tenantId: s.tenantId,
            centerName: p?.centerName || s.tenant.name,
            teacherName: p?.fullName || "",
            subject: p?.subject || "",
            gradeLevel: s.gradeLevel,
          };
        }),
      });
    }

    const student = students[0];
    const profile = student.tenant.teacherProfiles[0] ?? null;

    const exams = student.examResults.map((r) => {
      const passed =
        r.exam.passingScore !== null
          ? r.score >= r.exam.passingScore
          : r.percentage >= 50;
      return {
        id: r.id,
        examTitle: r.exam.title,
        examDate: r.exam.examDate,
        score: r.score,
        maxScore: r.exam.maxScore,
        percentage: r.percentage,
        rank: r.rank,
        autoGraded: r.autoGraded,
        isOnline: r.exam.isOnline,
        passed,
        notes: r.notes,
      };
    });

    const avgPercentage =
      exams.length > 0
        ? Math.round(
            (exams.reduce((s, e) => s + e.percentage, 0) / exams.length) * 10
          ) / 10
        : null;
    const highestPercentage =
      exams.length > 0 ? Math.max(...exams.map((e) => e.percentage)) : null;
    const bestRank =
      exams.some((e) => e.rank !== null)
        ? Math.min(
            ...exams
              .map((e) => e.rank)
              .filter((rk): rk is number => typeof rk === "number")
          )
        : null;

    const totalAtt = student.attendance.length;
    const presentAtt = student.attendance.filter(
      (a) => a.status === "PRESENT" || a.status === "LATE"
    ).length;
    const attendanceRate =
      totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : null;

    // Privacy-safe response: only student's academic grades & center name (no phone numbers, no financials)
    return NextResponse.json({
      ok: true,
      needsCenterSelection: false,
      student: {
        fullName: student.fullName,
        code: student.barcode,
        gradeLevel: student.gradeLevel,
        groupName: student.group?.name || "عام",
        centerName: profile?.centerName || student.tenant.name,
        teacherName: profile?.fullName || "",
        subject: profile?.subject || "",
        avgPercentage,
        highestPercentage,
        bestRank,
        attendanceRate,
        examCount: exams.length,
        motivation: getMotivationalBanner(avgPercentage),
        exams,
      },
    });
  } catch (error) {
    console.error("[student-grades/lookup POST]", error);
    return NextResponse.json(
      { error: "تعذر الاستعلام عن الدرجات حالياً، حاول تاني بعد لحظات" },
      { status: 500 }
    );
  }
}
