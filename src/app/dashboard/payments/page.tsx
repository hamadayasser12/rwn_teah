"use client";

import * as React from "react";
import { CreditCard, Plus, Printer, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { AnimatedNumber } from "@/components/animated-number";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  currentBillingMonth,
  formatArDateTime,
  formatEgp,
} from "@/lib/utils";

interface PaymentRow {
  id: string;
  amountDue: number;
  amountPaid: number;
  remainingAmount: number;
  status: "PAID" | "PARTIAL" | "UNPAID";
  billingMonth: string;
  paymentMethod: string;
  receiptNumber: string;
  paidAt: string;
  notes: string | null;
  student: { id: string; fullName: string; phone: string; barcode: string };
  group: { id: string; name: string } | null;
}

interface StudentOpt {
  id: string;
  fullName: string;
  groupId: string | null;
  group: { id: string; name: string; monthlyFee: number } | null;
}

export default function PaymentsPage() {
  const [payments, setPayments] = React.useState<PaymentRow[]>([]);
  const [summary, setSummary] = React.useState({
    totalDue: 0,
    totalPaid: 0,
    totalRemaining: 0,
    count: 0,
  });
  const [students, setStudents] = React.useState<StudentOpt[]>([]);
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [monthFilter, setMonthFilter] = React.useState("ALL");
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [receipt, setReceipt] = React.useState<PaymentRow | null>(null);
  const [settleRow, setSettleRow] = React.useState<PaymentRow | null>(null);
  const [extraAmount, setExtraAmount] = React.useState("");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    studentId: "",
    amountDue: "300",
    amountPaid: "300",
    billingMonth: currentBillingMonth(),
    paymentMethod: "CASH",
    notes: "",
  });

  const loadData = React.useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusFilter !== "ALL") qs.set("status", statusFilter);
    if (monthFilter !== "ALL") qs.set("billingMonth", monthFilter);

    const [pRes, sRes] = await Promise.all([
      fetch(`/api/teacher/payments?${qs.toString()}`),
      fetch("/api/teacher/students?status=ACTIVE"),
    ]);
    const pJson = await pRes.json();
    const sJson = await sRes.json();
    setPayments(pJson.payments || []);
    setSummary(
      pJson.summary || { totalDue: 0, totalPaid: 0, totalRemaining: 0, count: 0 }
    );
    setStudents(sJson.students || []);
  }, [statusFilter, monthFilter]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const handleStudentChange = (studentId: string) => {
    const st = students.find((s) => s.id === studentId);
    const fee = st?.group?.monthlyFee ?? 300;
    setForm((p) => ({
      ...p,
      studentId,
      amountDue: String(fee),
      amountPaid: String(fee),
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/teacher/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          amountDue: Number(form.amountDue),
          amountPaid: Number(form.amountPaid),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(data.message);
        setOpen(false);
        setReceipt(data.payment);
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleRow || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/teacher/payments/${settleRow.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extraAmount: Number(extraAmount) }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(data.message);
        setSettleRow(null);
        setExtraAmount("");
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print rwn-fade-up flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">المدفوعات</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            تسجيل الاشتراكات، الدفع الجزئي، متابعة المتأخرات، وطباعة الإيصالات.
          </p>
        </div>
        <Button
          className="w-full sm:w-auto"
          onClick={() => {
            if (students[0] && !form.studentId) {
              handleStudentChange(students[0].id);
            }
            setOpen(true);
          }}
          disabled={students.length === 0}
        >
          <Plus className="h-4 w-4" />
          تسجيل دفع جديد
        </Button>
      </div>

      {feedback ? (
        <div className="no-print rwn-fade-up rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-300">
          {feedback}
        </div>
      ) : null}

      <div className="no-print grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4 rwn-fade-up rwn-delay-1">
        <Card>
          <CardContent className="p-3.5 sm:p-5">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-400">إجمالي التحصيل</div>
            <div className="mt-1 text-lg sm:text-2xl font-extrabold text-emerald-400 truncate">
              <AnimatedNumber value={summary.totalPaid} isCurrency />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 sm:p-5">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-400">المبالغ المتأخرة</div>
            <div className="mt-1 text-lg sm:text-2xl font-extrabold text-amber-400 truncate">
              <AnimatedNumber value={summary.totalRemaining} isCurrency />
            </div>
          </CardContent>
        </Card>
        <Card className="col-span-2 sm:col-span-1">
          <CardContent className="p-3.5 sm:p-5 flex sm:block items-center justify-between">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-400">عدد الإيصالات</div>
            <div className="sm:mt-1 text-lg sm:text-2xl font-extrabold text-white">
              <AnimatedNumber value={summary.count} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="no-print rwn-fade-up rwn-delay-2">
        <CardContent className="p-3 sm:p-4 grid gap-2.5 sm:gap-3 sm:grid-cols-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">كل حالات الدفع</option>
            <option value="PAID">مدفوع بالكامل</option>
            <option value="PARTIAL">دفع جزئي</option>
            <option value="UNPAID">غير مدفوع</option>
          </Select>
          <Input
            type="month"
            value={monthFilter === "ALL" ? "" : monthFilter}
            onChange={(e) => setMonthFilter(e.target.value || "ALL")}
          />
        </CardContent>
      </Card>

      {/* Mobile Payments Cards */}
      <div className="no-print md:hidden space-y-2.5 rwn-fade-up rwn-delay-3">
        {payments.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-slate-400">
              مفيش مدفوعات مسجلة حالياً.
            </CardContent>
          </Card>
        ) : (
          payments.map((p) => (
            <Card key={p.id} className="overflow-hidden active:scale-[0.99] transition-transform">
              <CardContent className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold text-white truncate">
                      {p.student.fullName}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {p.group?.name || "—"} • شهر {p.billingMonth} •{" "}
                      {PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod}
                    </div>
                  </div>
                  <Badge
                    variant={
                      p.status === "PAID"
                        ? "success"
                        : p.status === "PARTIAL"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {PAYMENT_STATUS_LABELS[p.status]}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#0a1122] p-2.5 text-center text-[11px]">
                  <div>
                    <div className="text-slate-400">المطلوب</div>
                    <div className="font-bold text-slate-100 mt-0.5">
                      {formatEgp(p.amountDue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">المدفوع</div>
                    <div className="font-bold text-emerald-400 mt-0.5">
                      {formatEgp(p.amountPaid)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">المتبقي</div>
                    <div className="font-bold text-amber-400 mt-0.5">
                      {formatEgp(p.remainingAmount)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#1e2d4a]">
                  <span className="font-mono text-[10px] text-slate-400">
                    {p.receiptNumber}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {p.remainingAmount > 0 ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => {
                          setSettleRow(p);
                          setExtraAmount(String(p.remainingAmount));
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        سداد المتبقي
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs"
                      onClick={() => setReceipt(p)}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      إيصال
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Desktop Payments Table */}
      <Card className="no-print hidden md:block overflow-hidden rwn-fade-up rwn-delay-3">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-[#0a1122] border-b border-[#1e2d4a] text-xs font-bold text-slate-300">
              <tr>
                <th className="px-4 py-3">الإيصال</th>
                <th className="px-4 py-3">الطالب</th>
                <th className="px-4 py-3">الشهر</th>
                <th className="px-4 py-3">المطلوب</th>
                <th className="px-4 py-3">المدفوع</th>
                <th className="px-4 py-3">المتبقي</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2d4a]">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">
                    مفيش مدفوعات مسجلة حالياً.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#0a1122]/80">
                    <td className="px-4 py-3 font-mono text-xs">{p.receiptNumber}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-white">{p.student.fullName}</div>
                      <div className="text-xs text-slate-400">
                        {p.group?.name || "—"} •{" "}
                        {PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">{p.billingMonth}</td>
                    <td className="px-4 py-3 font-semibold">{formatEgp(p.amountDue)}</td>
                    <td className="px-4 py-3 font-bold text-emerald-400">
                      {formatEgp(p.amountPaid)}
                    </td>
                    <td className="px-4 py-3 font-bold text-amber-400">
                      {formatEgp(p.remainingAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          p.status === "PAID"
                            ? "success"
                            : p.status === "PARTIAL"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {PAYMENT_STATUS_LABELS[p.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.remainingAmount > 0 ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSettleRow(p);
                              setExtraAmount(String(p.remainingAmount));
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            سداد المتبقي
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setReceipt(p)}
                          title="طباعة الإيصال"
                        >
                          <Printer className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* New Payment Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title="تسجيل دفع اشتراك">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>الطالب *</Label>
            <Select
              required
              value={form.studentId}
              onChange={(e) => handleStudentChange(e.target.value)}
            >
              <option value="">اختار الطالب...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} {s.group ? `(${s.group.name})` : ""}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>المبلغ المطلوب (ج.م) *</Label>
              <Input
                type="number"
                min={1}
                required
                value={form.amountDue}
                onChange={(e) =>
                  setForm((p) => ({ ...p, amountDue: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>المبلغ المدفوع دلوقتي (ج.م) *</Label>
              <Input
                type="number"
                min={0}
                required
                value={form.amountPaid}
                onChange={(e) =>
                  setForm((p) => ({ ...p, amountPaid: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>عن شهر *</Label>
              <Input
                type="month"
                required
                value={form.billingMonth}
                onChange={(e) =>
                  setForm((p) => ({ ...p, billingMonth: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>طريقة الدفع *</Label>
              <Select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm((p) => ({ ...p, paymentMethod: e.target.value }))
                }
              >
                <option value="CASH">كاش</option>
                <option value="VODAFONE_CASH">فودافون كاش</option>
                <option value="INSTAPAY">إنستا باي</option>
                <option value="BANK_TRANSFER">تحويل بنكي</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>ملاحظات</Label>
            <Input
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "جاري الحفظ..." : "حفظ وإصدار الإيصال"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Settle Partial Payment Modal */}
      <Modal
        open={!!settleRow}
        onClose={() => setSettleRow(null)}
        title="سداد المبلغ المتبقي"
      >
        {settleRow ? (
          <form onSubmit={handleSettle} className="space-y-4">
            <p className="text-sm text-slate-300">
              الطالب: <strong>{settleRow.student.fullName}</strong> — المتبقي عليه:{" "}
              <strong className="text-amber-400">
                {formatEgp(settleRow.remainingAmount)}
              </strong>
            </p>
            <div>
              <Label>المبلغ الإضافي المدفوع (ج.م)</Label>
              <Input
                type="number"
                min={1}
                max={settleRow.remainingAmount}
                required
                value={extraAmount}
                onChange={(e) => setExtraAmount(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSettleRow(null)}
              >
                إلغاء
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "جاري التأكيد..." : "تأكيد السداد"}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        open={!!receipt}
        onClose={() => setReceipt(null)}
        title="إيصال سداد اشتراك"
      >
        {receipt ? (
          <div className="space-y-4">
            <div className="print-surface rounded-2xl border-2 border-dashed border-[#26385b] p-5 space-y-3 text-sm">
              <div className="text-center border-b border-[#1e2d4a] pb-3">
                <div className="flex items-center justify-center gap-2 text-blue-300 font-extrabold text-lg">
                  <CreditCard className="h-5 w-5" />
                  RWN Teacher OS
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  رقم الإيصال: {receipt.receiptNumber}
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">اسم الطالب:</span>
                <strong>{receipt.student.fullName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">المجموعة:</span>
                <strong>{receipt.group?.name || "—"}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">عن شهر:</span>
                <strong>{receipt.billingMonth}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">المطلوب:</span>
                <strong>{formatEgp(receipt.amountDue)}</strong>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>المدفوع:</span>
                <strong>{formatEgp(receipt.amountPaid)}</strong>
              </div>
              <div className="flex justify-between text-amber-400">
                <span>المتبقي:</span>
                <strong>{formatEgp(receipt.remainingAmount)}</strong>
              </div>
              <div className="flex justify-between text-xs text-slate-400 border-t border-[#1e2d4a] pt-2">
                <span>التاريخ:</span>
                <span>{formatArDateTime(receipt.paidAt)}</span>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReceipt(null)}>
                إغلاق
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                طباعة الإيصال
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
