import Link from "next/link";
import {
  ArrowLeft,
  Barcode,
  BookOpen,
  Check,
  CheckCircle2,
  CreditCard,
  FileBarChart2,
  Gift,
  Laptop,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import prisma from "@/lib/prisma";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatArNumber, formatEgp } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface PublicPackage {
  id: string;
  code: string;
  nameAr: string;
  descriptionAr: string | null;
  priceEgp: number;
  durationDays: number;
  maxDevices: number;
  maxStudents: number;
  features: string[];
}

const FALLBACK_PACKAGES: PublicPackage[] = [
  {
    id: "starter",
    code: "STARTER",
    nameAr: "باقة البداية",
    descriptionAr: "مناسبة للمدرسين الجدد لحد ١٠٠ طالب وجهاز واحد",
    priceEgp: 300,
    durationDays: 30,
    maxDevices: 1,
    maxStudents: 100,
    features: ["إدارة الطلاب", "المجموعات والحصص", "المدفوعات والإيصالات"],
  },
  {
    id: "basic",
    code: "BASIC",
    nameAr: "الباقة الأساسية",
    descriptionAr: "الأكثر طلباً — إدارة كاملة بالباركود لحد ٣٥٠ طالب وجهازين",
    priceEgp: 500,
    durationDays: 30,
    maxDevices: 2,
    maxStudents: 350,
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
    descriptionAr: "للأعداد الكبيرة والسناتر مع تقارير PDF وتطبيق ويندوز أوفلاين",
    priceEgp: 850,
    durationDays: 30,
    maxDevices: 4,
    maxStudents: 1000,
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
    descriptionAr: "كل المميزات مفتوحة بلا قيود مع عدد أجهزة وطلاب ضخم",
    priceEgp: 1400,
    durationDays: 30,
    maxDevices: 10,
    maxStudents: 5000,
    features: [
      "إدارة الطلاب",
      "المجموعات والحصص",
      "حضور بالباركود Code 128",
      "المدفوعات والإيصالات",
      "الامتحانات والدرجات",
      "استيراد وتصدير Excel",
      "تقارير PDF احترافية",
      "تطبيق ويندوز والعمل أوفلاين",
      "الامتحانات الإلكترونية",
      "إشعارات واتساب لأولياء الأمور",
    ],
  },
];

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
      descriptionAr: p.descriptionAr,
      priceEgp: p.priceEgp,
      durationDays: p.durationDays,
      maxDevices: p.maxDevices,
      maxStudents: p.maxStudents,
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
      desc: "ملف كامل لكل طالب مع رقم ولي الأمر والصف والمجموعة واستيراد وتصدير Excel بضغطة واحدة.",
    },
    {
      icon: Barcode,
      title: "حضور سريع بالباركود Code 128",
      desc: "دعم كامل لماسح الباركود USB وكاميرا الموبايل وطباعة كروت الطلاب ومنع التكرار تلقائياً.",
    },
    {
      icon: CreditCard,
      title: "متابعة المدفوعات والمتأخرات",
      desc: "تسجيل الدفع الكلي والجزئي وإصدار إيصالات جاهزة للطباعة ومعرفة المتأخرات في لحظة.",
    },
    {
      icon: BookOpen,
      title: "الامتحانات والدرجات والترتيب",
      desc: "رصد درجات الطلاب وحساب النسب المئوية وترتيب الأوائل ومقارنة أداء المجموعات.",
    },
    {
      icon: FileBarChart2,
      title: "تقارير احترافية PDF و Excel",
      desc: "تقارير تفصيلية للحضور والمدفوعات والمتأخرات والامتحانات جاهزة للطباعة والمشاركة.",
    },
    {
      icon: Laptop,
      title: "موبايل + ويب + ويندوز أوفلاين",
      desc: "ثبّت المنصة كتطبيق PWA على موبايلك أو اشتغل على الكمبيوتر حتى لو الإنترنت قطع.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-50 relative overflow-x-clip">
      {/* Subtle Ambient Background Grid & Glow */}
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-35" />
      <div className="pointer-events-none fixed -top-40 right-1/2 translate-x-1/2 h-[420px] w-[780px] rounded-full bg-blue-600/18 blur-[120px]" />

      {/* Top Sticky Navbar — Zero admin links exposed */}
      <header className="sticky top-0 z-30 border-b border-[#1e2d4a]/80 bg-[#080c16]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/">
            <RwnLogo size="md" subtitle="BUILDING YOUR DIGITAL FUTURE" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-300">
            <a href="#features" className="hover:text-blue-400 transition-colors">
              المميزات
            </a>
            <a href="#pricing" className="hover:text-blue-400 transition-colors">
              الباقات والأسعار
            </a>
            <a href="#how-it-works" className="hover:text-blue-400 transition-colors">
              كيف تبدأ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="outline" size="sm">
                تسجيل الدخول
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">
                <Gift className="h-3.5 w-3.5" />
                جرّب ٣ أيام مجاناً
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        {/* HERO SECTION */}
        <section className="py-12 sm:py-16 lg:py-22 text-center">
          {/* Free Trial Badge */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-500/40 bg-blue-500/10 px-4 py-1.5 text-xs sm:text-sm font-bold text-blue-300 shadow-[0_0_24px_-6px_rgba(59,130,246,0.5)]">
            <Sparkles className="h-4 w-4 text-sky-400" />
            عرض حصري: جرّب المنصة مجاناً لمدة ٣ أيام كاملة بدون دفع أو فيزا
          </div>

          <h1 className="mx-auto max-w-4xl text-3xl font-extrabold leading-[1.25] tracking-tight text-white sm:text-5xl lg:text-6xl">
            أدِر طلابك وسنترك باحترافية مع{" "}
            <span className="bg-gradient-to-l from-sky-300 via-blue-400 to-blue-500 bg-clip-text text-transparent">
              RWN Teacher OS
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            أقوى نظام مصري لإدارة الطلاب، المجموعات، الحضور بالباركود Code 128، المدفوعات،
            والامتحانات من مكان واحد سريع ومريح على الموبايل والكمبيوتر.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <Link href="/register" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto px-9 text-base">
                <Gift className="h-5 w-5" />
                ابدأ تجربتك المجانية (٣ أيام)
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <a href="#pricing" className="w-full sm:w-auto">
              <Button
                variant="outline"
                size="lg"
                className="w-full sm:w-auto px-8"
              >
                شوف الباقات والأسعار
              </Button>
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs font-semibold text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-blue-400" />
              تفعيل فوري خلال ثواني
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-blue-400" />
              ٣ أيام مجاناً بدون أي التزام
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-blue-400" />
              عزل وحماية كاملة لبيانات كل مدرس
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-blue-400" />
              الأسعار تبدأ من ٣٠٠ ج.م / شهرياً
            </span>
          </div>

          {/* Sleek Hero Dashboard Mockup Showcase */}
          <div className="relative mx-auto mt-14 max-w-5xl rounded-3xl border border-blue-500/25 bg-gradient-to-b from-[#111c34] to-[#0b1222] p-2 sm:p-3 shadow-[0_30px_90px_-20px_rgba(37,99,235,0.35)]">
            <div className="rounded-2xl border border-[#1e2d4a] bg-[#0a1020] p-4 sm:p-6 text-right">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1e2d4a] pb-4">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/rwn-logo.png"
                    alt="RWN Tech"
                    className="h-9 w-9 rounded-xl border border-blue-500/30 object-cover scale-110"
                  />
                  <div>
                    <div className="text-sm font-extrabold text-white">
                      لوحة تحكم المدرس — معاينة حية
                    </div>
                    <div className="text-xs text-blue-300/80">
                      تجربة مجانية ٣ أيام مفعّلة • وضع متصل
                    </div>
                  </div>
                </div>
                <Badge variant="success">
                  <Zap className="h-3 w-3" />
                  ماسح الباركود جاهز
                </Badge>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-4">
                {[
                  { label: "إجمالي الطلاب", value: "٢٤٨ طالب", color: "text-blue-400" },
                  { label: "حضور النهارده", value: "١٨٦ حاضر", color: "text-emerald-400" },
                  { label: "تحصيل الشهر", value: "٨٢,٤٠٠ ج.م", color: "text-sky-300" },
                  { label: "المجموعات النشطة", value: "٩ مجموعات", color: "text-indigo-300" },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-[#1e2d4a] bg-[#0f182e] p-4"
                  >
                    <div className="text-xs text-slate-400">{kpi.label}</div>
                    <div className={`mt-1.5 text-xl font-extrabold ${kpi.color}`}>
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section id="features" className="py-16 scroll-mt-20">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="default" className="mb-3">
              كل اللي السنتر محتاجه
            </Badge>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
              مميزات مصممة لراحة المدرس المصري
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-400">
              بواجهة عربية مصرية مريحة للعين وسريعة جداً على الموبايل واللابتوب.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((item) => (
              <div
                key={item.title}
                className="group rounded-2xl border border-[#1e2d4a] bg-[#0e1629]/85 p-6 transition-all hover:border-blue-500/50 hover:bg-[#111d36] hover:-translate-y-0.5"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-600/15 text-blue-400 transition-colors group-hover:bg-blue-600 group-hover:text-white">
                  <item.icon className="h-6 w-6" />
                </div>
                <h3 className="text-base font-extrabold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 3-DAY FREE TRIAL BANNER */}
        <section className="my-6 rounded-3xl border border-blue-500/35 bg-gradient-to-l from-blue-700/30 via-[#0f1c38] to-[#0b1326] p-7 sm:p-10 rwn-glow">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="text-center lg:text-right space-y-2.5 max-w-2xl">
              <Badge variant="warning" className="text-xs px-3 py-1">
                <Gift className="h-3.5 w-3.5" />
                عرض لفترة محدودة
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                جرّب RWN Teacher OS مجاناً ٣ أيام كاملة قبل ما تدفع جنيه!
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                سجّل حسابك دلوقتي واستخدم الحضور بالباركود وإدارة الطلاب والمدفوعات والامتحانات
                فوراً لمدة ٣ أيام — وبعد التجربة اختار الباقة المناسبة ليك وكل بياناتك محفوظة بالكامل.
              </p>
            </div>
            <Link href="/register" className="shrink-0 w-full sm:w-auto">
              <Button size="lg" variant="amber" className="w-full sm:w-auto px-8">
                <Gift className="h-5 w-5" />
                فعّل تجربتي المجانية دلوقتي
              </Button>
            </Link>
          </div>
        </section>

        {/* PRICING / PACKAGES SECTION */}
        <section id="pricing" className="py-16 scroll-mt-20">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="default" className="mb-3">
              الباقات والأسعار
            </Badge>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
              اختار الباقة المناسبة لحجم سنترك
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-400">
              كل الباقات تبدأ بتجربة مجانية ٣ أيام كاملة — وتقدر ترقّي أو تعدّل باقتك في أي وقت.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4 items-stretch">
            {packages.map((pkg) => {
              const isPopular = pkg.code === "BASIC";
              return (
                <div
                  key={pkg.id}
                  className={`relative flex flex-col justify-between rounded-3xl border p-6 transition-all ${
                    isPopular
                      ? "border-blue-500 bg-gradient-to-b from-[#132347] to-[#0d162b] rwn-glow lg:-translate-y-2"
                      : "border-[#1e2d4a] bg-[#0e1629]/90 hover:border-blue-500/40"
                  }`}
                >
                  {isPopular ? (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-blue-600 to-sky-500 px-3.5 py-1 text-xs font-extrabold text-white shadow-lg">
                        <Sparkles className="h-3 w-3" />
                        الأكثر طلباً
                      </span>
                    </div>
                  ) : null}

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-extrabold text-white">
                        {pkg.nameAr}
                      </h3>
                      <span className="rounded-lg bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] font-bold text-blue-300">
                        {pkg.code}
                      </span>
                    </div>

                    <p className="mt-2 min-h-[40px] text-xs leading-relaxed text-slate-400">
                      {pkg.descriptionAr}
                    </p>

                    <div className="mt-5 flex items-baseline gap-1.5 border-y border-[#1e2d4a] py-4">
                      <span className="text-3xl font-extrabold text-white">
                        {formatEgp(pkg.priceEgp)}
                      </span>
                      <span className="text-xs text-slate-400">
                        / {formatArNumber(pkg.durationDays)} يوم
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 text-center text-xs">
                      <div className="rounded-xl bg-[#091020] border border-[#1e2d4a] py-2 px-1">
                        <div className="text-slate-400">عدد الطلاب</div>
                        <div className="font-extrabold text-blue-300">
                          {formatArNumber(pkg.maxStudents)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#091020] border border-[#1e2d4a] py-2 px-1">
                        <div className="text-slate-400">الأجهزة</div>
                        <div className="font-extrabold text-blue-300">
                          {formatArNumber(pkg.maxDevices)}
                        </div>
                      </div>
                    </div>

                    <ul className="mt-5 space-y-2.5 text-xs text-slate-200">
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
                        className="w-full"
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

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="py-12 scroll-mt-20">
          <div className="rounded-3xl border border-[#1e2d4a] bg-[#0e1629]/85 p-8 sm:p-10">
            <div className="text-center max-w-xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                إزاي تبدأ في ٣ خطوات بسيطة؟
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                بدون أي إعدادات معقدة — شغلك يبدأ خلال دقيقتين.
              </p>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: "١",
                  title: "سجّل بياناتك وصورتك",
                  desc: "املأ بياناتك وبيانات السنتر وارفع صورتك الشخصية في أقل من دقيقتين.",
                },
                {
                  step: "٢",
                  title: "تفعيل فوري ٣ أيام مجاناً",
                  desc: "حسابك بيفتح على طول وتبدأ تجرب المنصة بكل المميزات بدون دفع أي مبلغ.",
                },
                {
                  step: "٣",
                  title: "اختار باقتك وكمّل شغل",
                  desc: "بعد التجربة اختار الباقة المناسبة ليك مع احتفاظ كامل بكل بيانات طلابك.",
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="flex flex-col items-center rounded-2xl border border-[#1e2d4a] bg-[#091020] p-6 text-center"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-xl font-extrabold text-white shadow-lg shadow-blue-600/30">
                    {s.step}
                  </div>
                  <h3 className="mt-4 text-base font-extrabold text-white">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* TRUST BAR */}
        <section className="py-10 flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-slate-400">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue-400" />
            تشفير وحماية كاملة لبيانات الطلاب والمدرسين
          </span>
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-blue-400" />
            يعمل على Android و iPhone و Windows والويب
          </span>
        </section>
      </main>

      <footer className="relative z-10 mt-8 border-t border-[#1e2d4a] bg-[#060911] py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6">
          <RwnLogo size="sm" subtitle="BUILDING YOUR DIGITAL FUTURE" />
          <p className="text-xs text-slate-500">
            جميع الحقوق محفوظة © {new Date().getFullYear()} RWN Tech — RWN Teacher OS
          </p>
        </div>
      </footer>
    </div>
  );
}
