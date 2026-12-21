"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  MessageCircle,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PAYMENT_NUMBER = "01032190560";

const PACKAGES = [
  { code: "STARTER", label: "البداية", price: 300 },
  { code: "BASIC", label: "الأساسية", price: 500 },
  { code: "PRO", label: "المحترفين", price: 850 },
  { code: "PREMIUM", label: "المميزة", price: 1400 },
];

export function TrialUpgradeCard({
  defaultPackageCode = "BASIC",
}: {
  defaultPackageCode?: string;
}) {
  const [pkg, setPkg] = React.useState(defaultPackageCode);
  const [paymentMethod, setPaymentMethod] = React.useState<"VODAFONE_CASH" | "INSTAPAY">(
    "VODAFONE_CASH"
  );
  const [paymentPhone, setPaymentPhone] = React.useState("");
  const [receiptUrl, setReceiptUrl] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [sentMsg, setSentMsg] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const selectedPkg = PACKAGES.find((p) => p.code === pkg) ?? PACKAGES[1];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_NUMBER);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", "ATTACHMENT");
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر رفع صورة الإيصال");
        return;
      }
      setReceiptUrl(data.url || data.file?.blobUrl || null);
    } catch {
      setError("تعذر رفع الإيصال حالياً");
    } finally {
      setUploading(false);
    }
  };

  const handleRequest = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/request-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageCode: pkg,
          paymentMethod,
          paymentPhone: paymentPhone.trim() || undefined,
          receiptUrl: receiptUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إرسال الطلب");
        return;
      }
      setSentMsg(data.message);
    } catch {
      setError("تعذر الاتصال بالسيرفر");
    } finally {
      setLoading(false);
    }
  };

  const waUrl = `https://wa.me/2${PAYMENT_NUMBER}?text=${encodeURIComponent(
    `السلام عليكم، حوّلت اشتراك باقة ${selectedPkg.label} (${selectedPkg.price} ج.م) عبر ${
      paymentMethod === "INSTAPAY" ? "إنستاباي" : "فودافون كاش"
    }${paymentPhone ? ` من رقم ${paymentPhone}` : ""} ومحتاج تفعيل الحساب.`
  )}`;

  if (sentMsg) {
    return (
      <div className="space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-center">
        <div className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{sentMsg}</span>
        </div>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-500 transition-colors"
        >
          <MessageCircle className="h-4 w-4" />
          تأكيد التفعيل الفوري على واتساب ({PAYMENT_NUMBER})
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 pt-1 text-right">
      {/* Package Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PACKAGES.map((item) => (
          <button
            key={item.code}
            type="button"
            onClick={() => setPkg(item.code)}
            className={`rounded-xl px-2.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
              pkg === item.code
                ? "border-blue-500 bg-blue-600/25 text-white"
                : "border-[#243554] bg-[#0a1122] text-slate-400 hover:text-white"
            }`}
          >
            <div>{item.label}</div>
            <div className="text-[11px] text-sky-300 mt-0.5">{item.price} ج.م</div>
          </button>
        ))}
      </div>

      {/* Payment Method + Number Box */}
      <div className="rounded-xl border border-blue-500/30 bg-[#091224] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
            <Wallet className="h-4 w-4 text-blue-400" />
            الدفع عبر فودافون كاش أو إنستاباي
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-500/35 bg-blue-600/15 px-2.5 py-1 text-[11px] font-bold text-blue-300 hover:bg-blue-600/25 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span dir="ltr">{PAYMENT_NUMBER}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPaymentMethod("VODAFONE_CASH")}
            className={`rounded-lg py-1.5 text-xs font-bold border cursor-pointer transition-colors ${
              paymentMethod === "VODAFONE_CASH"
                ? "border-rose-500/60 bg-rose-500/15 text-rose-200"
                : "border-[#1e2d4a] bg-[#0c162b] text-slate-400"
            }`}
          >
            فودافون كاش
          </button>
          <button
            type="button"
            onClick={() => setPaymentMethod("INSTAPAY")}
            className={`rounded-lg py-1.5 text-xs font-bold border cursor-pointer transition-colors ${
              paymentMethod === "INSTAPAY"
                ? "border-purple-500/60 bg-purple-500/15 text-purple-200"
                : "border-[#1e2d4a] bg-[#0c162b] text-slate-400"
            }`}
          >
            إنستاباي (InstaPay)
          </button>
        </div>

        <Input
          dir="ltr"
          placeholder="الرقم اللي حوّلت منه (اختياري)"
          value={paymentPhone}
          onChange={(e) => setPaymentPhone(e.target.value)}
          className="h-9 text-xs"
        />

        <label className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#2c4066] bg-[#0c162b] px-3 py-2 text-xs text-slate-300 hover:border-blue-500/50 cursor-pointer">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <ImagePlus className="h-4 w-4 text-sky-400" />
            {uploading
              ? "جاري رفع الإيصال..."
              : receiptUrl
                ? "تم إرفاق صورة الإيصال بنجاح ✓"
                : "إرفاق صورة إيصال التحويل (اختياري)"}
          </span>
          <input
            type="file"
            accept="image/*"
            onChange={handleReceiptUpload}
            className="hidden"
          />
        </label>
      </div>

      {error ? <p className="text-xs text-rose-400 text-center">{error}</p> : null}

      <div className="flex flex-col sm:flex-row gap-2">
        <Button
          onClick={handleRequest}
          disabled={loading || uploading}
          className="flex-1"
        >
          <Sparkles className="h-4 w-4" />
          {loading
            ? "جاري إرسال الطلب..."
            : `تأكيد طلب باقة ${selectedPkg.label} (${selectedPkg.price} ج.م)`}
        </Button>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
        >
          <MessageCircle className="h-4 w-4" />
          واتساب
        </a>
      </div>
    </div>
  );
}
