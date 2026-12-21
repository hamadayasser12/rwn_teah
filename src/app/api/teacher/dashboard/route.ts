import { NextResponse } from "next/server";
import { requireApprovedTeacher } from "@/lib/auth";
import { getTeacherDashboardData } from "@/lib/dashboard-data";

export async function GET(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const data = await getTeacherDashboardData(guard.auth);
  return NextResponse.json(data);
}
