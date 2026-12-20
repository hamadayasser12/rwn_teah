"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Clock, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AvatarUploader } from "@/components/avatar-uploader";
import {
  EDUCATIONAL_STAGES,
  EGYPT_GOVERNORATES,
  SUBJECTS,
  TEACHER_STATUS_LABELS,
} from "@/lib/utils";

interface StatusData {
  status: string;
  rejectionReason: string | null;
  allowResubmission: boolean;
  infoRequestMessage: string | null;
  suspensionReason: string | null;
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
  } | null;
}

export default function RegistrationStatusPage() {
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statusData, setStatusData] = React.useState<StatusData | null>(null);
  const [resubmitMsg, setResubmitMsg] = React.useState<string | null>(null);

  const [editForm, setEditForm] = React.useState({
    fullName: "",
    phone: "",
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

  const checkStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResubmitMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/registration/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر الاستعلام عن الحالة");
        return;
      }
      setStatusData(data);
      if (data.profile) {
        setEditForm({
          fullName: data.profile.fullName || "",
          phone: data.profile.phone || "",
          centerName: data.profile.centerName || "",
          subject: data.profile.subject || SUBJECTS[0],
          educationalStage: data.profile.educationalStage || EDUCATIONAL_STAGES[2],
          governorate: data.profile.governorate || EGYPT_GOVERNORATES[0],
          city: data.profile.city || "",
          centerAddress: data.profile.centerAddress || "",
          bio: data.profile.bio || "",
        });
        setAvatar({
          fileId: data.profile.avatarFileId || null,
          url: data.profile.avatarUrl || null,
          uploadToken: null,
        });
      }
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setLoading(false);
    }
  };

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/registration/resubmit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          ...editForm,
          avatarFileId: avatar.fileId,
          avatarUrl: avatar.url,
          avatarUploadToken: avatar.uploadToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إعادة إرسال الطلب");
        return;
      }
      setResubmitMsg(data.message);
      setStatusData((prev) =>
        prev
          ? { ...prev, status: "PENDING_APPROVAL", rejectionReason: null, infoRequestMessage: null }
          : prev
      );
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setLoading(false);
    }
  };

  const canResubmit =
    statusData &&
    (statusData.status === "NEEDS_INFORMATION" ||
      (statusData.status === "REJECTED" && statusData.allowResubmission));

  return (
    <div className="min-h-screen bg-[#0a1122] py-10 px-4">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-blue-400"
        >
          <ArrowRight className="h-4 w-4" />
          الرجوع للرئيسية
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>متابعة حالة طلب التسجيل</CardTitle>
            <CardDescription>
              دخل بياناتك عشان تعرف حالة طلبك أو تستكمل أي بيانات مطلوبة من إدارة RWN Tech.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={checkStatus} className="space-y-4">
              {error ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/12 p-3 text-sm font-semibold text-rose-300">
                  {error}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="identifier">البريد الإلكتروني أو الموبايل</Label>
                  <Input
                    id="identifier"
                    dir="ltr"
                    required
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
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" disabled={loading}>
                {loading ? "جاري البحث..." : "اعرض حالة طلبي"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {resubmitMsg ? (
          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/12 p-4 text-sm font-semibold text-emerald-300">
            {resubmitMsg}
          </div>
        ) : null}

        {statusData ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle>حالة طلبك الحالية</CardTitle>
                <Badge
                  variant={
                    statusData.status === "APPROVED"
                      ? "success"
                      : statusData.status === "REJECTED" ||
                          statusData.status === "SUSPENDED"
                        ? "danger"
                        : "warning"
                  }
                >
                  {TEACHER_STATUS_LABELS[statusData.status] || statusData.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {statusData.status === "PENDING_APPROVAL" ? (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/12 p-4 text-sm text-amber-200">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-bold">حسابك مستني موافقة إدارة RWN Tech</div>
                    <p className="mt-1">طلبك تحت المراجعة وهنبلغك أول ما يتم القبول وتفعيل الباقة.</p>
                  </div>
                </div>
              ) : null}

              {statusData.status === "APPROVED" ? (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/12 p-4 text-sm text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                  <div className="space-y-2">
                    <div className="font-bold">تم قبول حسابك وتفعيله بنجاح!</div>
                    <Link href="/login">
                      <Button size="sm">سجّل دخول دلوقتي</Button>
                    </Link>
                  </div>
                </div>
              ) : null}

              {statusData.status === "NEEDS_INFORMATION" ? (
                <div className="flex items-start gap-3 rounded-xl border border-sky-500/35 bg-sky-500/12 p-4 text-sm text-sky-200">
                  <Info className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-bold">رسالة من إدارة RWN Tech:</div>
                    <p className="mt-1">{statusData.infoRequestMessage}</p>
                  </div>
                </div>
              ) : null}

              {statusData.status === "REJECTED" ? (
                <div className="flex items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-500/12 p-4 text-sm text-rose-200">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-bold">سبب الرفض:</div>
                    <p className="mt-1">{statusData.rejectionReason || "تم رفض الطلب"}</p>
                  </div>
                </div>
              ) : null}

              {statusData.status === "SUSPENDED" ? (
                <div className="flex items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-500/12 p-4 text-sm text-rose-200">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-bold">حسابك موقوف حالياً</div>
                    <p className="mt-1">
                      {statusData.suspensionReason ||
                        "تواصل مع إدارة RWN Tech لمزيد من التفاصيل."}
                    </p>
                  </div>
                </div>
              ) : null}

              {canResubmit ? (
                <form
                  onSubmit={handleResubmit}
                  className="space-y-4 border-t border-[#1e2d4a] pt-5"
                >
                  <h3 className="text-base font-bold text-white">
                    تحديث البيانات وإعادة إرسال الطلب
                  </h3>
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
                        value={editForm.fullName}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, fullName: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <Label>رقم الموبايل</Label>
                      <Input
                        dir="ltr"
                        value={editForm.phone}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, phone: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <Label>اسم السنتر</Label>
                      <Input
                        value={editForm.centerName}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, centerName: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <Label>المادة الدراسية</Label>
                      <Select
                        value={editForm.subject}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, subject: e.target.value }))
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
                        value={editForm.educationalStage}
                        onChange={(e) =>
                          setEditForm((p) => ({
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
                        value={editForm.governorate}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, governorate: e.target.value }))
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
                        value={editForm.city}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, city: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <Label>عنوان السنتر</Label>
                      <Input
                        value={editForm.centerAddress}
                        onChange={(e) =>
                          setEditForm((p) => ({
                            ...p,
                            centerAddress: e.target.value,
                          }))
                        }
                        required
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label>نبذة تعريفية</Label>
                      <Textarea
                        value={editForm.bio}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, bio: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  <Button type="submit" disabled={loading}>
                    {loading ? "جاري الإرسال..." : "حفظ وإعادة إرسال للمراجعة"}
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
