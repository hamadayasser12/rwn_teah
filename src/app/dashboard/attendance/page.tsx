"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Barcode,
  CheckCircle2,
  Search,
  UserCheck,
  UserX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CameraBarcodeScanner } from "@/components/camera-barcode-scanner";
import { ATTENDANCE_STATUS_LABELS, formatArDateTime } from "@/lib/utils";

interface LessonOption {
  id: string;
  title: string;
  lessonDate: string;
  startTime: string;
  group: { id: string; name: string };
}

interface RosterStudent {
  id: string;
  fullName: string;
  barcode: string;
  phone: string;
}

interface AttendanceRecord {
  id: string;
  studentId: string;
  status: string;
  method: string;
  scannedAt: string;
  student: RosterStudent;
}

function AttendancePageInner() {
  const searchParams = useSearchParams();
  const initialLessonId = searchParams.get("lessonId") || "";

  const [lessons, setLessons] = React.useState<LessonOption[]>([]);
  const [selectedLessonId, setSelectedLessonId] = React.useState(initialLessonId);
  const [roster, setRoster] = React.useState<RosterStudent[]>([]);
  const [records, setRecords] = React.useState<AttendanceRecord[]>([]);
  const [barcodeInput, setBarcodeInput] = React.useState("");
  const [manualSearch, setManualSearch] = React.useState("");
  const [allowCrossGroup, setAllowCrossGroup] = React.useState(false);
  const [scanResult, setScanResult] = React.useState<{
    ok: boolean;
    message: string;
    warning?: string | null;
  } | null>(null);

  const usbInputRef = React.useRef<HTMLInputElement>(null);

  const loadLessons = React.useCallback(async () => {
    const res = await fetch("/api/teacher/lessons");
    const data = await res.json();
    const list: LessonOption[] = data.lessons || [];
    setLessons(list);
    if (!selectedLessonId && list[0]) {
      setSelectedLessonId(list[0].id);
    }
  }, [selectedLessonId]);

  const loadLessonDetail = React.useCallback(async (lessonId: string) => {
    if (!lessonId) return;
    const res = await fetch(`/api/teacher/lessons/${lessonId}`);
    const data = await res.json();
    if (res.ok && data.lesson) {
      setRoster(data.lesson.group?.students || []);
      setRecords(data.lesson.attendance || []);
    }
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadLessons();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadLessons]);

  React.useEffect(() => {
    if (!selectedLessonId) return;
    const id = window.setTimeout(() => {
      void loadLessonDetail(selectedLessonId);
    }, 0);
    return () => window.clearTimeout(id);
  }, [selectedLessonId, loadLessonDetail]);

  const playTone = (ok: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ok ? "sine" : "sawtooth";
      osc.frequency.value = ok ? 880 : 220;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (ok ? 0.12 : 0.25));
    } catch {
      // Audio optional
    }
  };

  const submitBarcode = async (
    code: string,
    method: "BARCODE_USB" | "BARCODE_CAMERA"
  ) => {
    const cleaned = code.trim();
    if (!cleaned || !selectedLessonId) return;

    const res = await fetch("/api/teacher/attendance/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        barcode: cleaned,
        lessonId: selectedLessonId,
        method,
        allowCrossGroup,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      playTone(true);
      setScanResult({
        ok: true,
        message: `${data.message} — ${data.attendance.student.fullName}`,
        warning: data.unpaidWarning,
      });
      loadLessonDetail(selectedLessonId);
    } else {
      playTone(false);
      setScanResult({
        ok: false,
        message: data.error || "تعذر تسجيل الحضور",
      });
    }
    setBarcodeInput("");
    usbInputRef.current?.focus();
  };

  const markManual = async (
    studentId: string,
    status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED"
  ) => {
    if (!selectedLessonId) return;
    const res = await fetch("/api/teacher/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lessonId: selectedLessonId,
        studentId,
        status,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setScanResult({ ok: true, message: data.message });
      loadLessonDetail(selectedLessonId);
    }
  };

  const attendanceMap = new Map(records.map((r) => [r.studentId, r]));
  const filteredRoster = roster.filter(
    (s) =>
      !manualSearch.trim() ||
      s.fullName.toLowerCase().includes(manualSearch.toLowerCase()) ||
      s.barcode.toLowerCase().includes(manualSearch.toLowerCase()) ||
      s.phone.includes(manualSearch)
  );

  return (
    <div className="space-y-6">
      <div className="rwn-fade-up">
        <h1 className="text-xl sm:text-2xl font-extrabold text-white">
          الحضور والغياب بالباركود (Code 128)
        </h1>
        <p className="text-xs sm:text-sm text-slate-400">
          امسح كارت الطالب بجهاز USB Barcode أو بالكاميرا أو سجّل يدوياً مع منع التكرار تلقائياً.
        </p>
      </div>

      {/* Lesson Selector + Scanner Station */}
      <Card className="border-blue-500/35 rwn-fade-up rwn-delay-1">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Barcode className="h-5 w-5 text-blue-400" />
            محطة مسح الباركود السريع
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>اختار الحصة النشطة *</Label>
              <Select
                value={selectedLessonId}
                onChange={(e) => setSelectedLessonId(e.target.value)}
              >
                {lessons.length === 0 ? (
                  <option value="">لا توجد حصص — أنشئ حصة الأول</option>
                ) : (
                  lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title} ({l.group.name} - {l.startTime})
                    </option>
                  ))
                )}
              </Select>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitBarcode(barcodeInput, "BARCODE_USB");
              }}
            >
              <Label>ماسح الباركود USB (اكتب أو امسح واضغط Enter)</Label>
              <div className="flex gap-2">
                <Input
                  ref={usbInputRef}
                  dir="ltr"
                  autoFocus
                  placeholder="RWN-XXXXXXXX"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  disabled={!selectedLessonId}
                />
                <Button type="submit" disabled={!selectedLessonId || !barcodeInput.trim()}>
                  تسجيل
                </Button>
              </div>
            </form>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={allowCrossGroup}
              onChange={(e) => setAllowCrossGroup(e.target.checked)}
              className="rounded border-[#26385b]"
            />
            السماح بحضور طالب من مجموعة تانية (حصة تعويضية)
          </label>

          {selectedLessonId ? (
            <div className="pt-1">
              <CameraBarcodeScanner
                onDetected={(code) => submitBarcode(code, "BARCODE_CAMERA")}
              />
            </div>
          ) : null}

          {scanResult ? (
            <div
              className={`rounded-2xl border p-4 text-sm font-bold space-y-1 ${
                scanResult.ok
                  ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/12 text-rose-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {scanResult.ok ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0" />
                )}
                <span>{scanResult.message}</span>
              </div>
              {scanResult.warning ? (
                <div className="text-xs font-semibold text-amber-300 bg-amber-500/20 rounded-lg px-3 py-1.5 mt-1">
                  {scanResult.warning}
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Manual Roster & Live Attendance List */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>كشف طلاب المجموعة (تسجيل يدوي)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pr-9"
                placeholder="ابحث عن طالب بالاسم أو الباركود..."
                value={manualSearch}
                onChange={(e) => setManualSearch(e.target.value)}
              />
            </div>

            {filteredRoster.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                مفيش طلاب في المجموعة دي لسه.
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {filteredRoster.map((st) => {
                  const rec = attendanceMap.get(st.id);
                  return (
                    <div
                      key={st.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-[#1e2d4a] bg-[#0a1122]/80 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {st.fullName}
                        </div>
                        <div className="text-xs text-slate-400" dir="ltr">
                          {st.barcode}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rec ? (
                          <Badge
                            variant={
                              rec.status === "PRESENT"
                                ? "success"
                                : rec.status === "ABSENT"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {ATTENDANCE_STATUS_LABELS[rec.status]}
                          </Badge>
                        ) : null}
                        <Button
                          size="sm"
                          variant={rec?.status === "PRESENT" ? "default" : "outline"}
                          onClick={() => markManual(st.id, "PRESENT")}
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          حاضر
                        </Button>
                        <Button
                          size="sm"
                          variant={rec?.status === "ABSENT" ? "destructive" : "ghost"}
                          onClick={() => markManual(st.id, "ABSENT")}
                        >
                          <UserX className="h-3.5 w-3.5" />
                          غائب
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>سجل الحضور المسجل في الحصة ({records.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                لسه مفيش حضور متسجل في الحصة دي.
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {records.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-[#1e2d4a] px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <div className="font-bold text-white">
                        {r.student.fullName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {r.student.barcode} • {formatArDateTime(r.scannedAt)}
                      </div>
                    </div>
                    <Badge
                      variant={
                        r.status === "PRESENT"
                          ? "success"
                          : r.status === "ABSENT"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {ATTENDANCE_STATUS_LABELS[r.status]}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function AttendancePage() {
  return (
    <React.Suspense
      fallback={<div className="h-64 animate-pulse rounded-2xl bg-[#16223d]" />}
    >
      <AttendancePageInner />
    </React.Suspense>
  );
}

