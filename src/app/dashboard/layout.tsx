import { redirect } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, Clock } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { TeacherShell } from "@/components/teacher-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }

  // Strictly separate Super Admin from Teacher dashboard
  if (auth.user.role === "SUPER_ADMIN") {
    redirect("/admin");
  }

  const teacher = auth.teacher;
  if (!teacher) {
    redirect("/login");
  }

  const sub = teacher.subscription;
  const subActive = sub && sub.status === "ACTIVE" && sub.expiresAt > new Date();

  // Server-side enforcement: non-approved / suspended / expired teachers NEVER see the dashboard
  if (
    !auth.user.isActive ||
    teacher.status !== "APPROVED" ||
    teacher.tenantStatus !== "ACTIVE" ||
    !subActive ||
    auth.deviceBlockedReason
  ) {
    const isPending = teacher.status === "PENDING_APPROVAL";
    const title = isPending
      ? "حسابك مستني موافقة إدارة RWN Tech"
      : teacher.status === "SUSPENDED"
        ? "حسابك موقوف مؤقتاً"
        : auth.deviceBlockedReason
          ? "الجهاز غير مصرح له بالدخول"
          : !subActive
            ? "اشتراكك انتهى أو غير مفعل"
            : "حسابك غير مفعل حالياً";

    const detail = isPending
      ? "طلبك دلوقتي تحت مراجعة إدارة RWN Tech، وهتقدر تدخل أول ما يتم قبوله."
      : teacher.status === "SUSPENDED"
        ? teacher.suspensionReason || "تم إيقاف حسابك من إدارة RWN Tech. كل بياناتك محفوظة بأمان."
        : auth.deviceBlockedReason
          ? auth.deviceBlockedReason
          : teacher.rejectionReason ||
            teacher.infoRequestMessage ||
            "تواصل مع إدارة RWN Tech لتفعيل حسابك أو تجديد الباقة.";

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-md text-center shadow-md">
          <CardContent className="p-8 space-y-4">
            <div
              className={
                isPending
                  ? "mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700"
                  : "mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-700"
              }
            >
              {isPending ? (
                <Clock className="h-7 w-7" />
              ) : (
                <AlertTriangle className="h-7 w-7" />
              )}
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">{title}</h1>
            <p className="text-sm text-slate-600 leading-relaxed">{detail}</p>
            <div className="flex justify-center gap-3 pt-2">
              <Link href="/register/status">
                <Button variant="outline">متابعة حالة الطلب</Button>
              </Link>
              <Link href="/login">
                <Button>تسجيل الدخول</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <TeacherShell
      teacherName={teacher.profile?.fullName || auth.user.fullName}
      centerName={teacher.profile?.centerName || "السنتر التعليمي"}
      avatarUrl={teacher.profile?.avatarUrl || null}
      packageNameAr={sub.packageNameAr}
    >
      {children}
    </TeacherShell>
  );
}
