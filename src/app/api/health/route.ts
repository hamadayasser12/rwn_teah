import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      service: "RWN Teacher OS",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[health] DB check failed:", error);
    return NextResponse.json(
      { status: "error", error: "تعذر الاتصال بقاعدة البيانات" },
      { status: 503 }
    );
  }
}
