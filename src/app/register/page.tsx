"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Gift, Sparkles } from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AvatarUploader } from "@/components/avatar-uploader";
import {
  EDUCATIONAL_STAGES,
  EGYPT_GOVERNORATES,
  SUBJECTS,
} from "@/lib/utils";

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

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = React.useState({
    fullName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    centerName: "",
    subject: SUBJECTS[0] as string,
    educationalStage: EDUCATIONAL_STAGES[2] as string,
    governorate: EGYPT_GOVERNORATES[0] as string,
    city: "",
    centerAddress: "",
    bio: "",
  });

  const [avatar, setAvatar] = React.useState<{
    fileId: string | null;
    url: string | null;
    uploadToken: string | null;
  }>({ fileId: null, url: null, uploadToken: null });

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [founderOffer, setFounderOffer] = React.useState<{
    limit: number;
    used: number;
    remaining: number;
  } | null>(null);

  React.useEffect(() => {
    void fetch("/api/packages")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.founderOffer) setFounderOffer(d.founderOffer);
      })
      .catch(() => {});
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.password !== form.confirmPassword) {
      setError("كلمة المرور وتأكيد كلمة المرور مش متطابقين");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          avatarFileId: avatar.fileId,
          avatarUrl: avatar.url,
          avatarUploadToken: avatar.uploadToken,
          deviceFingerprint: getOrCreateDeviceFingerprint(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "حصل خطأ أثناء إنشاء الحساب");
        return;
      }

      // Open the teacher dashboard (or status page if first 100 seats are full)
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالسيرفر، اتأكد من الإنترنت وجرب تاني");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080c16] py-8 px-4 sm:px-6 relative overflow-hidden">
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-25" />
      <div className="pointer-events-none fixed -top-32 right-1/2 translate-x-1/2 h-[360px] w-[720px] rounded-full bg-blue-600/18 blur-[110px] rwn-drift" />

      <div className="relative z-10 mx-auto max-w-3xl rwn-fade-up">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-blue-400 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            الرجوع للرئيسية
          </Link>
          <RwnLogo size="sm" subtitle="RWN Tech" />
        </div>

        <Card className="border-blue-500/25 rwn-glow">
          <CardHeader className="border-b border-[#1e2d4a] pb-5 space-y-2">
            <Badge variant="success" className="w-fit rwn-shimmer">
              <Gift className="h-3.5 w-3.5" />
              {founderOffer && founderOffer.remaining > 0
                ? `عرض الإطلاق: مجاني بالكامل لأول ١٠٠ مدرس — متبقي ${founderOffer.remaining} مقعد`
                : "مجاني بالكامل لأول ١٠٠ مدرس — تفعيل فوري مدى الحياة"}
            </Badge>
            <CardTitle className="text-2xl sm:text-3xl">
              سجّل حسابك مجاناً في RWN Teacher OS
            </CardTitle>
            <CardDescription>
              املأ بياناتك وبيانات السنتر، وأول ١٠٠ مدرس بيحصلوا على المنصة مفتوحة مجاناً بالكامل مدى الحياة بدون أي اشتراك أو أسعار.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-300">
                  {error}
                </div>
              ) : null}

              {/* Profile Picture */}
              <AvatarUploader
                valueUrl={avatar.url}
                valueFileId={avatar.fileId}
                uploadToken={avatar.uploadToken}
                category="TEACHER_AVATAR"
                label="الصورة الشخصية (اختياري)"
                onChange={setAvatar}
              />

              {/* Personal & Login Data */}
              <div>
                <h2 className="mb-3 text-sm font-extrabold text-blue-400">
                  بياناتك الشخصية وبيانات الدخول
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="fullName">الاسم بالكامل *</Label>
                    <Input
                      id="fullName"
                      name="fullName"
                      required
                      placeholder="مثال: أ/ أحمد محمد عبد الرحمن"
                      value={form.fullName}
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">رقم الموبايل *</Label>
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      dir="ltr"
                      required
                      placeholder="01012345678"
                      value={form.phone}
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">البريد الإلكتروني *</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      dir="ltr"
                      required
                      placeholder="teacher@example.com"
                      value={form.email}
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <Label htmlFor="password">كلمة المرور *</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      required
                      minLength={8}
                      placeholder="٨ حروف أو أرقام على الأقل"
                      value={form.password}
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <Label htmlFor="confirmPassword">تأكيد كلمة المرور *</Label>
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type="password"
                      required
                      minLength={8}
                      placeholder="أعد كتابة كلمة المرور"
                      value={form.confirmPassword}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>

              {/* Teaching & Center Details */}
              <div className="border-t border-[#1e2d4a] pt-5">
                <h2 className="mb-3 text-sm font-extrabold text-blue-400">
                  بيانات السنتر والنشاط التعليمي
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="centerName">اسم السنتر أو النشاط *</Label>
                    <Input
                      id="centerName"
                      name="centerName"
                      required
                      placeholder="مثال: سنتر النخبة التعليمي أو أكاديمية مستر أحمد"
                      value={form.centerName}
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <Label htmlFor="subject">المادة الدراسية *</Label>
                    <Select
                      id="subject"
                      name="subject"
                      value={form.subject}
                      onChange={handleChange}
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="educationalStage">المرحلة التعليمية *</Label>
                    <Select
                      id="educationalStage"
                      name="educationalStage"
                      value={form.educationalStage}
                      onChange={handleChange}
                    >
                      {EDUCATIONAL_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="governorate">المحافظة *</Label>
                    <Select
                      id="governorate"
                      name="governorate"
                      value={form.governorate}
                      onChange={handleChange}
                    >
                      {EGYPT_GOVERNORATES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="city">المدينة / المنطقة *</Label>
                    <Input
                      id="city"
                      name="city"
                      required
                      placeholder="مثال: مدينة نصر، المعادي، طنطا"
                      value={form.city}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="centerAddress">عنوان السنتر *</Label>
                    <Input
                      id="centerAddress"
                      name="centerAddress"
                      required
                      placeholder="الشارع، رقم العمارة، الدور أو علامة مميزة"
                      value={form.centerAddress}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="bio">نبذة تعريفية (اختياري)</Label>
                    <Textarea
                      id="bio"
                      name="bio"
                      placeholder="اكتب نبذة مختصرة عن خبرتك أو نظام شغلك..."
                      value={form.bio}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#1e2d4a] pt-5">
                <p className="text-xs text-slate-400">
                  عندك حساب بالفعل؟{" "}
                  <Link href="/login" className="font-bold text-blue-400 hover:underline">
                    سجّل دخول من هنا
                  </Link>
                </p>
                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8"
                >
                  <Sparkles className="h-4 w-4" />
                  {submitting ? "جاري تفعيل حسابك..." : "تفعيل حسابي مجاناً الآن"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
