"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, GraduationCap, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

function getOrCreateDeviceFingerprint(): string {
  if (typeof window === "undefined") return "web-ssr";
  const key = "rwn_device_fp";
  let fp = window.localStorage.getItem(key);
  if (!fp) {
    fp =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? `web-${crypto.randomUUID()}`
        : `web-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(key, fp);
  }
  return fp;
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [errorCode, setErrorCode] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(null);
    setLoading(true);

    try {
      const deviceFingerprint = getOrCreateDeviceFingerprint();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          deviceFingerprint,
          deviceName: "متصفح الويب",
          platform: "WEB",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "بيانات الدخول غلط");
        setErrorCode(data.code || null);
        return;
      }

      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالسيرفر، جرب تاني");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 to-teal-50/40 p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-teal-700"
          >
            <ArrowRight className="h-4 w-4" />
            الرئيسية
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-base font-extrabold text-slate-900">
              RWN Teacher OS
            </span>
          </div>
        </div>

        <Card className="shadow-md">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-2xl">تسجيل الدخول</CardTitle>
            <CardDescription>أهلاً بيك في RWN Teacher OS</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              {error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-700 space-y-2">
                  <div>{error}</div>
                  {(errorCode === "PENDING_APPROVAL" ||
                    errorCode === "NEEDS_INFORMATION" ||
                    errorCode === "ACCOUNT_REJECTED") && (
                    <Link
                      href="/register/status"
                      className="inline-block text-xs underline text-teal-800"
                    >
                      اضغط هنا لمتابعة حالة طلبك أو تحديث البيانات
                    </Link>
                  )}
                </div>
              ) : null}

              <div>
                <Label htmlFor="identifier">البريد الإلكتروني أو رقم الموبايل</Label>
                <Input
                  id="identifier"
                  dir="ltr"
                  required
                  placeholder="teacher@example.com أو 01012345678"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="password">كلمة المرور</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full"
              >
                <LogIn className="h-4 w-4" />
                {loading ? "جاري الدخول..." : "دخول"}
              </Button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
              لسه معندكش حساب؟{" "}
              <Link
                href="/register"
                className="font-bold text-teal-700 hover:underline"
              >
                سجّل كمدرس جديد
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
