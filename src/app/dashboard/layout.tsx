import { redirect } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, Clock, Gift } from "lucide-react";
import { getCachedAuthContext } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { TeacherShell } from "@/components/teacher-shell";
import { TrialUpgradeCard } from "@/components/trial-upgrade-card";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getCachedAuthContext();
  if (!auth) {
    redirect("/login");
  }

  if (auth.user.role === "SUPER_ADMIN") {
    redirect("/admin");
  }

  const teacher = auth.teacher;
  if (!teacher) {
    redirect("/login");
  }

  const sub = teacher.subscription;
  const subActive = sub && sub.status === "ACTIVE" && sub.expiresAt > new Date();

  if (
    !auth.user.isActive ||
    teacher.status !== "APPROVED" ||
    teacher.tenantStatus !== "ACTIVE" ||
    !subActive ||
    auth.deviceBlockedReason
  ) {
    const isPending = teacher.status === "PENDING_APPROVAL";
    const isTrialEnded = Boolean(sub?.isTrial && !subActive);
    const title = isPending
      ? "حسابك مستني موافقة إدارة RWN Tech"
      : isTrialEnded
        ? "انتهت فترة التجربة المجانية"
        : teacher.status === "SUSPENDED"
          ? "حسابك موقوف مؤقتاً"
          : auth.deviceBlockedReason
            ? "الجهاز غير مصرح له بالدخول"
            : !subActive
              ? "اشتراكك انتهى أو غير مفعل"
              : "حسابك غير مفعل حالياً";

    const detail = isPending
      ? "طلبك دلوقتي تحت مراجعة إدارة RWN Tech، وهتقدر تدخل أول ما يتم قبوله."
      : isTrialEnded
        ? "نتمنى تكون التجربة عجبتك! كل بيانات طلابك وحضورك ومدفوعاتك محفوظة بأمان — اختار الباقة المناسبة واطلب التفعيل عشان تكمل شغلك فوراً."
        : teacher.status === "SUSPENDED"
          ? teacher.suspensionReason ||
            "تم إيقاف حسابك من إدارة RWN Tech. كل بياناتك محفوظة بأمان."
          : auth.deviceBlockedReason
            ? auth.deviceBlockedReason
            : teacher.rejectionReason ||
              teacher.infoRequestMessage ||
              "تواصل مع إدارة RWN Tech لتفعيل حسابك أو تجديد الباقة.";

    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#080c16] p-4 gap-6">
        <RwnLogo size="md" subtitle="BUILDING YOUR DIGITAL FUTURE" />
        <Card className="w-full max-w-md text-center">
          <CardContent className="p-8 space-y-4">
            <div
              className={
                isTrialEnded
                  ? "mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400"
                  : isPending
                    ? "mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-400"
                    : "mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400"
              }
            >
              {isTrialEnded ? (
                <Gift className="h-7 w-7" />
              ) : isPending ? (
                <Clock className="h-7 w-7" />
              ) : (
                <AlertTriangle className="h-7 w-7" />
              )}
            </div>
            <h1 className="text-xl font-extrabold text-white">{title}</h1>
            <p className="text-sm text-slate-300 leading-relaxed">{detail}</p>
            {isTrialEnded || (!subActive && teacher.status === "APPROVED") ? (
              <TrialUpgradeCard />
            ) : null}
            <div className="flex justify-center gap-3 pt-2">
              <Link href="/">
                <Button variant="outline" size="sm">
                  الصفحة الرئيسية
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  تسجيل الدخول
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const initialUnreadCount = await prisma.notification
    .count({
      where: { userId: auth.user.id, isRead: false },
    })
    .catch(() => 0);

  return (
    <TeacherShell
      teacherName={
        auth.user.role === "ASSISTANT"
          ? `${auth.user.fullName} (${auth.assistant?.jobTitle || "مساعد"})`
          : teacher.profile?.fullName || auth.user.fullName
      }
      centerName={teacher.profile?.centerName || "السنتر التعليمي"}
      avatarUrl={teacher.profile?.avatarUrl || null}
      packageNameAr={sub.packageNameAr}
      isTrial={sub.isTrial}
      isFreeFounder={sub.isFreeFounder}
      trialDaysLeft={sub.trialDaysLeft}
      initialUnreadCount={initialUnreadCount}
      isAssistant={auth.user.role === "ASSISTANT"}
      assistantPermissions={
        auth.assistant
          ? (auth.assistant.permissions as unknown as Record<string, boolean>)
          : null
      }
    >
      {children}
    </TeacherShell>
  );
}
