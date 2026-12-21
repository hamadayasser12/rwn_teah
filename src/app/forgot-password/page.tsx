"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

export default function ForgotPasswordPage() {
  const [step, setStep] = React.useState<"REQUEST" | "RESET" | "DONE">("REQUEST");
  const [identifier, setIdentifier] = React.useState("");
  const [code, setCode] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [infoMsg, setInfoMsg] = React.useState<string | null>(null);
  const [supportUrl, setSupportUrl] = React.useState<string | null>(null);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إرسال الطلب");
        return;
      }
      setInfoMsg(data.message);
      setSupportUrl(data.supportUrl || null);
      setStep("RESET");
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, code, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر تغيير كلمة المرور");
        return;
      }
      setStep("DONE");
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-50 flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-25" />
      <div className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 h-[340px] w-[540px] rounded-full bg-blue-600/20 blur-[110px]" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-blue-400"
          >
            <ArrowRight className="h-4 w-4" />
            العودة لتسجيل الدخول
          </Link>
          <RwnLogo size="sm" subtitle="RWN Tech" />
        </div>

        <Card className="border-[#1e2d4a] bg-[#0d1527]/95 shadow-2xl">
          <CardContent className="p-6 sm:p-7 space-y-5">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/20 border border-blue-500/35 text-blue-400">
                {step === "DONE" ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                ) : (
                  <KeyRound className="h-6 w-6" />
                )}
              </div>
              <h1 className="text-xl font-extrabold text-white">
                {step === "DONE"
                  ? "تم تغيير كلمة المرور بنجاح"
                  : "استعادة كلمة المرور"}
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed">
                {step === "REQUEST"
                  ? "اكتب البريد الإلكتروني أو رقم الموبايل المسجل بيه عشان نطلعلك كود استعادة فوري."
                  : step === "RESET"
                    ? "اكتب الكود المكوّن من ٦ أرقام وكلمة المرور الجديدة."
                    : "تقدر دلوقتي تسجل دخولك لحسابك بكلمة المرور الجديدة بأمان."}
              </p>
            </div>

            {error ? (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-300">
                {error}
              </div>
            ) : null}

            {step === "REQUEST" ? (
              <form onSubmit={handleRequestCode} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="identifier">البريد الإلكتروني أو رقم الموبايل</Label>
                  <Input
                    id="identifier"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="مثال: 01012345678 أو name@example.com"
                    required
                  />
                </div>
                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "جاري إنشاء الكود..." : "طلب كود استعادة كلمة المرور"}
                </Button>
              </form>
            ) : null}

            {step === "RESET" ? (
              <div className="space-y-4">
                {infoMsg ? (
                  <div className="rounded-xl border border-blue-500/35 bg-blue-500/10 p-3 text-xs text-blue-200 leading-relaxed space-y-2">
                    <p>{infoMsg}</p>
                    {supportUrl ? (
                      <a
                        href={supportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors"
                      >
                        <MessageCircle className="h-4 w-4" />
                        استلام الكود من واتساب الدعم (01032190560)
                      </a>
                    ) : null}
                  </div>
                ) : null}

                <form onSubmit={handleResetPassword} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="code">كود الاستعادة (٦ أرقام)</Label>
                    <Input
                      id="code"
                      dir="ltr"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="123456"
                      maxLength={6}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="newPassword">كلمة المرور الجديدة</Label>
                    <Input
                      id="newPassword"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="٨ حروف أو أرقام على الأقل"
                      minLength={8}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword">تأكيد كلمة المرور الجديدة</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="أعد كتابة كلمة المرور"
                      minLength={8}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={loading} className="w-full">
                    <ShieldCheck className="h-4 w-4" />
                    {loading ? "جاري الحفظ..." : "حفظ كلمة المرور الجديدة"}
                  </Button>
                </form>
              </div>
            ) : null}

            {step === "DONE" ? (
              <Link href="/login" className="block">
                <Button className="w-full">الانتقال لتسجيل الدخول</Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
