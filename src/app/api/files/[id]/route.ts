import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { readManagedFileStream } from "@/lib/blob";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const file = await readManagedFileStream(id);
    if (!file) {
      return NextResponse.json({ error: "الملف مش موجود" }, { status: 404 });
    }

    // Enforce authorization for PRIVATE files
    if (file.access === "PRIVATE") {
      const auth = await getAuthContext(request);
      if (!auth) {
        return NextResponse.json({ error: "لازم تسجل دخول الأول" }, { status: 401 });
      }
      const isAdmin = auth.user.role === "SUPER_ADMIN";
      const isSameTenant =
        file.tenantId !== null && auth.teacher?.tenantId === file.tenantId;
      const isOwner = file.ownerUserId === auth.user.id;
      if (!isAdmin && !isSameTenant && !isOwner) {
        return NextResponse.json(
          { error: "مش مسموحلك توصل للملف ده" },
          { status: 403 }
        );
      }
    }

    const headers: HeadersInit = {
      "Content-Type": file.mimeType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control":
        file.access === "PUBLIC"
          ? "public, max-age=31536000, immutable"
          : "private, no-store",
    };

    if (file.stream) {
      return new NextResponse(file.stream, { status: 200, headers });
    }
    if (file.buffer) {
      return new NextResponse(new Uint8Array(file.buffer), {
        status: 200,
        headers,
      });
    }

    return NextResponse.json({ error: "تعذر قراءة الملف" }, { status: 500 });
  } catch (error) {
    console.error("[files GET]", error);
    return NextResponse.json({ error: "حصل خطأ في تحميل الملف" }, { status: 500 });
  }
}
