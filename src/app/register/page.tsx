"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, GraduationCap, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AvatarUploader } from "@/components/avatar-uploader";
import {
  EDUCATIONAL_STAGES,
  EGYPT_GOVERNORATES,
  SUBJECTS,
} from "@/lib/utils";

export default function RegisterPage() {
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
  const [submittedMessage, setSubmittedMessage] = React.useState<string | null>(null);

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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "حصل خطأ أثناء إرسال الطلب");
        return;
      }

      setSubmittedMessage(
        data.message ||
          "تم استلام طلب تسجيلك بنجاح.\nحسابك دلوقتي تحت مراجعة إدارة RWN Tech.\nهنبلغك أول ما يتم قبول طلبك."
      );
    } catch {
      setError("تعذر الاتصال بالسيرفر، اتأكد من الإنترنت وجرب تاني");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedMessage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-lg text-center shadow-md">
          <CardContent className="p-8 space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              تم استلام طلب تسجيلك بنجاح
            </h1>
            <div className="whitespace-pre-line rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm font-semibold leading-7 text-emerald-900">
              {submittedMessage}
            </div>
            <p className="text-xs text-slate-500">
              مش هتقدر تدخل على لوحة التحكم غير بعد ما إدارة RWN Tech توافق على طلبك وتفعل اشتراكك.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link href="/register/status" className="flex-1">
                <Button variant="outline" className="w-full">
                  متابعة حالة الطلب
                </Button>
              </Link>
              <Link href="/" className="flex-1">
                <Button className="w-full">الرجوع للرئيسية</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-700"
          >
            <ArrowRight className="h-4 w-4" />
            الرجوع للرئيسية
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="font-extrabold text-slate-900">RWN Teacher OS</span>
          </div>
        </div>

        <Card className="shadow-sm">
          <CardHeader className="border-b border-slate-100 pb-5">
            <CardTitle className="text-2xl">تسجيل حساب مدرس جديد</CardTitle>
            <CardDescription>
              سجّل بياناتك وبيانات السنتر، وطلبك هيتبعت فوراً لإدارة RWN Tech للمراجعة والتفعيل.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                  {error}
                </div>
              ) : null}

              {/* Profile Picture */}
              <AvatarUploader
                valueUrl={avatar.url}
                valueFileId={avatar.fileId}
                uploadToken={avatar.uploadToken}
                category="TEACHER_AVATAR"
                label="الصورة الشخصية"
                onChange={setAvatar}
              />

              {/* Personal & Login Data */}
              <div>
                <h2 className="mb-3 text-sm font-bold text-teal-800">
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
              <div className="border-t border-slate-100 pt-5">
                <h2 className="mb-3 text-sm font-bold text-teal-800">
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

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100 pt-5">
                <p className="text-xs text-slate-500">
                  عندك حساب بالفعل؟{" "}
                  <Link href="/login" className="font-bold text-teal-700 hover:underline">
                    سجّل دخول من هنا
                  </Link>
                </p>
                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8"
                >
                  {submitting ? "جاري إرسال الطلب..." : "إرسال طلب التسجيل"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
