import Link from "next/link";
import {
  ArrowLeft,
  Barcode,
  BookOpen,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  FileBarChart2,
  Gift,
  GraduationCap,
  Laptop,
  Lock,
  MessageCircle,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Wallet,
  Wand2,
  Zap,
} from "lucide-react";
import prisma from "@/lib/prisma";
import { formatArNumber, formatEgp } from "@/lib/utils";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const revalidate = 300;

interface PublicPackage {
  id: string;
  code: string;
  nameAr: string;
  descriptionAr: string | null;
  priceEgp: number;
  durationDays: number;
  features: string[];
}

const FALLBACK_PACKAGES: PublicPackage[] = [
  {
    id: "starter",
    code: "STARTER",
    nameAr: "باقة البداية",
    descriptionAr: "بداية سريعة وبسيطة لتنظيم شغلك اليومي بسهولة",
    priceEgp: 300,
    durationDays: 30,
    features: ["إدارة الطلاب", "المجموعات والحصص", "المدفوعات والإيصالات"],
  },
  {
    id: "basic",
    code: "BASIC",
    nameAr: "الباقة الأساسية",
    descriptionAr: "الأكثر اختياراً — إدارة كاملة للسنتر بالباركود والامتحانات",
    priceEgp: 500,
    durationDays: 30,
    features: [
      "إدارة الطلاب",
      "المجموعات والحصص",
      "حضور بالباركود Code 128",
      "المدفوعات والإيصالات",
      "الامتحانات والدرجات",
      "استيراد وتصدير Excel",
    ],
  },
  {
    id: "pro",
    code: "PRO",
    nameAr: "باقة المحترفين",
    descriptionAr: "إمكانيات متقدمة وتقارير PDF وتطبيق ويندوز أوفلاين",
    priceEgp: 850,
    durationDays: 30,
    features: [
      "إدارة الطلاب",
      "المجموعات والحصص",
      "حضور بالباركود Code 128",
      "المدفوعات والإيصالات",
      "الامتحانات والدرجات",
      "استيراد وتصدير Excel",
      "تقارير PDF احترافية",
      "تطبيق ويندوز والعمل أوفلاين",
    ],
  },
  {
    id: "premium",
    code: "PREMIUM",
    nameAr: "الباقة المميزة",
    descriptionAr: "كل المميزات والإضافات الحديثة مفتوحة في مكان واحد",
    priceEgp: 1400,
    durationDays: 30,
    features: [
      "إدارة الطلاب",
      "المجموعات والحصص",
      "حضور بالباركود Code 128",
      "المدفوعات والإيصالات",
      "الامتحانات والدرجات",
      "استيراد وتصدير Excel",
      "تقارير PDF احترافية",
      "تطبيق ويندوز والعمل أوفلاين",
      "الامتحانات الإلكترونية والتصحيح التلقائي",
      "إشعارات واتساب تلقائية لأولياء الأمور",
      "بوابة ولي الأمر والطالب",
      "حسابات المساعدين والسكرتارية",
    ],
  },
];

const PUBLIC_PACKAGE_DESCRIPTIONS: Record<string, string> = {
  STARTER: "بداية سريعة وبسيطة لتنظيم شغلك اليومي بسهولة",
  BASIC: "الأكثر اختياراً — إدارة كاملة للسنتر بالباركود والامتحانات",
  PRO: "إمكانيات متقدمة وتقارير PDF وتطبيق ويندوز أوفلاين",
  PREMIUM: "كل المميزات والإضافات الحديثة مفتوحة في مكان واحد",
};

async function getPublicPackages(): Promise<PublicPackage[]> {
  try {
    const dbPackages = await prisma.package.findMany({
      where: { isActive: true, code: { not: "CUSTOM" } },
      orderBy: { sortOrder: "asc" },
      include: {
        packageFeatures: {
          where: { enabled: true },
          include: { feature: true },
        },
      },
    });
    if (dbPackages.length === 0) return FALLBACK_PACKAGES;
    return dbPackages.map((p) => ({
      id: p.id,
      code: p.code,
      nameAr: p.nameAr,
      descriptionAr: PUBLIC_PACKAGE_DESCRIPTIONS[p.code] ?? null,
      priceEgp: p.priceEgp,
      durationDays: p.durationDays,
      features: p.packageFeatures.map((pf) => pf.feature.nameAr),
    }));
  } catch {
    return FALLBACK_PACKAGES;
  }
}

