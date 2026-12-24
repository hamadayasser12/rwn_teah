"use client";

import * as React from "react";
import { KeyRound, Laptop, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AvatarUploader } from "@/components/avatar-uploader";
import { TrialUpgradeCard } from "@/components/trial-upgrade-card";
import { ChangePasswordCard } from "@/components/change-password-card";
import {
  EDUCATIONAL_STAGES,
  EGYPT_GOVERNORATES,
  SUBJECTS,
  formatArDate,
} from "@/lib/utils";

interface SettingsPayload {
  profile: {
    fullName: string;
    phone: string;
    email: string;
    avatarFileId: string | null;
    avatarUrl: string | null;
    centerName: string;
    subject: string;
    educationalStage: string;
    governorate: string;
    city: string;
    centerAddress: string;
    bio: string | null;
  };
  subscription: {
    packageNameAr: string;
    packageCode: string;
    startsAt: string;
    expiresAt: string;
    enabledFeatures: string[];
    isTrial?: boolean;
    isFreeFounder?: boolean;
    trialDaysLeft?: number | null;
  } | null;
  license: { licenseKey: string; status: string } | null;
  devices: Array<{
    id: string;
    deviceName: string;
    platform: string;
    status: string;
    lastSeenAt: string;
  }>;
}

export default function TeacherSettingsPage() {
  const [data, setData] = React.useState<SettingsPayload | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({
    fullName: "",
    centerName: "",
    subject: "",
    educationalStage: "",
    governorate: "",
    city: "",
    centerAddress: "",
    bio: "",
  });
  const [avatar, setAvatar] = React.useState<{
    fileId: string | null;
    url: string | null;
    uploadToken: string | null;
  }>({ fileId: null, url: null, uploadToken: null });

  const load = React.useCallback(async () => {
    const res = await fetch("/api/teacher/profile");
    const json = await res.json();
    if (res.ok && json.profile) {
      setData(json);
      setForm({
        fullName: json.profile.fullName || "",
        centerName: json.profile.centerName || "",
        subject: json.profile.subject || "",
        educationalStage: json.profile.educationalStage || "",
        governorate: json.profile.governorate || "",
        city: json.profile.city || "",
        centerAddress: json.profile.centerAddress || "",
        bio: json.profile.bio || "",
      });
      setAvatar({
        fileId: json.profile.avatarFileId || null,
        url: json.profile.avatarUrl || null,
        uploadToken: null,
      });
    }
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/teacher/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          avatarFileId: avatar.fileId,
          removeAvatar: avatar.fileId === null && avatar.url === null,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setFeedback(json.message);
        load();
      }
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return <div className="h-64 animate-pulse rounded-2xl bg-[#16223d]" />;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rwn-fade-up">
        <h1 className="text-xl sm:text-2xl font-extrabold text-white">الإعدادات</h1>
        <p className="text-xs sm:text-sm text-slate-400">
          تحديث بيانات ملفك الشخصي، صورتك، ومراجعة حالة اشتراكك وأجهزتك المفعلة.
        </p>
      </div>

      {feedback ? (
        <div className="rwn-fade-up rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-300">
          {feedback}
        </div>
      ) : null}

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 rwn-fade-up rwn-delay-1">
          <CardHeader>
            <CardTitle>بيانات المدرس والسنتر</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <AvatarUploader
                valueUrl={avatar.url}
                valueFileId={avatar.fileId}
                uploadToken={avatar.uploadToken}
                category="TEACHER_AVATAR"
                onChange={setAvatar}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>الاسم بالكامل</Label>
                  <Input
                    value={form.fullName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, fullName: e.target.value }))
                    }
                    required
                  />
                </div>
                <div>
                  <Label>اسم السنتر أو النشاط</Label>
                  <Input
                    value={form.centerName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, centerName: e.target.value }))
                    }
                    required
                  />
                </div>
                <div>
                  <Label>المادة الدراسية</Label>
                  <Select
                    value={form.subject}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, subject: e.target.value }))
                    }
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>المرحلة التعليمية</Label>
                  <Select
                    value={form.educationalStage}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        educationalStage: e.target.value,
                      }))
                    }
                  >
                    {EDUCATIONAL_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>المحافظة</Label>
                  <Select
                    value={form.governorate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, governorate: e.target.value }))
                    }
                  >
                    {EGYPT_GOVERNORATES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>المدينة</Label>
                  <Input
                    value={form.city}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, city: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>عنوان السنتر</Label>
                  <Input
                    value={form.centerAddress}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, centerAddress: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>نبذة تعريفية</Label>
                  <Textarea
                    value={form.bio}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bio: e.target.value }))
                    }
                  />
                </div>
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4 sm:space-y-6 rwn-fade-up rwn-delay-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-5 w-5 text-blue-400" />
                تفاصيل اشتراكك
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              {data.subscription ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">حالة الحساب:</span>
                    <Badge variant="success">مفعل وشغال</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">الباقة:</span>
                    <Badge>{data.subscription.packageNameAr}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">حالة الاشتراك:</span>
                    <strong className="text-emerald-300">
                      {data.subscription.isFreeFounder
                        ? "مجاني بالكامل (عرض أول ١٠٠ مدرس)"
                        : "مفعل وشغال"}
                    </strong>
                  </div>
                  {!data.subscription.isFreeFounder ? (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">تاريخ الانتهاء:</span>
                      <strong>{formatArDate(data.subscription.expiresAt)}</strong>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">المدة:</span>
                      <strong className="text-sky-300">مفتوح مدى الحياة</strong>
                    </div>
                  )}
                  <div className="mt-3 rounded-xl border border-emerald-500/30 bg-[#0b1529] p-3 space-y-2.5">
                    <div className="text-xs font-bold text-emerald-300">
                      {data.subscription.isFreeFounder
                        ? "أنت من أول ١٠٠ مدرس — المنصة مفتوحة لك مجاناً بالكامل! محتاج ميزة إضافية أو دعم فني؟"
                        : "محتاج مساعدة أو ترقية لحسابك؟ تواصل مع فريق RWN Tech على واتساب:"}
                    </div>
                    <TrialUpgradeCard />
                  </div>
                  {data.license ? (
                    <div className="mt-3 rounded-xl bg-[#0a1122] p-3 text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-slate-200">
                        <KeyRound className="h-3.5 w-3.5" />
                        مفتاح الترخيص
                      </div>
                      <code dir="ltr" className="block font-mono text-blue-300">
                        {data.license.licenseKey}
                      </code>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="text-slate-400">لا يوجد اشتراك نشط.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Laptop className="h-5 w-5 text-blue-400" />
                أجهزتك المسجلة ({data.devices.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.devices.length === 0 ? (
                <p className="text-xs text-slate-400">مفيش أجهزة مسجلة لسه.</p>
              ) : (
                data.devices.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl bg-[#0a1122] p-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-100">{d.deviceName}</div>
                      <div className="text-slate-400">
                        {d.platform === "WINDOWS_DESKTOP" ? "ويندوز ديسكتوب" : "ويب"}
                      </div>
                    </div>
                    <Badge variant={d.status === "ACTIVE" ? "success" : "danger"}>
                      {d.status === "ACTIVE" ? "مفعل" : "موقوف"}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <ChangePasswordCard />
        </div>
      </div>
    </div>
  );
}
