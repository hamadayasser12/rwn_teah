import { redirect } from "next/navigation";
import { getCachedAuthContext, type ApprovedTeacherAuth } from "@/lib/auth";
import { getTeacherDashboardData } from "@/lib/dashboard-data";
import { TeacherDashboardClient } from "@/components/teacher-dashboard-client";

export const dynamic = "force-dynamic";

export default async function TeacherDashboardPage() {
  const auth = await getCachedAuthContext();
  if (!auth || !auth.teacher) {
    redirect("/login");
  }

  const approvedAuth: ApprovedTeacherAuth = {
    ...auth,
    teacher: auth.teacher,
    tenantId: auth.teacher.tenantId,
  };

  const initialData = await getTeacherDashboardData(approvedAuth);
  return <TeacherDashboardClient initialData={initialData} />;
}
