"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Download, Gift, LogIn } from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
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
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#080c16] p-4 relative overflow-hidden">
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-30" />
      <div className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 h-[380px] w-[620px] rounded-full bg-blue-600/20 blur-[110px] rwn-drift" />

      <div className="relative z-10 w-full max-w-md space-y-5 rwn-fade-up">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-blue-400 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            الرئيسية
          </Link>
          <RwnLogo size="sm" subtitle="RWN Tech" />
        </div>

        <Card className="border-blue-500/25 rwn-glow">
          <CardHeader className="text-center pb-2 space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/rwn-logo.png"
              alt="RWN Tech"
              className="mx-auto h-16 w-16 rounded-2xl border border-blue-500/35 object-cover shadow-lg shadow-blue-600/25 rwn-float"
            />
            <CardTitle className="text-2xl">تسجيل الدخول</CardTitle>
            <CardDescription>أهلاً بيك في RWN Teacher OS</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              {error ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-sm font-semibold text-rose-300 space-y-2">
                  <div>{error}</div>
                  {(errorCode === "PENDING_APPROVAL" ||
                    errorCode === "NEEDS_INFORMATION" ||
                    errorCode === "ACCOUNT_REJECTED") && (
                    <Link
                      href="/register/status"
                      className="inline-block text-xs underline text-blue-300"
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
                <div className="flex items-center justify-between mb-1">
                  <Label htmlFor="password" className="mb-0">
                    كلمة المرور
                  </Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-bold text-blue-400 hover:text-blue-300 hover:underline"
                  >
                    نسيت كلمة المرور؟
                  </Link>
                </div>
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

            <div className="mt-6 border-t border-[#1e2d4a] pt-4 text-center space-y-2.5 text-sm text-slate-400">
              <div>
                لسه معندكش حساب؟{" "}
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1 font-extrabold text-blue-400 hover:text-blue-300 hover:underline"
                >
                  <Gift className="h-3.5 w-3.5" />
                  ابدأ ٣ أيام مجاناً
                </Link>
              </div>
              <div>
                <a
                  href="/downloads/RWN-Teacher-OS.apk"
                  download="RWN-Teacher-OS.apk"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-400 hover:text-sky-300 hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  تحميل تطبيق الأندرويد (APK) مباشرة
                </a>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
