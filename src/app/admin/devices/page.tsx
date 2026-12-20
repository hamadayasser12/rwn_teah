"use client";

import * as React from "react";
import { Ban, CheckCircle2, Laptop, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatArDateTime } from "@/lib/utils";

interface DeviceRow {
  id: string;
  teacherId: string;
  deviceFingerprint: string;
  deviceName: string;
  platform: string;
  status: "ACTIVE" | "BLOCKED" | "REVOKED";
  lastSeenAt: string;
  teacher: {
    profile: { fullName: string; centerName: string } | null;
  };
}

export default function AdminDevicesPage() {
  const [devices, setDevices] = React.useState<DeviceRow[]>([]);
  const [teachers, setTeachers] = React.useState<
    Array<{ id: string; profile: { fullName: string; centerName: string } | null }>
  >([]);
  const [open, setOpen] = React.useState(false);
  const [replaceTarget, setReplaceTarget] = React.useState<DeviceRow | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({
    teacherId: "",
    deviceName: "",
    deviceFingerprint: "",
    platform: "WINDOWS_DESKTOP",
  });

  const loadData = React.useCallback(async () => {
    const [dRes, tRes] = await Promise.all([
      fetch("/api/admin/devices"),
      fetch("/api/admin/teachers?status=APPROVED"),
    ]);
    const dJson = await dRes.json();
    const tJson = await tRes.json();
    setDevices(dJson.devices || []);
    setTeachers(tJson.teachers || []);
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const deviceAction = async (id: string, action: "BLOCK" | "REVOKE" | "ACTIVATE") => {
    const res = await fetch(`/api/admin/devices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      loadData();
    }
  };

  const registerDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        teacherId: replaceTarget ? replaceTarget.teacherId : form.teacherId,
        replaceDeviceId: replaceTarget ? replaceTarget.id : null,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setOpen(false);
      setReplaceTarget(null);
      setForm({
        teacherId: "",
        deviceName: "",
        deviceFingerprint: "",
        platform: "WINDOWS_DESKTOP",
      });
      loadData();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">
            إدارة الأجهزة والتراخيص
          </h1>
          <p className="text-sm text-slate-400">
            تسجيل، حظر، إلغاء تفعيل، أو استبدال أجهزة المدرسين على الويب وويندوز.
          </p>
        </div>
        <Button
          onClick={() => {
            setReplaceTarget(null);
            setOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          تسجيل جهاز جديد
        </Button>
      </div>

      {feedback ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-bold text-emerald-300">
          {feedback}
        </div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-[#0a1122] border-b border-[#1e2d4a] text-xs font-bold text-slate-300">
              <tr>
                <th className="px-4 py-3">الجهاز</th>
                <th className="px-4 py-3">المدرس</th>
                <th className="px-4 py-3">المنصة</th>
                <th className="px-4 py-3">آخر ظهور</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2d4a]">
              {devices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    مفيش أجهزة مسجلة حالياً.
                  </td>
                </tr>
              ) : (
                devices.map((d) => (
                  <tr key={d.id} className="hover:bg-[#0a1122]/80">
                    <td className="px-4 py-3">
                      <div className="font-bold text-white flex items-center gap-2">
                        <Laptop className="h-4 w-4 text-slate-400" />
                        {d.deviceName}
                      </div>
                      <code dir="ltr" className="text-[11px] text-slate-400">
                        {d.deviceFingerprint}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-bold">{d.teacher.profile?.fullName}</div>
                      <div className="text-slate-400">
                        {d.teacher.profile?.centerName}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {d.platform === "WINDOWS_DESKTOP" ? "ويندوز ديسكتوب" : "ويب"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {formatArDateTime(d.lastSeenAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          d.status === "ACTIVE"
                            ? "success"
                            : d.status === "BLOCKED"
                              ? "danger"
                              : "secondary"
                        }
                      >
                        {d.status === "ACTIVE"
                          ? "مفعل"
                          : d.status === "BLOCKED"
                            ? "محظور"
                            : "ملغي"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {d.status === "ACTIVE" ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setReplaceTarget(d);
                                setOpen(true);
                              }}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              استبدال
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => deviceAction(d.id, "BLOCK")}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              حظر
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => deviceAction(d.id, "ACTIVATE")}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            إعادة تفعيل
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={
          replaceTarget
            ? `استبدال الجهاز: ${replaceTarget.deviceName}`
            : "تسجيل جهاز مصرح به"
        }
      >
        <form onSubmit={registerDevice} className="space-y-4">
          {!replaceTarget ? (
            <div>
              <Label>المدرس *</Label>
              <Select
                required
                value={form.teacherId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, teacherId: e.target.value }))
                }
              >
                <option value="">اختار المدرس...</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.profile?.fullName} ({t.profile?.centerName})
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div>
            <Label>اسم الجهاز الجديد *</Label>
            <Input
              required
              placeholder="مثال: لابتوب السنتر الرئيسي"
              value={form.deviceName}
              onChange={(e) =>
                setForm((p) => ({ ...p, deviceName: e.target.value }))
              }
            />
          </div>
          <div>
            <Label>بصمة الجهاز (Device Fingerprint) *</Label>
            <Input
              dir="ltr"
              required
              placeholder="win-desktop-001"
              value={form.deviceFingerprint}
              onChange={(e) =>
                setForm((p) => ({ ...p, deviceFingerprint: e.target.value }))
              }
            />
          </div>
          <div>
            <Label>المنصة</Label>
            <Select
              value={form.platform}
              onChange={(e) =>
                setForm((p) => ({ ...p, platform: e.target.value }))
              }
            >
              <option value="WINDOWS_DESKTOP">ويندوز ديسكتوب</option>
              <option value="WEB">متصفح ويب</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit">حفظ الجهاز</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
