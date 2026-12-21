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
  ShieldCheck,
  Smartphone,
  Trophy,
  UserCog,
  Users,
  Wallet,
  Wand2,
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
    descriptionAr: "تنظيم كامل للطلاب والمجموعات والمدفوعات من أول يوم",
    priceEgp: 300,
    durationDays: 30,
    features: ["إدارة الطلاب بأكواد متسلسلة", "المجموعات والحصص", "المدفوعات والإيصالات"],
  },
  {
    id: "basic",
    code: "BASIC",
    nameAr: "الباقة الأساسية",
    descriptionAr: "الأكثر اختياراً — حضور بالباركود وامتحانات واستيراد Excel",
    priceEgp: 500,
    durationDays: 30,
    features: [
      "إدارة الطلاب والمجموعات والحصص",
      "حضور بالباركود Code 128 بالكاميرا أو USB",
      "المدفوعات والإيصالات والمتأخرات",
      "الامتحانات والدرجات والترتيب التلقائي",
      "استيراد وتصدير Excel",
    ],
  },
  {
    id: "pro",
    code: "PRO",
    nameAr: "باقة المحترفين",
    descriptionAr: "تقارير PDF احترافية + تطبيق ويندوز أوفلاين + حسابات السكرتارية",
    priceEgp: 850,
    durationDays: 30,
    features: [
      "كل مميزات الباقة الأساسية",
      "تقارير PDF جاهزة للطباعة",
      "تطبيق ويندوز والعمل أوفلاين ومزامنة",
      "حسابات المساعدين والسكرتارية بصلاحيات محددة",
    ],
  },
  {
    id: "premium",
    code: "PREMIUM",
    nameAr: "الباقة المميزة",
    descriptionAr: "منظومة السنتر الذكي الكاملة — امتحانات بالـ Lock Screen وواتساب تلقائي",
    priceEgp: 1400,
    durationDays: 30,
    features: [
      "كل مميزات باقة المحترفين",
      "الامتحانات الإلكترونية (Lock Screen + توليد من المذكرة)",
      "إشعارات واتساب تلقائية لأولياء الأمور",
      "بوابة ولي الأمر والطالب",
    ],
  },
];