export default async function HomePage() {
  const packages = await getPublicPackages();

  const features = [
    {
      icon: Users,
      title: "إدارة الطلاب والمجموعات",
      desc: "ملف متكامل لكل طالب مع بيانات ولي الأمر واستيراد وتصدير Excel بضغطة واحدة.",
    },
    {
      icon: Barcode,
      title: "حضور سريع بالباركود Code 128",
      desc: "دعم كامل لماسح الباركود USB وكاميرا الموبايل وطباعة كروت الطلاب ومنع التكرار.",
    },
    {
      icon: CreditCard,
      title: "متابعة المدفوعات والإيصالات",
      desc: "تسجيل الدفع الكلي والجزئي وإصدار إيصالات جاهزة للطباعة ومعرفة المتأخرات فوراً.",
    },
    {
      icon: BookOpen,
      title: "الامتحانات والدرجات والترتيب",
      desc: "رصد درجات الطلاب وحساب النسب المئوية وترتيب الأوائل ومقارنة الأداء.",
    },
    {
      icon: FileBarChart2,
      title: "تقارير احترافية PDF و Excel",
      desc: "تقارير تفصيلية للحضور والمدفوعات والمتأخرات والامتحانات جاهزة للطباعة والمشاركة.",
    },
    {
      icon: Smartphone,
      title: "مصمم للموبايل والكمبيوتر",
      desc: "تطبيق أندرويد و PWA للموبايل مع شريط تنقل سفلي سريع وتطبيق ويندوز أوفلاين.",
    },
  ];

  const liveWorkflow = [
    {
      icon: ScanLine,
      step: "٠١",
      title: "امسح كارت الطالب",
      desc: "بالكاميرا أو ماسح الباركود USB في أقل من ثانية.",
    },
    {
      icon: CheckCircle2,
      step: "٠٢",
      title: "يتسجّل الحضور تلقائي",
      desc: "تأكيد فوري مع التحقق من المجموعة ومنع التكرار.",
    },
    {
      icon: FileBarChart2,
      step: "٠٣",
      title: "تقارير وإيصالات جاهزة",
      desc: "كل حركة بتسمّع لحظياً في التقارير وسجل الطالب.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-50 relative overflow-x-clip">
      {/* Animated Ambient Orbs & Grid — Warm Sunrise Gold + Radiant Blue Energy */}
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-30" />
      <div className="pointer-events-none fixed -top-36 right-1/3 h-[420px] w-[720px] rounded-full bg-blue-600/22 blur-[120px] rwn-drift" />
      <div className="pointer-events-none fixed top-24 left-10 h-[300px] w-[360px] rounded-full bg-amber-500/12 blur-[110px] rwn-drift rwn-delay-2" />
      <div className="pointer-events-none fixed bottom-10 -left-24 h-[320px] w-[320px] rounded-full bg-emerald-500/12 blur-[110px] rwn-drift rwn-delay-4" />

      {/* Mobile-First Sticky Navbar — Zero admin links exposed */}
      <header className="sticky top-0 z-30 border-b border-[#1e2d4a]/80 bg-[#080c16]/88 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3">
          <Link href="/" className="min-w-0">
            <RwnLogo
              size="sm"
              subtitle="RWN Tech"
              className="sm:hidden"
            />
            <RwnLogo
              size="md"
              subtitle="BUILDING YOUR DIGITAL FUTURE"
              className="hidden sm:flex"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-sm font-semibold text-slate-300">
            <a href="#platform-tour" className="hover:text-amber-300 transition-colors">
              جولة المنصة
            </a>
            <a href="#features" className="hover:text-blue-400 transition-colors">
              المميزات
            </a>
            <a href="#packages" className="hover:text-blue-400 transition-colors">
              الباقات
            </a>
            <Link
              href="/grades"
              className="inline-flex items-center gap-1 font-extrabold text-amber-300 hover:text-amber-200 transition-colors"
            >
              <Trophy className="h-3.5 w-3.5" />
              درجات الطلاب
            </Link>
            <Link href="/portal" className="hover:text-emerald-300 transition-colors">
              بوابة ولي الأمر
            </Link>
            <Link href="/download" className="hover:text-sky-300 transition-colors">
              التطبيقات
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link href="/login">
              <Button variant="outline" size="sm" className="px-3">
                دخول
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="px-3 sm:px-4">
                <Gift className="h-3.5 w-3.5" />
                <span>٣ أيام مجاناً</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        {/* HERO SECTION — Radiant Startup Energy + Visual Showcase */}
        <section className="pt-8 pb-12 sm:py-14 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 text-center lg:text-right space-y-5">
              {/* Warm Optimism + 3-Day Free Trial Pill */}
              <div className="rwn-fade-up inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-gradient-to-l from-amber-500/18 via-blue-600/18 to-emerald-500/15 px-4 py-1.5 text-xs sm:text-sm font-extrabold text-amber-200 shadow-[0_0_28px_-6px_rgba(245,158,11,0.45)]">
                <Sun className="h-4 w-4 text-amber-300 shrink-0" />
                <span>بداية جديدة مليانة طاقة ونجاح • جرّب ٣ أيام مجاناً بدون دفع</span>
              </div>

              <h1 className="rwn-fade-up rwn-delay-1 text-[28px] sm:text-5xl font-extrabold leading-[1.28] tracking-tight text-white">
                ارفع مستوى سنترك وفرّح طلابك مع{" "}
                <span className="rwn-gradient-text bg-gradient-to-l from-amber-300 via-sky-300 to-blue-400 bg-clip-text text-transparent">
                  RWN Teacher OS
                </span>
              </h1>

              <p className="rwn-fade-up rwn-delay-2 text-sm sm:text-base leading-relaxed text-slate-300 max-w-2xl mx-auto lg:mx-0">
                منصة تعليمية مصرية ذكية بتجمعلك كل أدوات النجاح في مكان واحد مريح وسريع: حضور بالباركود في ثانية، امتحانات إلكترونية محمية بـ <strong className="text-white">Lock Screen</strong> وتوليد تلقائي من المذكرة، درجات فورية بالكود للطلاب، وإشعارات واتساب تلقائية لأولياء الأمور.
              </p>

              <div className="rwn-fade-up rwn-delay-3 flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
                <Link href="/register" className="w-full sm:w-auto">
                  <Button size="lg" className="w-full sm:w-auto px-7 rwn-pulse-ring bg-gradient-to-l from-blue-600 via-blue-500 to-sky-500 hover:from-blue-500 hover:to-sky-400 active:scale-[0.97]">
                    <Gift className="h-5 w-5" />
                    ابدأ ٣ أيام مجاناً الآن
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/grades" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto px-6 border-amber-400/50 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20 hover:text-white active:scale-[0.97]"
                  >
                    <Trophy className="h-4 w-4 text-amber-300" />
                    اعرف درجاتك بالكود (للطلاب)
                  </Button>
                </Link>
              </div>

              {/* Direct Platform Downloads Bar */}
              <div className="rwn-fade-up rwn-delay-4 flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-1">
                <a
                  href="/downloads/RWN-Teacher-OS.apk"
                  download="RWN-Teacher-OS.apk"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/35 bg-[#0d1629] px-3.5 py-2 text-xs font-bold text-sky-300 hover:border-blue-400 hover:bg-blue-600/15 transition-all"
                >
                  <Download className="h-3.5 w-3.5" />
                  تطبيق أندرويد (APK)
                </a>
                <a
                  href="/downloads/RWN-Teacher-OS-Windows.exe"
                  download="RWN-Teacher-OS-Windows.exe"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-[#0d1629] px-3.5 py-2 text-xs font-bold text-blue-300 hover:border-sky-400 hover:bg-sky-600/15 transition-all"
                >
                  <Laptop className="h-3.5 w-3.5" />
                  تطبيق ويندوز (.exe)
                </a>
                <Link
                  href="/portal"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-[#0d1629] px-3.5 py-2 text-xs font-bold text-emerald-300 hover:border-emerald-400 hover:bg-emerald-600/15 transition-all"
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  بوابة ولي الأمر
                </Link>
              </div>
            </div>

            {/* Radiant 3D Startup Visual Card */}
            <div className="lg:col-span-5 rwn-fade-up rwn-delay-2">
              <div className="relative rounded-3xl border border-amber-400/30 bg-gradient-to-b from-[#132244] via-[#0d162b] to-[#080d1a] p-2.5 shadow-[0_30px_90px_-20px_rgba(37,99,235,0.55)]">
                <div className="relative overflow-hidden rounded-2xl border border-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/rwn-hero-visual.jpg"
                    alt="منصة RWN Teacher OS الذكية لإدارة المدرسين والسناتر"
                    className="w-full aspect-video object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080c16]/80 via-transparent to-transparent" />
                  <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-[#071521]/85 backdrop-blur-md px-3 py-1 text-[11px] font-extrabold text-emerald-300">
                      <Zap className="h-3 w-3" />
                      سرعة فائقة وأمان تام
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-[#1a1306]/85 backdrop-blur-md px-3 py-1 text-[11px] font-extrabold text-amber-300">
                      <Wand2 className="h-3 w-3" />
                      توليد امتحانات من المذكرة
                    </span>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-white/5 bg-[#091124] p-2.5">
                    <div className="text-xs font-extrabold text-amber-300">201، 202..</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">أكواد سلسة للطلاب</div>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#091124] p-2.5">
                    <div className="text-xs font-extrabold text-sky-300 flex items-center justify-center gap-1">
                      <Lock className="h-3 w-3" />
                      Lock Screen
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">امتحانات محمية</div>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#091124] p-2.5">
                    <div className="text-xs font-extrabold text-emerald-300">واتساب تلقائي</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">لأولياء الأمور</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rwn-fade-up rwn-delay-4 mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] sm:text-xs font-semibold text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />
              تفعيل فوري خلال ثواني
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />
              ٣ أيام مجاناً بدون فيزا
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />
              خصوصية تامة لبيانات كل مدرس
            </span>
          </div>

          {/* Animated Real Product Workflow Showcase (NO fake numbers!) */}
          <div className="rwn-fade-up rwn-delay-5 relative mx-auto mt-10 sm:mt-14 max-w-4xl rounded-3xl border border-blue-500/30 bg-gradient-to-b from-[#111c34] to-[#0b1222] p-2 sm:p-3 shadow-[0_26px_80px_-20px_rgba(37,99,235,0.4)]">
            <div className="rounded-2xl border border-[#1e2d4a] bg-[#0a1020] p-4 sm:p-6 text-right">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#1e2d4a] pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="rwn-float">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand/rwn-logo.png"
                      alt="RWN Tech"
                      className="h-9 w-9 rounded-xl border border-blue-500/35 object-cover scale-110"
                    />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-white">
                      نظام الحضور الذكي بالباركود Code 128
                    </div>
                    <div className="text-[11px] text-blue-300/80">
                      كل حركة بتتحفظ لحظياً وتظهرلك بياناتك الحقيقية فقط
                    </div>
                  </div>
                </div>
                <Badge variant="success">
                  <Zap className="h-3 w-3" />
                  جاهز للتشغيل الفوري
                </Badge>
              </div>

              {/* Interactive Animated Barcode Beam + 3-Step Flow */}
              <div className="mt-5 grid gap-3 sm:gap-4 md:grid-cols-3 items-stretch">
                {/* Animated Laser Barcode Scanner Card */}
                <div className="relative overflow-hidden rounded-2xl border border-blue-500/30 bg-[#0d162a] p-4 flex flex-col items-center justify-center min-h-[120px]">
                  <div className="flex items-end gap-1 h-12 opacity-90">
                    {[3, 1, 2, 1, 4, 1, 2, 3, 1, 2, 1, 3, 2, 1, 4, 1, 2, 1, 3, 1, 2].map((w, i) => (
                      <span
                        key={i}
                        className="bg-slate-100 rounded-[1px]"
                        style={{
                          width: `${w * 2.2}px`,
                          height: i % 3 === 0 ? "100%" : "82%",
                        }}
                      />
                    ))}
                  </div>
                  <div className="rwn-scan-line pointer-events-none absolute inset-x-4 h-0.5 bg-gradient-to-l from-transparent via-blue-400 to-transparent shadow-[0_0_14px_2px_rgba(59,130,246,0.9)]" />
                  <div className="mt-2.5 text-[11px] font-bold text-blue-300">
                    مسح سريع بالكاميرا أو USB
                  </div>
                </div>

                {/* Live Steps */}
                <div className="md:col-span-2 grid gap-2.5 sm:grid-cols-3">
                  {liveWorkflow.map((w) => (
                    <div
                      key={w.step}
                      className="rounded-2xl border border-[#1e2d4a] bg-[#0f182e] p-3.5 text-right flex flex-col justify-between transition-colors hover:border-blue-500/45"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/15 text-blue-400">
                          <w.icon className="h-4 w-4" />
                        </div>
                        <span className="text-[11px] font-extrabold text-blue-400/70">
                          {w.step}
                        </span>
                      </div>
                      <div className="mt-3">
                        <div className="text-xs sm:text-sm font-extrabold text-white">
                          {w.title}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                          {w.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STUDENT GRADES & CELEBRATION SPOTLIGHT */}
        <section className="py-8 sm:py-12">
          <div className="rounded-3xl border border-amber-400/35 bg-gradient-to-l from-amber-500/15 via-[#111e3c] to-[#0a1122] p-5 sm:p-8 shadow-[0_24px_70px_-20px_rgba(245,158,11,0.25)]">
            <div className="grid gap-6 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 space-y-4 text-center lg:text-right">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3.5 py-1 text-xs font-extrabold text-amber-200">
                  <Trophy className="h-3.5 w-3.5 text-amber-300" />
                  مساحة الطالب وولي الأمر — طاقة وفأل وتفوق
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-snug">
                  طالب؟ اكتب كودك (<span dir="ltr" className="text-amber-300">201، 202...</span>) واعرف درجاتك وترتيبك في لحظة!
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  صفحة مخصصة وسهلة للطلاب لمشاهدة درجات كل الامتحانات والنسب المئوية والترتيب مع رسائل تشجيعية ترفع الحماس، بالإضافة لبوابة ولي الأمر الكاملة لمتابعة الحضور والمصروفات.
                </p>
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                  <Link href="/grades">
                    <Button
                      size="lg"
                      className="bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold shadow-lg shadow-amber-500/25"
                    >
                      <Trophy className="h-4 w-4" />
                      دخول صفحة درجات الطلاب بالكود
                    </Button>
                  </Link>
                  <Link href="/portal">
                    <Button variant="outline" size="lg" className="border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/15">
                      <GraduationCap className="h-4 w-4" />
                      بوابة ولي الأمر الكاملة
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-2xl border border-amber-400/30 shadow-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/rwn-student-celebrate.jpg"
                    alt="تفوق ودرجات الطلاب على منصة RWN Teacher OS"
                    className="w-full aspect-video object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PINNED VIDEO SECTION: تجربة المنصة من الداخل (PREMIUM) */}
        <section id="platform-tour" className="py-8 sm:py-12 scroll-mt-20">
          <div className="rounded-3xl border border-blue-500/35 bg-gradient-to-b from-[#101c36] via-[#0c1428] to-[#080d1a] p-4 sm:p-7 shadow-[0_25px_70px_-20px_rgba(37,99,235,0.45)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-3 py-1 text-[11px] font-extrabold text-emerald-300 mb-2">
                  <Sparkles className="h-3.5 w-3.5" />
                  جولة حقيقية داخل النسخة البريميوم بالصوت المصري
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                  تجربة المنصة من الداخل
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  شوف بنفسك إزاي بتدير الطلاب، الحضور بالباركود، الامتحانات بالتصحيح التلقائي، وواتساب أولياء الأمور في ثواني.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["الباركود", "تصحيح تلقائي", "واتساب تلقائي", "بوابة ولي الأمر", "السكرتارية"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-[#243554] bg-[#091020] px-2.5 py-1 text-[11px] font-bold text-slate-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-[#243554] bg-[#050811] shadow-2xl">
              <video
                src="/videos/rwn-platform-tour.mp4"
                poster="/videos/rwn-platform-poster.jpg"
                controls
                playsInline
                preload="metadata"
                className="w-full aspect-video object-cover"
              >
                متصفحك لا يدعم تشغيل الفيديو.
              </video>
            </div>
          </div>
        </section>

        {/* VISUAL BENTO SHOWCASE (LIVE UI PREVIEWS) */}
        <section className="py-8 sm:py-12">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <Badge variant="default" className="mb-2">
              <Zap className="h-3.5 w-3.5" />
              مصممة للسرعة وسهولة الاستخدام
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              نظرة سريعة على أقوى أدوات السنتر الذكي
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Visual Card 1: Barcode Scan Preview */}
            <div className="rounded-3xl border border-blue-500/30 bg-[#0d1629] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Barcode className="h-4 w-4 text-blue-400" />
                  مسح الباركود Code 128
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  أقل من ثانية
                </span>
              </div>
              <div className="rounded-2xl bg-white p-3 text-center">
                <div className="flex items-center justify-center gap-[3px] h-10">
                  {[3, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 3, 1, 2, 4, 1, 3, 2].map((w, i) => (
                    <span
                      key={i}
                      className="h-full bg-slate-900 rounded-[1px]"
                      style={{ width: `${w * 2}px` }}
                    />
                  ))}
                </div>
                <div className="text-[11px] font-extrabold text-slate-800 mt-1" dir="ltr">
                  RWN-2026-1042
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-2.5 text-xs font-bold text-emerald-300 flex items-center justify-between">
                <span>أحمد محمد — تم تسجيل الحضور ✓</span>
                <span className="text-[10px] text-emerald-200">04:01 م</span>
              </div>
            </div>

            {/* Visual Card 2: Auto-Graded Online Exam Preview */}
            <div className="rounded-3xl border border-sky-500/30 bg-[#0d1629] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-white flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-sky-400" />
                  التصحيح التلقائي للامتحانات
                </span>
                <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-[10px] font-bold text-blue-300">
                  بدون رصد يدوي
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-[#243554] bg-[#091020] p-2.5">
                  <div className="text-[10px] text-slate-400">الدرجة</div>
                  <div className="text-lg font-extrabold text-white">19/20</div>
                </div>
                <div className="rounded-xl border border-[#243554] bg-[#091020] p-2.5">
                  <div className="text-[10px] text-slate-400">النسبة</div>
                  <div className="text-lg font-extrabold text-emerald-400">95%</div>
                </div>
                <div className="rounded-xl border border-[#243554] bg-[#091020] p-2.5">
                  <div className="text-[10px] text-slate-400">الترتيب</div>
                  <div className="text-lg font-extrabold text-sky-400">#1</div>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                بمجرد تسليم الطالب، الدرجة والترتيب بيتسجلوا تلقائياً في سجل المدرس وبوابة ولي الأمر.
              </p>
            </div>

            {/* Visual Card 3: Automated WhatsApp Preview */}
            <div className="rounded-3xl border border-emerald-500/30 bg-[#0d1629] p-5 space-y-3 md:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-white flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-emerald-400" />
                  واتساب تلقائي لولي الأمر
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  إرسال أوتوماتيك
                </span>
              </div>
              <div className="rounded-2xl bg-[#063b30] border border-emerald-500/30 p-3 text-xs text-emerald-50 space-y-1">
                <div className="font-bold">السلام عليكم ولي أمر الطالب أحمد 👋</div>
                <div className="text-emerald-100/90">
                  تم تسجيل حضور الطالب اليوم ✅ وحصوله على 19/20 في اختبار الوحدة الأولى 🏆
                </div>
                <div className="text-[10px] text-sky-300 text-left" dir="ltr">
                  04:01 PM ✓✓
                </div>
              </div>
              <p className="text-xs text-slate-400">
                الرسائل بتتبعت لوحدها في الخلفية بدون ما تضيع وقتك في الإرسال اليدوي.
              </p>
            </div>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section id="features" className="py-12 sm:py-16 scroll-mt-20">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="default" className="mb-3">
              كل اللي السنتر محتاجه
            </Badge>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
              مميزات مصممة لراحة المدرس المصري
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-400">
              مناسبة تماماً لشاشات الموبايل الصغيرة وتطبيق الأندرويد والكمبيوتر.
            </p>
          </div>

          <div className="mt-8 sm:mt-10 grid gap-3.5 sm:gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((item, idx) => (
              <div
                key={item.title}
                className={`rwn-fade-up rwn-delay-${Math.min(idx + 1, 6)} group rounded-2xl border border-[#1e2d4a] bg-[#0e1629]/85 p-5 sm:p-6 transition-all hover:border-blue-500/50 hover:bg-[#111d36] active:scale-[0.99]`}
              >
                <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-600/15 text-blue-400 transition-transform duration-300 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 3-DAY FREE TRIAL BANNER */}
        <section className="my-4 sm:my-6 rounded-3xl border border-blue-500/35 bg-gradient-to-l from-blue-700/30 via-[#0f1c38] to-[#0b1326] p-6 sm:p-10 rwn-glow">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-5">
            <div className="text-center lg:text-right space-y-2 max-w-2xl">
              <Badge variant="warning" className="text-xs px-3 py-1">
                <Gift className="h-3.5 w-3.5" />
                عرض لفترة محدودة
              </Badge>
              <h2 className="text-xl sm:text-3xl font-extrabold text-white">
                جرّب RWN Teacher OS مجاناً ٣ أيام كاملة!
              </h2>
              <p className="text-xs sm:text-base text-slate-300 leading-relaxed">
                سجّل حسابك دلوقتي واستخدم الحضور بالباركود وإدارة الطلاب والمدفوعات والامتحانات
                فوراً لمدة ٣ أيام — وبعد التجربة اختار الباقة المناسبة مع احتفاظ كامل ببياناتك.
              </p>
            </div>
            <Link href="/register" className="shrink-0 w-full sm:w-auto">
              <Button size="lg" variant="amber" className="w-full sm:w-auto px-8 active:scale-[0.97]">
                <Gift className="h-5 w-5" />
                فعّل تجربتي المجانية دلوقتي
              </Button>
            </Link>
          </div>
        </section>

        {/* PACKAGES SECTION — Pricing & features only (no student/device quotas) */}
        <section id="packages" className="py-12 sm:py-16 scroll-mt-20">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="default" className="mb-3">
              باقات المنصة
            </Badge>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
              اختار الباقة المناسبة لشغلك
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-400">
              كل الباقات تبدأ بتجربة مجانية ٣ أيام كاملة — وتقدر تتواصل مع إدارة RWN Tech لتفعيل أو ترقية باقتك.
            </p>
          </div>

          <div className="mt-8 sm:mt-12 grid gap-4 sm:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-4 items-stretch">
            {packages.map((pkg, idx) => {
              const isPopular = pkg.code === "BASIC";
              return (
                <div
                  key={pkg.id}
                  className={`rwn-fade-up rwn-delay-${Math.min(idx + 1, 6)} relative flex flex-col justify-between rounded-3xl border p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1 ${
                    isPopular
                      ? "border-blue-500 bg-gradient-to-b from-[#132347] to-[#0d162b] rwn-glow lg:-translate-y-2"
                      : "border-[#1e2d4a] bg-[#0e1629]/90 hover:border-blue-500/45"
                  }`}
                >
                  {isPopular ? (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-blue-600 to-sky-500 px-3.5 py-1 text-[11px] font-extrabold text-white shadow-lg">
                        <Sparkles className="h-3 w-3" />
                        الأكثر اختياراً
                      </span>
                    </div>
                  ) : null}

                  <div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <h3 className="text-lg font-extrabold text-white">
                        {pkg.nameAr}
                      </h3>
                      <span className="rounded-lg bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] font-bold text-blue-300">
                        {pkg.code}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-400">
                      {pkg.descriptionAr}
                    </p>

                    <div className="my-4 border-t border-[#1e2d4a] pt-4 space-y-2.5">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold text-white">
                          {formatEgp(pkg.priceEgp)}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">
                          / {pkg.durationDays === 30 ? "شهرياً" : `${formatArNumber(pkg.durationDays)} يوم`}
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-3 py-1 text-[11px] font-bold text-emerald-300">
                        <Gift className="h-3.5 w-3.5" />
                        تجربة مجانية ٣ أيام عند التسجيل
                      </div>
                    </div>

                    <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                      {pkg.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-2">
                    <Link href="/register" className="block">
                      <Button
                        variant={isPopular ? "default" : "outline"}
                        className="w-full active:scale-[0.97]"
                      >
                        ابدأ ٣ أيام مجاناً
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* UNIFIED PLATFORM SHOWCASE: WEB + ANDROID + WINDOWS + PORTAL + PAYMENT */}
        <section className="py-10 sm:py-12">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl border border-blue-500/30 bg-gradient-to-b from-[#111c34] to-[#0a1122] p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600/20 border border-blue-500/35 text-blue-400">
                <Smartphone className="h-5 w-5" />
              </div>
              <h3 className="text-base font-extrabold text-white">
                تطبيق أندرويد + ويندوز + ويب
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                منصة واحدة شغالة على الموبايل (APK مباشر)، الكمبيوتر (Windows Desktop أوفلاين)، والمتصفح بمزامنة لحظية.
              </p>
              <Link href="/download" className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:underline">
                <Download className="h-3.5 w-3.5" />
                تحميل نسخ الأندرويد وويندوز
              </Link>
            </div>

            <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-[#0e1f2d] to-[#0a1122] p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
                <GraduationCap className="h-5 w-5" />
              </div>
              <h3 className="text-base font-extrabold text-white">
                بوابة ولي الأمر + واتساب تلقائي
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                ولي الأمر يتابع حضور ابنه ودرجاته المصححة تلقائياً ومصروفاته من البوابة، مع إرسال رسائل واتساب تلقائية بدون تدخل يدوي.
              </p>
              <Link href="/portal" className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:underline">
                <GraduationCap className="h-3.5 w-3.5" />
                دخول بوابة ولي الأمر والطالب
              </Link>
            </div>

            <div className="rounded-3xl border border-sky-500/30 bg-gradient-to-b from-[#101c34] to-[#0a1122] p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 border border-sky-500/35 text-sky-400">
                <Wallet className="h-5 w-5" />
              </div>
              <h3 className="text-base font-extrabold text-white">
                مساعدين + اشتراك فودافون كاش وإنستاباي
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                أضف حسابات للسكرتارية بصلاحيات محددة، وفعّل باقتك فوراً عبر فودافون كاش أو إنستاباي على رقم <span dir="ltr" className="text-white font-bold">01032190560</span>.
              </p>
              <a
                href="https://wa.me/201032190560"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-400 hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                دعم RWN Tech المباشر (01032190560)
              </a>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="py-10 sm:py-12 scroll-mt-20">
          <div className="rounded-3xl border border-[#1e2d4a] bg-[#0e1629]/85 p-6 sm:p-10">
            <div className="text-center max-w-xl mx-auto">
              <h2 className="text-xl sm:text-3xl font-extrabold text-white">
                إزاي تبدأ في ٣ خطوات بسيطة؟
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-400">
                بدون أي إعدادات معقدة — شغلك يبدأ خلال دقيقتين.
              </p>
            </div>
            <div className="mt-8 grid gap-4 sm:gap-6 md:grid-cols-3">
              {[
                {
                  step: "١",
                  title: "سجّل بياناتك وصورتك",
                  desc: "املأ بياناتك وبيانات السنتر وارفع صورتك الشخصية في أقل من دقيقتين.",
                },
                {
                  step: "٢",
                  title: "تفعيل فوري ٣ أيام مجاناً",
                  desc: "حسابك بيفتح على طول وتبدأ تجرب المنصة بكل المميزات بدون أي التزام.",
                },
                {
                  step: "٣",
                  title: "كمّل شغل ببياناتك الحقيقية",
                  desc: "بعد التجربة تواصل مع إدارة RWN Tech لتفعيل باقتك مع حفظ كل بيانات طلابك.",
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="flex flex-col items-center rounded-2xl border border-[#1e2d4a] bg-[#091020] p-5 sm:p-6 text-center transition-all hover:border-blue-500/40"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-lg font-extrabold text-white shadow-lg shadow-blue-600/30">
                    {s.step}
                  </div>
                  <h3 className="mt-3.5 text-sm sm:text-base font-extrabold text-white">
                    {s.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-400 leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* TRUST BAR */}
        <section className="py-8 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-[11px] sm:text-xs font-semibold text-slate-400">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue-400" />
            تشفير وحماية كاملة لبيانات الطلاب والمدرسين
          </span>
          <span className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-blue-400" />
            يعمل على Android و iPhone و Windows والويب
          </span>
          <Link
            href="/download"
            className="flex items-center gap-1.5 font-bold text-blue-400 hover:text-blue-300 hover:underline"
          >
            <Download className="h-4 w-4" />
            صفحة تحميل التطبيق وخطوات التثبيت
          </Link>
        </section>
      </main>

      <footer className="relative z-10 mt-6 border-t border-[#1e2d4a] bg-[#060911] py-7">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-center sm:text-right">
          <RwnLogo size="sm" subtitle="BUILDING YOUR DIGITAL FUTURE" />
          <p className="text-xs text-slate-500">
            جميع الحقوق محفوظة © {new Date().getFullYear()} RWN Tech — RWN Teacher OS
          </p>
        </div>
      </footer>
    </div>
  );
}
