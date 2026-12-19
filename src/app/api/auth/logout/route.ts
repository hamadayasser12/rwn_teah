import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  getAuthContext,
  revokeSessionById,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const auth = await getAuthContext(request);
    if (auth) {
      await revokeSessionById(auth.sessionId);
      await logAudit({
        actorUserId: auth.user.id,
        tenantId: auth.teacher?.tenantId ?? null,
        action: "USER_LOGOUT",
        entityType: "User",
        entityId: auth.user.id,
      });
    }
    await clearSessionCookie();
    return NextResponse.json({ ok: true, message: "تم تسجيل الخروج بنجاح" });
  } catch (error) {
    console.error("[auth/logout POST]", error);
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  }
}