const PUBLIC_PACKAGE_DESCRIPTIONS: Record<string, string> = {
  STARTER: "تنظيم كامل للطلاب والمجموعات والمدفوعات من أول يوم",
  BASIC: "الأكثر اختياراً — حضور بالباركود وامتحانات واستيراد Excel",
  PRO: "تقارير PDF احترافية + تطبيق ويندوز أوفلاين + حسابات السكرتارية",
  PREMIUM: "منظومة السنتر الذكي الكاملة — امتحانات بالـ Lock Screen وواتساب تلقائي",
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

  const dailyReliefItems = [
    {
      before: "كشوفات ورق بتضيع وزحمة قدام القاعة قبل كل حصة",
      after: "كود متسلسل لكل طالب (201، 202...) + مسح باركود Code 128 في أقل من ثانية وغياب محسوب أوتوماتيك.",
      icon: Barcode,
    },
    {
      before: "تلخبطة في الحسابات ومين دفع الشهر ومين عليه باقي",
      after: "إيصالات فورية وكشف متأخرات جاهز، وأول ما الطالب يمسح الكارت يظهرلك تنبيه لو عليه مصروفات.",
      icon: CreditCard,
    },
    {
      before: "سهر ساعات في كتابة الامتحان وتصحيح مئات الأوراق",
      after: "ارفع المذكرة (PDF أو Word أو صورة)، النظام يجهز امتحان صارم متدرج الصعوبة بـ Lock Screen ويصحح لوحده.",
      icon: Wand2,
    },
    {
      before: "مكالمات ورسائل أولياء الأمور طول اليوم للسؤال عن المستوى",
      after: "إشعارات واتساب تلقائية + بوابة ولي الأمر + صفحة درجات فورية بالكود تطمّن البيت وتوفر وقتك.",
      icon: MessageCircle,
    },
  ];

  const coreFeatures = [
    {
      icon: Users,
      title: "ملف كامل لكل طالب بكود متسلسل",
      desc: "كل طالب يأخذ كوداً سهلاً (201، 202، 203...) مع سجل حضوره ودرجاته ومدفوعاته وكارت باركود جاهز للطباعة.",
    },
    {
      icon: Lock,
      title: "امتحانات إلكترونية محمية (Lock Screen)",
      desc: "الطالب يدخل بالاسم والكود وتُقفل الشاشة بملء الشاشة حتى التسليم، مع رصد أي محاولة خروج وتصحيح تلقائي صارم.",
    },
    {
      icon: UserCog,
      title: "حسابات للمساعدين والسكرتارية",
      desc: "أنشئ حساباً لكل مساعد بصلاحيات محددة (حضور، طلاب، مدفوعات) بدون الاطلاع على إجمالي أرباحك أو حذف البيانات.",
    },
    {
      icon: FileBarChart2,
      title: "تقارير فورية وExcel وPDF",
      desc: "استيراد الطلاب من Excel في ثانية وتصدير تقارير الحضور والمتأخرات والدرجات جاهزة للطباعة.",
    },
    {
      icon: Smartphone,
      title: "تطبيق أندرويد + ويندوز + ويب",
      desc: "افتح شغلك من الموبايل أو اللابتوب أو المتصفح — بياناتك متزامنة وآمنة ومعزولة بالكامل لكل مدرس.",
    },
    {
      icon: ShieldCheck,
      title: "خصوصية كاملة واستقرار عالٍ",
      desc: "كل مدرس له مساحة بيانات منفصلة ومحمية بالكامل، وسرعة استجابة فورية حتى مع آلاف الطلاب.",
    },
  ];

  return (
    <div
      className="min-h-screen bg-[#080d18] text-slate-50 relative overflow-x-clip"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 80% 45% at 50% -10%, rgba(37, 99, 235, 0.22), transparent), radial-gradient(ellipse 50% 35% at 15% 15%, rgba(245, 158, 11, 0.08), transparent)",
      }}
    >
      {/* Clean Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#1c2b47] bg-[#080d18]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="min-w-0">
            <RwnLogo size="sm" subtitle="RWN Tech" className="sm:hidden" />
            <RwnLogo
              size="md"
              subtitle="نظام إدارة المدرسين والسناتر"
              className="hidden sm:flex"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-300">
            <a href="#relief" className="hover:text-white transition-colors">
              إزاي بتساعدك؟
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              المميزات
            </a>
            <a href="#packages" className="hover:text-white transition-colors">
              الباقات
            </a>
            <Link
              href="/grades"
              className="inline-flex items-center gap-1 font-bold text-amber-300 hover:text-amber-200 transition-colors"
            >
              <Trophy className="h-3.5 w-3.5" />
              درجات الطلاب
            </Link>
            <Link href="/portal" className="hover:text-emerald-300 transition-colors">
              بوابة ولي الأمر
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link href="/login">
              <Button variant="outline" size="sm" className="px-3.5">
                دخول
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="px-3.5 sm:px-4">
                <Gift className="h-3.5 w-3.5" />
                <span>٣ أيام مجاناً</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* 1. EDITORIAL PHOTOGRAPHIC HERO */}
        <section className="py-10 sm:py-14 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-6 space-y-5 text-center lg:text-right">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>تجربة مجانية ٣ أيام كاملة — بدون كارت أو التزام</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.25] tracking-tight text-white">
                ركّز في الشرح والتدريس..{" "}
                <span className="text-sky-400">
                  وسيب إدارة السنتر والطلاب علينا
                </span>
              </h1>

              <p className="text-sm sm:text-base leading-relaxed text-slate-300">
                منصة <strong className="text-white">RWN Teacher OS</strong> مبنية خصيصاً
                للمدرس والسنتر المصري على أرض الواقع: حضور بالباركود في ثانية، حسابات ومصروفات
                مضبوطة بالجنيه، امتحانات إلكترونية بتتجهز من مذكرتك وتتصحح لوحدها، ومتابعة
                تلقائية لولي الأمر.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
                <Link href="/register" className="w-full sm:w-auto">
                  <Button size="lg" className="w-full sm:w-auto px-7">
                    <Gift className="h-4 w-4" />
                    ابدأ تجربتك المجانية الآن
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/grades" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto px-6 border-amber-400/45 text-amber-200 hover:bg-amber-500/15"
                  >
                    <Trophy className="h-4 w-4 text-amber-300" />
                    اعرف درجاتك بالكود (للطلاب)
                  </Button>
                </Link>
              </div>

              {/* Clean Direct Downloads & Portal Links */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-2">
                <a
                  href="/downloads/RWN-Teacher-OS.apk"
                  download="RWN-Teacher-OS.apk"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#243554] bg-[#0e172a] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-blue-400 hover:text-white transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-sky-400" />
                  تحميل أندرويد (APK)
                </a>
                <a
                  href="/downloads/RWN-Teacher-OS-Windows.exe"
                  download="RWN-Teacher-OS-Windows.exe"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#243554] bg-[#0e172a] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-blue-400 hover:text-white transition-colors"
                >
                  <Laptop className="h-3.5 w-3.5 text-blue-400" />
                  تحميل ويندوز (.exe)
                </a>
                <Link
                  href="/portal"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#243554] bg-[#0e172a] px-3.5 py-2 text-xs font-bold text-emerald-300 hover:border-emerald-400 transition-colors"
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  بوابة ولي الأمر
                </Link>
              </div>
            </div>

            {/* Real Editorial Teaching Photograph */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-[#233658] bg-[#0d1629] p-2.5 shadow-2xl">
                <div className="relative overflow-hidden rounded-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/photo-teacher-center.jpg"
                    alt="مدرس مصري يدير الحصة والحضور بسهولة باستخدام RWN Teacher OS"
                    loading="eager"
                    fetchPriority="high"
                    className="w-full aspect-video object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080d18]/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-xl bg-[#080d18]/85 backdrop-blur-sm border border-white/10 px-3 py-1.5 text-xs font-bold text-white">
                      حضور بالباركود • مدفوعات • امتحانات تلقائية
                    </span>
                    <span className="rounded-xl bg-emerald-600/90 px-3 py-1.5 text-xs font-extrabold text-white">
                      جاهز للشغل في دقيقتين
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. WHAT BURDEN DOES IT REMOVE FROM THE TEACHER? (REAL PAIN -> REAL RELIEF) */}
        <section id="relief" className="py-12 border-t border-[#162238] scroll-mt-20">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 space-y-4">
              <Badge variant="default">على أرض الواقع</Badge>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-snug">
                إيه الحمل اليومي اللي المنصة بتشيله من على كتفك؟
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                كل دقيقة بتضيعها في كشوفات الورق أو تجميع الحسابات أو تصحيح الامتحانات يدوياً،
                المنصة بتخلصها في ثواني عشان ترجع لبيتك مرتاح وتكبر شغلك بنظام.
              </p>
              <div className="overflow-hidden rounded-2xl border border-[#233658] shadow-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/photo-teacher-desk.jpg"
                  alt="مكتب مدرس منظم بدون فوضى ورق بفضل نظام إدارة السنتر"
                  loading="lazy"
                  decoding="async"
                  className="w-full aspect-video object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 grid gap-3.5 sm:grid-cols-2">
              {dailyReliefItems.map((item) => (
                <div
                  key={item.before}
                  className="rounded-2xl border border-[#1d2d4a] bg-[#0d1629] p-5 space-y-3 hover:border-blue-500/45 transition-colors"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/15 border border-blue-500/30 text-sky-400">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-bold text-rose-300/90 line-through decoration-rose-400/60">
                    {item.before}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-100 leading-relaxed">
                    {item.after}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. STUDENTS & PARENTS EXPERIENCE (PHOTOGRAPHIC SPOTLIGHT) */}
        <section className="py-12 border-t border-[#162238]">
          <div className="rounded-3xl border border-[#233658] bg-[#0d1629] p-5 sm:p-8">
            <div className="grid gap-7 lg:grid-cols-12 items-center">
              <div className="lg:col-span-6 order-2 lg:order-1 space-y-4">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/12 px-3 py-1 text-xs font-bold text-amber-300">
                  <Trophy className="h-3.5 w-3.5" />
                  تجربة منظمة ومشجّعة لطلابك وأولياء الأمور
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-snug">
                  الطالب يمتحن في أمان ويعرف درجته وترتيبه بكوده (<span dir="ltr" className="text-amber-300">201، 202...</span>)
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  المدرس يرفع المذكرة أو الدرس فيطلعله امتحان صارم متدرج الصعوبة وموزع الدرجات بدقة.
                  الطالب يفتح اللينك بالاسم والكود، الشاشة تتقفل (<strong className="text-white">Lock Screen</strong>)
                  لحد ما يسلّم، والدرجة تترصد وتوصل لولي الأمر تلقائياً.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Link href="/grades">
                    <Button className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold">
                      <Trophy className="h-4 w-4" />
                      صفحة درجات الطلاب بالكود
                    </Button>
                  </Link>
                  <Link href="/portal">
                    <Button variant="outline" className="border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10">
                      <GraduationCap className="h-4 w-4" />
                      بوابة ولي الأمر الكاملة
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6 order-1 lg:order-2">
                <div className="overflow-hidden rounded-2xl border border-[#233658] shadow-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/photo-students-exam.jpg"
                    alt="طلاب ثانوية يراجعون دروسهم ونتائج امتحاناتهم بابتسامة وتفاؤل"
                    loading="lazy"
                    decoding="async"
                    className="w-full aspect-video object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. CORE FEATURES GRID */}
        <section id="features" className="py-12 border-t border-[#162238] scroll-mt-20">
          <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
            <Badge variant="default">أدوات عملية جاهزة للشغل</Badge>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              كل اللي محتاجه في سنترك داخل منصة واحدة سريعة
            </h2>
            <p className="text-sm text-slate-400">
              بدون تعقيد أو خطوات زيادة — مصممة تفتح بسرعة فائقة على أي موبايل أو كمبيوتر.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {coreFeatures.map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-[#1d2d4a] bg-[#0d1629] p-5 space-y-2.5 hover:border-blue-500/45 transition-colors"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/15 border border-blue-500/30 text-blue-400">
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-extrabold text-white">{feat.title}</h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 5. PRICING PACKAGES */}
        <section id="packages" className="py-12 border-t border-[#162238] scroll-mt-20">
          <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
            <Badge variant="default">باقات واضحة ومناسبة لكل سنتر</Badge>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              ابدأ ٣ أيام مجاناً.. واختار الباقة اللي تناسب شغلك
            </h2>
            <p className="text-sm text-slate-400">
              الاشتراك والتجديد الفوري متاح عبر{" "}
              <strong className="text-white">فودافون كاش أو إنستاباي</strong> على رقم{" "}
              <span dir="ltr" className="font-extrabold text-emerald-400">
                01032190560
              </span>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {packages.map((pkg) => {
              const isPopular = pkg.code === "BASIC" || pkg.code === "PREMIUM";
              return (
                <div
                  key={pkg.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 ${
                    pkg.code === "PREMIUM"
                      ? "border-blue-500/60 bg-gradient-to-b from-[#132244] to-[#0c1428]"
                      : isPopular
                        ? "border-sky-500/45 bg-[#0f1a33]"
                        : "border-[#1d2d4a] bg-[#0d1629]"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-extrabold text-white">{pkg.nameAr}</h3>
                        {pkg.code === "PREMIUM" ? (
                          <Badge variant="default">الأشمل</Badge>
                        ) : pkg.code === "BASIC" ? (
                          <Badge variant="success">الأكثر طلباً</Badge>
                        ) : null}
                      </div>
                      {pkg.descriptionAr ? (
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {pkg.descriptionAr}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold text-white">
                        {formatEgp(pkg.priceEgp)}
                      </span>
                      <span className="text-xs font-semibold text-slate-400">
                        / {pkg.durationDays === 30 ? "شهرياً" : `${formatArNumber(pkg.durationDays)} يوم`}
                      </span>
                    </div>

                    <ul className="space-y-2 text-xs text-slate-200">
                      {pkg.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 space-y-2">
                    <a
                      href={`https://wa.me/201032190560?text=${encodeURIComponent(
                        `السلام عليكم، أريد تفعيل ${
                          pkg.code === "PREMIUM" ? "باقة البريميوم" : pkg.nameAr
                        } (${pkg.priceEgp} ج.م شهرياً) على منصة RWN Teacher OS.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      <Button
                        variant={pkg.code === "PREMIUM" || pkg.code === "BASIC" ? "default" : "outline"}
                        className={`w-full ${
                          pkg.code === "PREMIUM"
                            ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                            : ""
                        }`}
                      >
                        <MessageCircle className="h-4 w-4" />
                        تفعيل {pkg.code === "PREMIUM" ? "باقة البريميوم" : pkg.nameAr} (واتساب)
                      </Button>
                    </a>
                    <Link href="/register" className="block">
                      <Button variant="ghost" size="sm" className="w-full text-xs text-slate-300">
                        أو ابدأ ٣ أيام تجربة مجانية
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. SIMPLE 3-STEP START + DIRECT PAYMENT/SUPPORT BAR */}
        <section className="py-12 border-t border-[#162238]">
          <div className="rounded-3xl border border-[#233658] bg-[#0d1629] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                  ابدأ شغلك على المنصة في دقيقتين
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  سجّل بياناتك ← الحساب يفتح فوراً ٣ أيام مجاناً ← أضف مجموعاتك وطلابك وابدأ فوراً.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link href="/register">
                  <Button size="lg">
                    <BookOpen className="h-4 w-4" />
                    إنشاء حساب مدرس مجاناً
                  </Button>
                </Link>
                <a
                  href="https://wa.me/201032190560"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15"
                  >
                    <Wallet className="h-4 w-4" />
                    دعم واشتراك واتساب (01032190560)
                  </Button>
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1c2b47] pt-5 text-xs text-slate-400">
              <div className="flex flex-wrap items-center gap-4">
                <Link href="/download" className="font-bold text-sky-400 hover:underline inline-flex items-center gap-1">
                  <Download className="h-3.5 w-3.5" />
                  تحميل تطبيق أندرويد وويندوز
                </Link>
                <Link href="/grades" className="font-bold text-amber-300 hover:underline inline-flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5" />
                  نتائج ودرجات الطلاب بالكود
                </Link>
                <Link href="/portal" className="font-bold text-emerald-400 hover:underline inline-flex items-center gap-1">
                  <GraduationCap className="h-3.5 w-3.5" />
                  بوابة ولي الأمر
                </Link>
              </div>
              <span>يعمل على Android و iPhone و Windows والويب</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-4 border-t border-[#162238] bg-[#060a12] py-6">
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
