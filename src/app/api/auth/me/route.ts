import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await getAuthContext(request);
  if (!auth) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    user: auth.user,
    teacher: auth.teacher,
  });
}
