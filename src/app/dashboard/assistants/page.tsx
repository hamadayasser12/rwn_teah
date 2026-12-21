"use client";

import * as React from "react";
import {
  CheckCircle2,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserCog,
  UserX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Permissions {
  students: boolean;
  groups: boolean;
  lessons: boolean;
  attendance: boolean;
  payments: boolean;
  exams: boolean;
  reports: boolean;
}

interface AssistantItem {
  id: string;
  jobTitle: string;
  isActive: boolean;
  permissionsJson: Permissions;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    isActive: boolean;
    lastLoginAt: string | null;
  };
}

const PERM_LABELS: Array<{ key: keyof Permissions; label: string }> = [
  { key: "attendance", label: "الحضور والباركود" },
  { key: "students", label: "إدارة الطلاب" },
  { key: "groups", label: "المجموعات" },
  { key: "lessons", label: "الحصص" },
  { key: "payments", label: "المدفوعات والإيصالات" },
  { key: "exams", label: "الامتحانات" },
  { key: "reports", label: "التقارير المالية" },
];

export default function AssistantsPage() {
  const [assistants, setAssistants] = React.useState<AssistantItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState(false);

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [jobTitle, setJobTitle] = React.useState("سكرتير / مساعد");
  const [permissions, setPermissions] = React.useState<Permissions>({
    students: true,
    groups: true,
    lessons: true,
    attendance: true,
    payments: true,
    exams: true,
    reports: false,
  });
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/assistants");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر تحميل المساعدين");
        return;
      }
      setAssistants(data.assistants || []);
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/teacher/assistants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
          jobTitle,
          permissions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إضافة المساعد");
        return;
      }
      setSuccess("تم إنشاء حساب المساعد بنجاح! يقدر يسجل دخول فوراً ببياناته.");
      setFullName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setShowForm(false);
      await load();
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: AssistantItem) => {
    const res = await fetch(`/api/teacher/assistants/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !item.isActive }),
    });
    if (res.ok) {
      await load();
    }
  };

  const deleteAssistant = async (item: AssistantItem) => {
    if (!confirm(`هل أنت متأكد من حذف حساب المساعد "${item.user.fullName}"؟`)) return;
    const res = await fetch(`/api/teacher/assistants/${item.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <UserCog className="h-6 w-6 text-blue-400" />
            المساعدين والسكرتارية
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            أنشئ حسابات للسكرتارية والمساعدين بصلاحيات محددة لتسجيل الحضور والمدفوعات بدون المساس بإعداداتك أو اشتراكك.
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)}>
          <Plus className="h-4 w-4" />
          {showForm ? "إغلاق النموذج" : "إضافة مساعد / سكرتير"}
        </Button>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-sm font-bold text-rose-300">
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-sm font-bold text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {success}
        </div>
      ) : null}

      {showForm ? (
        <Card className="border-blue-500/30">
          <CardHeader>
            <CardTitle className="text-base">بيانات المساعد الجديد</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>الاسم الكامل</Label>
                  <Input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثال: أ/ أحمد علي"
                  />
                </div>
                <div>
                  <Label>المسمى الوظيفي</Label>
                  <Input
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="سكرتير / مساعد"
                  />
                </div>
                <div>
                  <Label>رقم الموبايل</Label>
                  <Input
                    dir="ltr"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01012345678"
                  />
                </div>
                <div>
                  <Label>البريد الإلكتروني</Label>
                  <Input
                    dir="ltr"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="assistant@center.com"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>كلمة المرور (٨ حروف أو أرقام على الأقل)</Label>
                  <Input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Shield className="h-4 w-4 text-blue-400" />
                  صلاحيات المساعد
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {PERM_LABELS.map((p) => (
                    <label
                      key={p.key}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition-colors ${
                        permissions[p.key]
                          ? "border-blue-500/50 bg-blue-600/15 text-white"
                          : "border-[#1e2d4a] bg-[#0a1224] text-slate-400"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={permissions[p.key]}
                        onChange={(e) =>
                          setPermissions((prev) => ({
                            ...prev,
                            [p.key]: e.target.checked,
                          }))
                        }
                        className="accent-blue-500"
                      />
                      <span>{p.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? "جاري الحفظ..." : "إنشاء حساب المساعد"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <div className="text-center py-12 text-sm text-slate-400">جاري التحميل...</div>
      ) : assistants.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <UserCog className="h-10 w-10 text-slate-500 mx-auto" />
            <div className="text-sm font-bold text-white">مفيش مساعدين مضافين حالياً</div>
            <p className="text-xs text-slate-400">
              أضف سكرتير أو مساعد عشان يسجل الحضور بالباركود ويحصّل المدفوعات بدلاً عنك.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {assistants.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-extrabold text-white">
                      {item.user.fullName}
                    </div>
                    <div className="text-xs text-slate-400">{item.jobTitle}</div>
                    <div className="text-xs text-sky-300 mt-1" dir="ltr">
                      {item.user.phone} • {item.user.email}
                    </div>
                  </div>
                  <Badge variant={item.isActive ? "success" : "danger"}>
                    {item.isActive ? "نشط" : "موقوف"}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PERM_LABELS.filter((p) => item.permissionsJson?.[p.key]).map((p) => (
                    <span
                      key={p.key}
                      className="rounded-lg border border-[#243554] bg-[#0a1224] px-2 py-0.5 text-[11px] font-semibold text-slate-300"
                    >
                      {p.label}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#1e2d4a]">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleActive(item)}
                  >
                    {item.isActive ? (
                      <>
                        <UserX className="h-3.5 w-3.5 text-amber-400" />
                        إيقاف مؤقت
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                        تفعيل الحساب
                      </>
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-400 hover:bg-rose-500/10"
                    onClick={() => deleteAssistant(item)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
