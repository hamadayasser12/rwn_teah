"use client";

import * as React from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TrialUpgradeCard({
  defaultPackageCode = "BASIC",
}: {
  defaultPackageCode?: string;
}) {
  const [pkg, setPkg] = React.useState(defaultPackageCode);
  const [loading, setLoading] = React.useState(false);
  const [sentMsg, setSentMsg] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleRequest = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/request-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageCode: pkg }),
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

  if (sentMsg) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>{sentMsg}</span>
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-1">
      <div className="flex flex-wrap justify-center gap-2">
        {[
          { code: "STARTER", label: "البداية" },
          { code: "BASIC", label: "الأساسية" },
          { code: "PRO", label: "المحترفين" },
          { code: "PREMIUM", label: "المميزة" },
        ].map((item) => (
          <button
            key={item.code}
            type="button"
            onClick={() => setPkg(item.code)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
              pkg === item.code
                ? "border-blue-500 bg-blue-600/25 text-white"
                : "border-[#243554] bg-[#0a1122] text-slate-400 hover:text-white"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {error ? <p className="text-xs text-rose-400">{error}</p> : null}
      <Button
        onClick={handleRequest}
        disabled={loading}
        className="w-full"
      >
        <Sparkles className="h-4 w-4" />
        {loading ? "جاري إرسال الطلب..." : "اطلب تفعيل الباقة وتكمل شغلك"}
      </Button>
    </div>
  );
}
