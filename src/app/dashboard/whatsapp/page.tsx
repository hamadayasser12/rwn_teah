"use client";

import * as React from "react";
import {
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Save,
  Send,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatArDateTime } from "@/lib/utils";

interface WaConfig {
  enabled: boolean;
  provider: "META_CLOUD" | "ULTRAMSG" | "WEBHOOK";
  apiUrl: string;
  apiToken: string;
  phoneNumberId: string;
  autoOnAttendance: boolean;
  autoOnAbsent: boolean;
  autoOnExamGrade: boolean;
  autoOnPayment: boolean;
}

interface WaLog {
  id: string;
  recipientPhone: string;
  eventType: string;
  messageBody: string;
  status: string;
  providerResponse: string | null;
  createdAt: string;
  student: { id: string; fullName: string } | null;
}

export default function WhatsAppAutomationPage() {
  const [isEnabledInPlan, setIsEnabledInPlan] = React.useState(true);
  const [config, setConfig] = React.useState<WaConfig>({
    enabled: true,
    provider: "WEBHOOK",
    apiUrl: "",
    apiToken: "",
    phoneNumberId: "",
    autoOnAttendance: true,
    autoOnAbsent: true,
    autoOnExamGrade: true,
    autoOnPayment: true,
  });
  const [logs, setLogs] = React.useState<WaLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [testPhone, setTestPhone] = React.useState("");
  const [testMsg, setTestMsg] = React.useState("رسالة تجريبية تلقائية من منصة RWN Teacher OS ✅");
  const [sendingTest, setSendingTest] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/whatsapp");
      const data = await res.json();
      if (res.ok) {
        setIsEnabledInPlan(Boolean(data.isEnabledInPlan));
        if (data.config) {
          setConfig({
            enabled: Boolean(data.config.enabled),
            provider: data.config.provider || "WEBHOOK",
            apiUrl: data.config.apiUrl || "",
            apiToken: data.config.apiToken || "",
            phoneNumberId: data.config.phoneNumberId || "",
            autoOnAttendance: Boolean(data.config.autoOnAttendance),
            autoOnAbsent: Boolean(data.config.autoOnAbsent),
            autoOnExamGrade: Boolean(data.config.autoOnExamGrade),
            autoOnPayment: Boolean(data.config.autoOnPayment),
          });
        }
        setLogs(data.logs || []);
      }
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/teacher/whatsapp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر حفظ الإعدادات");
        return;
      }
      setFeedback("تم حفظ إعدادات الإرسال التلقائي للواتساب بنجاح!");
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!testPhone.trim()) return;
    setSendingTest(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/teacher/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: testPhone, message: testMsg }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر الإرسال");
        return;
      }
      setFeedback(`حالة الرسالة التجريبية: ${data.result?.status || "تم"}`);
      await load();
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <MessageCircle className="h-6 w-6 text-emerald-400" />
          إشعارات واتساب التلقائية لأولياء الأمور
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          النظام بيبعت رسائل واتساب تلقائياً لولي الأمر أول ما يتسجل حضور أو غياب أو درجة امتحان أو دفعة مالية — بدون أي تدخل يدوي.
        </p>
      </div>

      {!isEnabledInPlan ? (
        <Card className="border-amber-500/35 bg-amber-500/10">
          <CardContent className="p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-extrabold text-amber-200 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-400" />
                الميزة دي متاحة في الباقة المميزة (PREMIUM)
              </div>
              <p className="text-xs text-amber-100/80">
                رقّي باقتك للباقة المميزة من الإعدادات أو تواصل مع دعم RWN Tech على 01032190560 لتفعيل الإرسال التلقائي.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-sm font-bold text-rose-300">
          {error}
        </div>
      ) : null}

      {feedback ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-sm font-bold text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">إعدادات الإرسال التلقائي</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { key: "enabled", label: "تفعيل الإرسال التلقائي" },
                  { key: "autoOnAttendance", label: "عند تسجيل الحضور" },
                  { key: "autoOnAbsent", label: "عند تسجيل الغياب" },
                  { key: "autoOnExamGrade", label: "عند رصد درجة امتحان" },
                  { key: "autoOnPayment", label: "عند تسجيل دفعة مالية" },
                ].map((item) => {
                  const k = item.key as keyof WaConfig;
                  return (
                    <label
                      key={item.key}
                      className="flex items-center gap-2 rounded-xl border border-[#243554] bg-[#0a1224] px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(config[k])}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, [k]: e.target.checked }))
                        }
                        className="accent-emerald-500"
                      />
                      <span>{item.label}</span>
                    </label>
                  );
                })}
              </div>

              <div>
                <Label>بوابة الإرسال التلقائي</Label>
                <select
                  value={config.provider}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      provider: e.target.value as WaConfig["provider"],
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-[#243554] bg-[#0a1224] px-3 text-sm text-white"
                >
                  <option value="META_CLOUD">Meta WhatsApp Cloud API (رسمي)</option>
                  <option value="ULTRAMSG">UltraMsg API</option>
                  <option value="WEBHOOK">Webhook مخصص (n8n / Evolution API / WaSender)</option>
                </select>
              </div>

              {config.provider === "META_CLOUD" ? (
                <div>
                  <Label>Phone Number ID (من Meta Developers)</Label>
                  <Input
                    dir="ltr"
                    value={config.phoneNumberId}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, phoneNumberId: e.target.value }))
                    }
                    placeholder="123456789012345"
                  />
                </div>
              ) : (
                <div>
                  <Label>رابط الـ API / Webhook URL</Label>
                  <Input
                    dir="ltr"
                    value={config.apiUrl}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, apiUrl: e.target.value }))
                    }
                    placeholder="https://api.ultramsg.com/instanceXXXX أو رابط Webhook"
                  />
                </div>
              )}

              <div>
                <Label>مفتاح الربط (API Token)</Label>
                <Input
                  dir="ltr"
                  type="password"
                  value={config.apiToken}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, apiToken: e.target.value }))
                  }
                  placeholder="••••••••••••"
                />
              </div>

              <Button type="submit" disabled={saving || !isEnabledInPlan}>
                <Save className="h-4 w-4" />
                {saving ? "جاري الحفظ..." : "حفظ الإعدادات"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">تجربة إرسال رسالة فورية</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>رقم الموبايل</Label>
              <Input
                dir="ltr"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="01012345678"
              />
            </div>
            <div>
              <Label>نص الرسالة</Label>
              <Input
                value={testMsg}
                onChange={(e) => setTestMsg(e.target.value)}
              />
            </div>
            <Button
              onClick={handleSendTest}
              disabled={sendingTest || !isEnabledInPlan}
              className="w-full"
            >
              <Send className="h-4 w-4" />
              {sendingTest ? "جاري الإرسال..." : "إرسال رسالة تجريبية الآن"}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">سجل رسائل الواتساب التلقائية</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-xs text-slate-400">جاري التحميل...</div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              لسه مفيش رسائل واتساب مسجلة. أول ما تسجل حضور أو درجة امتحان هتظهر هنا تلقائياً.
            </div>
          ) : (
            <div className="space-y-2.5">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-[#1e2d4a] bg-[#0a1224] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-white">
                      {log.student?.fullName || "ولي أمر"}{" "}
                      <span className="text-sky-300 font-normal" dir="ltr">
                        (+{log.recipientPhone})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          log.status === "SENT"
                            ? "success"
                            : log.status === "FAILED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {log.status === "SENT"
                          ? "تم الإرسال تلقائياً ✓"
                          : log.status === "FAILED"
                            ? "فشل الإرسال"
                            : "في الانتظار"}
                      </Badge>
                      <a
                        href={`https://wa.me/${log.recipientPhone}?text=${encodeURIComponent(log.messageBody)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        فتح واتساب
                      </a>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                    {log.messageBody}
                  </p>
                  <div className="text-[11px] text-slate-500">
                    {formatArDateTime(log.createdAt)}
                    {log.providerResponse ? ` • ${log.providerResponse}` : ""}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
