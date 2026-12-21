"use client";

import * as React from "react";
import {
  Check,
  Copy,
  ImagePlus,
  MessageCircle,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PAYMENT_NUMBER = "01032190560";

const PACKAGES = [
  { code: "STARTER", label: "البداية", waName: "باقة البداية", price: 300 },
  { code: "BASIC", label: "الأساسية", waName: "الباقة الأساسية", price: 500 },
  { code: "PRO", label: "المحترفين", waName: "باقة المحترفين", price: 850 },
  { code: "PREMIUM", label: "البريميوم", waName: "باقة البريميوم", price: 1400 },
];

export function TrialUpgradeCard({
  defaultPackageCode = "PREMIUM",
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
  const [error, setError] = React.useState<string | null>(null);

  const selectedPkg = PACKAGES.find((p) => p.code === pkg) ?? PACKAGES[3];

  const waMessage = `السلام عليكم، أريد تفعيل ${selectedPkg.waName} (${selectedPkg.price} ج.م شهرياً) لحسابي على منصة RWN Teacher OS عبر ${
    paymentMethod === "INSTAPAY" ? "إنستاباي" : "فودافون كاش"
  }${paymentPhone.trim() ? ` من رقم ${paymentPhone.trim()}` : ""}.`;

  const waUrl = `https://wa.me/2${PAYMENT_NUMBER}?text=${encodeURIComponent(waMessage)}`;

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

  const handleActivateViaWhatsApp = async () => {
    setLoading(true);
    setError(null);
    // Fire upgrade log in background and open WhatsApp immediately with the selected package message
    try {
      void fetch("/api/auth/request-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageCode: pkg,
          paymentMethod,
          paymentPhone: paymentPhone.trim() || undefined,
          receiptUrl: receiptUrl || undefined,
          note: waMessage,
        }),
      }).catch(() => {});
    } finally {
      setLoading(false);
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="space-y-3 pt-1 text-right">
      {/* Package Selector */}
      <div className="grid grid-cols-2 gap-2">
        {PACKAGES.map((item) => (
          <button
            key={item.code}
            type="button"
            onClick={() => setPkg(item.code)}
            className={`rounded-xl px-2.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
              pkg === item.code
                ? "border-emerald-400 bg-emerald-500/20 text-white"
                : "border-[#243554] bg-[#0a1122] text-slate-300 hover:text-white"
            }`}
          >
            <div>{item.waName}</div>
            <div className="text-[11px] text-sky-300 mt-0.5">{item.price} ج.م</div>
          </button>
        ))}
      </div>

      {/* Payment Method + Number Box */}
      <div className="rounded-xl border border-blue-500/30 bg-[#091224] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
            <Wallet className="h-4 w-4 text-blue-400 shrink-0" />
            فودافون كاش / إنستاباي
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-500/35 bg-blue-600/15 px-2.5 py-1 text-[11px] font-bold text-blue-300 hover:bg-blue-600/25 cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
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
            <ImagePlus className="h-4 w-4 text-sky-400 shrink-0" />
            {uploading
              ? "جاري رفع الإيصال..."
              : receiptUrl
                ? "تم إرفاق صورة الإيصال ✓"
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

      <Button
        type="button"
        onClick={handleActivateViaWhatsApp}
        disabled={loading || uploading}
        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold"
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        تفعيل {selectedPkg.waName} عبر واتساب ({PAYMENT_NUMBER})
      </Button>
    </div>
  );
}
