import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { AdminShell } from "@/components/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }

  // Strictly block teachers from ever seeing the Super Admin dashboard
  if (auth.user.role !== "SUPER_ADMIN" || !auth.user.isActive) {
    redirect("/dashboard");
  }

  return <AdminShell adminName={auth.user.fullName}>{children}</AdminShell>;
}
