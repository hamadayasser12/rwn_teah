import fs from "fs";
import path from "path";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Database,
  Download,
  Laptop,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "تحميل تطبيق RWN Teacher OS v2.0 للأندرويد أوفلاين وويندوز",
  description:
    "حمّل تطبيق RWN Teacher OS الجديد للأندرويد (APK v2.0) بتخزين SQLite محلي أوفلاين وإشعارات موبايل أصلية — مجاني لأول ١٠٠ مدرس.",
};

function getApkSizeLabel(): string {
  try {
    const apkPath = path.join(process.cwd(), "public", "downloads", "RWN-Teacher-OS.apk");
    const stat = fs.statSync(apkPath);
    if (stat.size >= 1024 * 1024) {
      return `${(stat.size / (1024 * 1024)).toFixed(2)} م.ب`;
    }
    return `${Math.round(stat.size / 1024)} ك.ب`;
  } catch {
    return "جاهز للتحميل";
  }
}

export default function DownloadPage() {
  const apkSizeLabel = getApkSizeLabel();

  const steps = [
    {
      num: "١",
      title: "اضغط زر التحميل",
      desc: `ملف التطبيق خفيف وسريع (${apkSizeLabel}) وهينزل على موبايلك في ثواني.`,
    },
    {
      num: "٢",
      title: "افتح الملف بعد التحميل",
      desc: "اضغط على إشعار اكتمال التحميل أو افتح الملف من مجلد التنزيلات (Downloads).",
    },
    {
      num: "٣",
      title: "ثبّت وافتح التطبيق",
      desc: "لو ظهرت رسالة أندرويد عن التطبيقات غير المعروفة، فعّل السماح للمتصفح واضغط تثبيت.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-50 relative overflow-x-clip py-8 px-4 sm:px-6">
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-25" />
      <div className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 h-[380px] w-[620px] rounded-full bg-blue-600/20 blur-[110px] rwn-drift" />

      <div className="relative z-10 mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-blue-400 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            الرئيسية
          </Link>
          <RwnLogo size="sm" subtitle="RWN Tech" />
        </div>

        <Card className="rwn-fade-up border-blue-500/35 bg-gradient-to-b from-[#111c34] to-[#0b1222] rwn-glow overflow-hidden">
          <CardContent className="p-6 sm:p-8 text-center space-y-5">
            <div className="flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/rwn-logo.png"
                alt="RWN Teacher OS"
                className="h-20 w-20 rounded-3xl border border-blue-500/40 object-cover shadow-[0_12px_36px_-8px_rgba(37,99,235,0.65)] rwn-float"
              />
            </div>

            <div className="space-y-2">
              <Badge variant="success" className="rwn-shimmer">
                <Sparkles className="h-3.5 w-3.5" />
                الإصدار ٢.٠ الجديد — أوفلاين SQLite + إشعارات أصلية
              </Badge>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                تطبيق RWN Teacher OS للأندرويد
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
                تطبيق موبايل حقيقي بتخزين محلي SQLite على جهازك (خصوصية ١٠٠٪ وسرعة فورية بدون
                نت)، حضور بالباركود، إيصالات، امتحانات، وإشعارات موبايل فورية.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-slate-300">
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-emerald-300">
                الإصدار ٢.٠.٠
              </span>
              <span className="rounded-full border border-[#243554] bg-[#091020] px-3 py-1">
                الحجم: {apkSizeLabel}
              </span>
              <span className="rounded-full border border-[#243554] bg-[#091020] px-3 py-1">
                Android 7.0 فأحدث
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px] font-bold text-slate-200 pt-1">
              <div className="rounded-xl border border-[#1e2d4a] bg-[#091020] p-2.5 flex flex-col items-center gap-1">
                <WifiOff className="h-4 w-4 text-emerald-400" />
                <span>شغال أوفلاين</span>
              </div>
              <div className="rounded-xl border border-[#1e2d4a] bg-[#091020] p-2.5 flex flex-col items-center gap-1">
                <Database className="h-4 w-4 text-sky-400" />
                <span>SQLite محلي</span>
              </div>
              <div className="rounded-xl border border-[#1e2d4a] bg-[#091020] p-2.5 flex flex-col items-center gap-1">
                <BellRing className="h-4 w-4 text-amber-400" />
                <span>إشعارات موبايل</span>
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <a
                href="/downloads/RWN-Teacher-OS.apk"
                download="RWN-Teacher-OS.apk"
                className="block"
              >
                <Button
                  size="lg"
                  className="w-full sm:w-auto px-10 py-6 text-base rwn-pulse-ring active:scale-[0.97]"
                >
                  <Download className="h-5 w-5" />
                  تحميل وتثبيت التطبيق الآن (APK v2.0)
                </Button>
              </a>

              <p className="text-[11px] text-slate-400">
                مجاني بالكامل لأول ١٠٠ مدرس • رابط مباشر:
                <code
                  dir="ltr"
                  className="mx-1 rounded bg-[#091020] px-2 py-0.5 text-sky-300 font-semibold"
                >
                  /downloads/RWN-Teacher-OS.apk
                </code>
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rwn-fade-up rwn-delay-1 border-sky-500/30 bg-gradient-to-b from-[#0f1b33] to-[#0b1222]">
          <CardContent className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 border border-sky-500/35 text-sky-400">
                  <Laptop className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    تطبيق ويندوز للكمبيوتر (Windows Desktop)
                  </h2>
                  <p className="text-xs text-slate-400">
                    نسخة سطح المكتب بالعمل أوفلاين (SQLite) ودعم ماسح الباركود USB
                  </p>
                </div>
              </div>
              <Badge variant="default">Windows 10 / 11</Badge>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/downloads/RWN-Teacher-OS-Windows.exe"
                download="RWN-Teacher-OS-Windows.exe"
              >
                <Button className="bg-sky-600 hover:bg-sky-500 text-white">
                  <Download className="h-4 w-4" />
                  تحميل نسخة ويندوز مباشرة (.exe)
                </Button>
              </a>
              <a
                href="https://wa.me/201032190560"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:underline"
              >
                <MessageCircle className="h-4 w-4" />
                تواصل مع الدعم الفني (01032190560)
              </a>
            </div>
          </CardContent>
        </Card>

        <Card className="rwn-fade-up rwn-delay-1">
          <CardContent className="p-5 sm:p-6 space-y-4">
            <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-blue-400" />
              خطوات التثبيت على الموبايل
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {steps.map((s) => (
                <div
                  key={s.num}
                  className="rounded-2xl border border-[#1e2d4a] bg-[#091020] p-4 space-y-2"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600/20 border border-blue-500/35 text-sm font-extrabold text-blue-300">
                    {s.num}
                  </div>
                  <div className="text-sm font-bold text-white">{s.title}</div>
                  <p className="text-xs leading-relaxed text-slate-400">{s.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#1e2d4a] text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                نسخة أصلية موقّعة من RWN Tech (ينزل فوق الإصدار القديم بدون مسح بيانات)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
                بياناتك محفوظة محلياً بـ SQLite مع نسخ احتياطي بضغطة زر
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="rwn-fade-up rwn-delay-2 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400">
          <span>بتستخدم آيفون أو كمبيوتر؟</span>
          <Link href="/register" className="font-bold text-blue-400 hover:underline">
            سجّل مجاناً (عرض أول ١٠٠ مدرس)
          </Link>
          <span>•</span>
          <Link href="/login" className="font-bold text-sky-400 hover:underline">
            تسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  );
}
