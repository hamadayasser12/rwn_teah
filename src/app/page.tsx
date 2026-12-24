import Link from "next/link";
import {
  ArrowLeft,
  Barcode,
  BellRing,
  BookOpen,
  Check,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileBarChart2,
  Gift,
  GraduationCap,
  HelpCircle,
  Laptop,
  Lock,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  WifiOff,
  Zap,
} from "lucide-react";
import { getFounderStats } from "@/lib/founder";
import { formatArNumber } from "@/lib/utils";
import { RwnLogo } from "@/components/rwn-logo";
import { AnimatedRobotHero } from "@/components/animated-robot";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const revalidate = 60;

export default async function HomePage() {
  const founder = await getFounderStats();
  const usedPercent = Math.min(100, Math.round((founder.used / founder.limit) * 100));

  const journeySteps = [
    {
      num: "٠١",
      title: "سجّل بياناتك في دقيقة",
      desc: "اكتب اسمك ومادتك واسم السنتر — أول ١٠٠ مدرس بيتفعلوا فوراً مجاناً مدى الحياة.",
      icon: Gift,
    },
    {
      num: "٠٢",
      title: "حمّل تطبيق الأندرويد (APK)",
      desc: "تطبيق أندرويد حقيقي بتصميم موبايل احترافي وسريع — مش مجرد صفحة ويب تقيلة.",
      icon: Smartphone,
    },
    {
      num: "٠٣",
      title: "شغلك كله أوفلاين على موبايلك",
      desc: "قاعدة بيانات SQLite محلية على جهازك: طلابك، حضورك، مدفوعاتك، وامتحاناتك بسرعة فورية وخصوصية ١٠٠٪.",
      icon: Database,
    },
    {
      num: "٠٤",
      title: "إشعارات وتحديثات فورية",
      desc: "أي إعلان أو ميزة جديدة من RWN Tech بتوصلك إشعار على الموبايل تلقائياً زي أي تطبيق أصلي.",
      icon: BellRing,
    },
  ];

  const detailedFeatures = [
    {
      icon: WifiOff,
      accent: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
      title: "تخزين محلي SQLite — أوفلاين وسرعة فورية",
      desc: "كل بيانات الطلاب والمجموعات والمدفوعات بتتخزن مباشرة على موبايلك بقاعدة بيانات SQLite أصلية. إضافة الطالب والبحث والحضور في أجزاء من الثانية حتى بدون إنترنت، ومفيش حد يطلع على داتا طلابك غيرك.",
    },
    {
      icon: Barcode,
      accent: "text-sky-400 bg-sky-500/15 border-sky-500/30",
      title: "حضور بالباركود Code 128 بكاميرا الموبايل أو USB",
      desc: "كل طالب بياخد كود متسلسل أوتوماتيك (201، 202، 203...) بدون تكرار أبداً. امسح الكارت بكاميرا الموبايل مع صوت واهتزاز فوري، وتنبيه لو الطالب عليه مصروفات أو في مجموعة تانية.",
    },
    {
      icon: CreditCard,
      accent: "text-amber-400 bg-amber-500/15 border-amber-500/30",
      title: "المدفوعات والإيصالات وكشف المتأخرات",
      desc: "سجّل الدفع الكلي أو الجزئي في ثانية، اصدر إيصال برقم فريد وشاركه لولي الأمر، واعرف فوراً إجمالي التحصيل والمتأخرات لكل شهر ولكل مجموعة.",
    },
    {
      icon: BookOpen,
      accent: "text-blue-400 bg-blue-500/15 border-blue-500/30",
      title: "الامتحانات والدرجات والترتيب التلقائي",
      desc: "أنشئ امتحانات لكل مجموعة، ارصد درجات الطلاب كلها من شاشة واحدة سريعة، والنظام يحسب النسبة المئوية وترتيب الأوائل تلقائياً مع إمكانية مشاركة النتائج.",
    },
    {
      icon: BellRing,
      accent: "text-purple-400 bg-purple-500/15 border-purple-500/30",
      title: "إشعارات أندرويد أصلية وتنبيهات تلقائية",
      desc: "مش محتاج تدخل تدور على الأخبار أو المميزات الجديدة — أي إعلان أو عرض من إدارة RWN Tech بيوصلك كإشعار موبايل أصلي وبيظهرلك تلقائياً جوه التطبيق.",
    },
    {
      icon: ShieldCheck,
      accent: "text-cyan-400 bg-cyan-500/15 border-cyan-500/30",
      title: "نسخ احتياطي آمن وحماية من التكرار",
      desc: "نظام ذكي يمنع إضافة نفس الطالب مرتين نهائياً، مع تصدير واستيراد نسخة احتياطية كاملة لملف JSON على موبايلك بضغطة زر في أي وقت.",
    },
  ];

  const includedFreeFeatures = [
    "إدارة كاملة للطلاب بأكواد متسلسلة وكروت باركود Code 128",
    "تنظيم المجموعات وجدولة الحصص اليومية بسهولة",
    "تسجيل الحضور والغياب بكاميرا الموبايل أو ماسح USB أو يدوياً",
    "إدارة المدفوعات الكلية والجزئية وإصدار ومشاركة الإيصالات",
    "رصد درجات الامتحانات وحساب النسب وترتيب الأوائل تلقائياً",
    "تقارير شاملة وتصدير CSV ونسخ احتياطي كامل لبياناتك",
    "تطبيق أندرويد أصلي (APK) شغال أوفلاين بـ SQLite مع إشعارات فورية",
    "خصوصية كاملة: بيانات طلابك محفوظة على جهازك فقط",
  ];

  const faqs = [
    {
      q: "هل فعلاً المنصة مجانية لأول ١٠٠ مدرس؟",
      a: "أيوة، أول ١٠٠ مدرس يسجلوا بياناتهم بيحصلوا على المنصة مفتوحة مجاناً بالكامل مدى الحياة بكل مميزات الباقة الأساسية بدون أي رسوم أو أسعار مخفية.",
    },
    {
      q: "فين بتتحفظ بيانات طلابي ومصاريفهم؟",
      a: "في تطبيق الأندرويد الجديد (الإصدار ٢.٠)، كل بيانات الطلاب والحضور والمدفوعات والامتحانات بتتخزن محلياً على موبايلك في قاعدة بيانات SQLite — مش بتترفع على أي سيرفر ومفيش حد بيشوفها غيرك.",
    },
    {
      q: "هل التطبيق شغال من غير إنترنت؟",
      a: "نعم ١٠٠٪! تقدر تضيف طلاب، تمسح باركود الحضور، تسجل المدفوعات والدرجات، وتطلع التقارير بدون نت وبسرعة لحظية. الإنترنت بيتستخدم بس لتسجيل الدخول واستقبال الإشعارات.",
    },
    {
      q: "لو غيّرت موبايلي إزاي أنقل بياناتي؟",
      a: "من شاشة الإعدادات جوه التطبيق اضغط «تصدير نسخة احتياطية» وهينزل ملف واحد على موبايلك، تقدر تسترجعه على أي موبايل تاني بضغطة واحدة.",
    },
  ];

  return (
    <div
      className="min-h-screen bg-[#060b16] text-slate-50 relative overflow-x-clip"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 85% 45% at 50% -10%, rgba(37, 99, 235, 0.28), transparent), radial-gradient(ellipse 45% 35% at 10% 25%, rgba(56, 189, 248, 0.12), transparent), radial-gradient(ellipse 45% 35% at 90% 60%, rgba(16, 185, 129, 0.08), transparent)",
      }}
    >
      {/* Subtle animated tech grid backdrop */}
      <div className="pointer-events-none fixed inset-0 rwn-grid-bg opacity-25" />

      {/* 0. TOP LAUNCH PROMO ANNOUNCEMENT BAR */}
      <div className="relative z-40 border-b border-emerald-400/25 bg-gradient-to-l from-blue-700 via-indigo-700 to-emerald-700 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center text-xs sm:text-sm font-extrabold">
          <span className="inline-flex items-center gap-1.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-300" />
            </span>
            عرض الإطلاق الحصري: المنصة مجانية بالكامل مدى الحياة لأول ١٠٠ مدرس!
          </span>
          <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-[11px] font-black text-amber-200 border border-white/15">
            {founder.remaining > 0
              ? `متبقي ${formatArNumber(founder.remaining)} مقعد مجاني`
              : "سجّل الآن للانضمام لقائمة الأولوية"}
          </span>
          <Link
            href="/register"
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-0.5 text-[11px] font-black text-slate-950 hover:bg-sky-100 transition-colors"
          >
            احجز مقعدك مجاناً
            <ArrowLeft className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* STICKY NAVBAR */}
      <header className="sticky top-0 z-30 border-b border-[#1c2b47] bg-[#060b16]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="min-w-0">
            <RwnLogo size="sm" subtitle="RWN Tech" className="sm:hidden" />
            <RwnLogo
              size="md"
              subtitle="تطبيق ومنصة إدارة المدرسين"
              className="hidden sm:flex"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-bold text-slate-300">
            <a href="#app-preview" className="hover:text-sky-300 transition-colors">
              تطبيق الموبايل
            </a>
            <a href="#features" className="hover:text-sky-300 transition-colors">
              المميزات
            </a>
            <a href="#free-offer" className="hover:text-emerald-300 transition-colors">
              عرض أول ١٠٠ مدرس
            </a>
            <Link
              href="/grades"
              className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 transition-colors"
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
              <Button size="sm" className="px-3.5 sm:px-4 bg-gradient-to-l from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 border-0 shadow-lg shadow-blue-600/30">
                <Gift className="h-3.5 w-3.5" />
                <span>سجّل مجاناً</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        {/* 1. ANIMATED ROBOT HERO SECTION */}
        <section className="py-10 sm:py-14 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-6 text-center lg:text-right">
              <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/12 px-4 py-1.5 text-xs font-extrabold text-emerald-300 rwn-shimmer">
                <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                <span>الإصدار الجديد ٢.٠ — أوفلاين SQLite + إشعارات موبايل أصلية</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-black leading-[1.22] tracking-tight text-white">
                تطبيقك الذكي لإدارة{" "}
                <span className="bg-gradient-to-l from-sky-300 via-blue-400 to-emerald-300 bg-clip-text text-transparent rwn-gradient-text">
                  طلابك وسنترك بدون نت
                </span>{" "}
                وبسرعة البرق!
              </h1>

              <p className="text-sm sm:text-base leading-relaxed text-slate-300 max-w-2xl mx-auto lg:mx-0">
                انسى البرامج التقيلة والورق وكشوفات الغياب. مع{" "}
                <strong className="text-white">RWN Teacher OS v2.0</strong> شغلك كله بيتحفظ
                محلياً على موبايلك بـ <strong className="text-sky-300">SQLite</strong> — حضور
                بالباركود في أقل من ثانية، مدفوعات وإيصالات فورية، درجات وترتيب أوائل، وإشعارات
                أندرويد أصلية، وخصوصية كاملة ١٠٠٪ لبيانات طلابك.
              </p>

              {/* LIVE FOUNDER OFFER COUNTER BOX */}
              <div className="rounded-2xl border border-emerald-400/35 bg-gradient-to-l from-emerald-950/55 via-[#0d1933] to-blue-950/55 p-4 sm:p-5 text-right shadow-[0_16px_44px_-16px_rgba(16,185,129,0.4)]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                      <Gift className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-sm font-black text-white">
                        مجاني بالكامل مدى الحياة لأول ١٠٠ مدرس
                      </div>
                      <div className="text-[11px] text-emerald-300/90 font-semibold">
                        الباقة الأساسية مفتوحة ليك فور التسجيل — بدون أي اشتراك أو مصاريف
                      </div>
                    </div>
                  </div>
                  <Badge variant="success" className="text-xs px-3 py-1">
                    {founder.remaining > 0
                      ? `متبقي ${formatArNumber(founder.remaining)} من ${formatArNumber(founder.limit)}`
                      : "اكتمل العدد"}
                  </Badge>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#091224] border border-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-emerald-400 via-sky-400 to-blue-500 transition-all duration-700"
                    style={{ width: `${Math.max(6, usedPercent)}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                  <span>سجّل حتى الآن: {formatArNumber(founder.used)} مدرس</span>
                  <span>الحد المجاني الدائم: {formatArNumber(founder.limit)} مدرس</span>
                </div>
              </div>

              {/* PRIMARY CTA BUTTONS */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
                <Link href="/register" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto px-8 py-6 text-base font-black bg-gradient-to-l from-blue-600 via-blue-500 to-sky-500 hover:from-blue-500 hover:to-sky-400 border-0 rwn-pulse-ring"
                  >
                    <Gift className="h-5 w-5" />
                    احجز حسابك المجاني الآن
                    <ArrowLeft className="h-5 w-5" />
                  </Button>
                </Link>
                <a
                  href="/downloads/RWN-Teacher-OS.apk"
                  download="RWN-Teacher-OS.apk"
                  className="w-full sm:w-auto"
                >
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto px-6 py-6 text-base font-extrabold border-sky-400/50 bg-[#0d1933]/80 text-sky-200 hover:bg-sky-500/15 hover:text-white"
                  >
                    <Download className="h-5 w-5 text-sky-400" />
                    تحميل تطبيق أندرويد (APK v2.0)
                  </Button>
                </a>
              </div>

              {/* SECONDARY QUICK LINKS */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-1">
                <Link
                  href="/download"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#243554] bg-[#0d1629] px-3.5 py-2 text-xs font-bold text-sky-300 hover:border-sky-400 transition-colors"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  صفحة التحميل وخطوات التثبيت
                </Link>
                <a
                  href="/downloads/RWN-Teacher-OS-Windows.exe"
                  download="RWN-Teacher-OS-Windows.exe"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#243554] bg-[#0d1629] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-blue-400 transition-colors"
                >
                  <Laptop className="h-3.5 w-3.5 text-blue-400" />
                  نسخة ويندوز (.exe)
                </a>
                <Link
                  href="/grades"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/20 transition-colors"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  درجات الطلاب بالكود
                </Link>
                <Link
                  href="/portal"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  بوابة ولي الأمر
                </Link>
              </div>
            </div>

            {/* INTERACTIVE ANIMATED ROBOT SHOWCASE */}
            <div className="lg:col-span-5">
              <AnimatedRobotHero />
            </div>
          </div>
        </section>

        {/* 2. HOW IT WORKS — 4 ANIMATED STEPS */}
        <section className="py-12 border-t border-[#162238]">
          <div className="text-center max-w-2xl mx-auto mb-9 space-y-2">
            <Badge variant="default">خطوات بسيطة جداً</Badge>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              إزاي بتشتغل المنصة وتطبيق الأندرويد معاك؟
            </h2>
            <p className="text-sm text-slate-400">
              من أول لحظة بتحس إنك شغال على تطبيق موبايل أصلي سريع ومصمم خصيصاً لراحتك.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {journeySteps.map((step, idx) => (
              <div
                key={step.num}
                className={`rwn-fade-up rwn-delay-${idx + 1} group relative rounded-2xl border border-[#1e2f4f] bg-gradient-to-b from-[#0e1930] to-[#0a1122] p-5 space-y-3 hover:border-sky-400/50 transition-all hover:-translate-y-1`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/20 border border-blue-400/35 text-sky-300 group-hover:scale-110 transition-transform">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <span className="text-2xl font-black text-blue-500/35">{step.num}</span>
                </div>
                <h3 className="text-base font-extrabold text-white">{step.title}</h3>
                <p className="text-xs leading-relaxed text-slate-400">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. INTERACTIVE NATIVE ANDROID APP MOCKUP PREVIEW */}
        <section id="app-preview" className="py-12 border-t border-[#162238] scroll-mt-20">
          <div className="rounded-3xl border border-blue-500/30 bg-gradient-to-br from-[#0e1a34] via-[#0a1224] to-[#081020] p-6 sm:p-10 rwn-glow overflow-hidden">
            <div className="grid gap-10 lg:grid-cols-12 items-center">
              <div className="lg:col-span-6 space-y-5">
                <Badge variant="success">
                  <Smartphone className="h-3.5 w-3.5" />
                  تطبيق أندرويد أصلي APK v2.0
                </Badge>
                <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                  تصميم تطبيق موبايل حقيقي..{" "}
                  <span className="text-sky-400">سريع، أوفلاين، وبياناتك على جهازك وحدك</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  أعدنا بناء تطبيق الأندرويد من الصفر عشان يشتغل محلياً بالكامل بقاعدة بيانات{" "}
                  <strong className="text-white">SQLite</strong> جوه موبايلك. مفيش تحميل صفحات
                  بطيئة، مفيش تكرار طلاب، ومفيش قلق على خصوصية طلابك.
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#1e2f4f] bg-[#080f1f]/90 p-3.5 flex items-start gap-3">
                    <Zap className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-white">استجابة فورية 0ms</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        كل الشاشات والقوائم بتفتح في لحظة بدون انتظار سيرفر.
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#1e2f4f] bg-[#080f1f]/90 p-3.5 flex items-start gap-3">
                    <Lock className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-white">خصوصية ١٠٠٪ محلية</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        طلابك ومصاريفك محفوظين على موبايلك بس — محدش يشوفهم.
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#1e2f4f] bg-[#080f1f]/90 p-3.5 flex items-start gap-3">
                    <BellRing className="h-5 w-5 text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-white">إشعارات موبايل أصلية</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        توصلك تنبيهات وإعلانات RWN Tech في شريط الإشعارات فوراً.
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#1e2f4f] bg-[#080f1f]/90 p-3.5 flex items-start gap-3">
                    <Barcode className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-white">ماسح باركود مدمج</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        امسح كارت الطالب بالكاميرا وسجّل حضوره بالصوت والاهتزاز.
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <a href="/downloads/RWN-Teacher-OS.apk" download="RWN-Teacher-OS.apk">
                    <Button size="lg" className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-black">
                      <Download className="h-4 w-4" />
                      تحميل تطبيق الأندرويد (APK)
                    </Button>
                  </a>
                  <Link href="/download">
                    <Button variant="outline" size="lg">
                      خطوات التثبيت بالتفصيل
                    </Button>
                  </Link>
                </div>
              </div>

              {/* ANIMATED PHONE MOCKUP */}
              <div className="lg:col-span-6 flex justify-center">
                <div className="relative w-[290px] sm:w-[320px] rounded-[42px] border-[6px] border-[#1e2f4f] bg-[#080c16] p-3 shadow-[0_32px_80px_-12px_rgba(37,99,235,0.55)]">
                  {/* Phone Notch */}
                  <div className="mx-auto mb-2 h-5 w-28 rounded-full bg-[#02050b] flex items-center justify-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-700" />
                    <span className="h-1.5 w-10 rounded-full bg-slate-800" />
                  </div>

                  {/* Animated Native Notification Banner sliding in */}
                  <div className="rwn-notif-slide mb-2.5 rounded-2xl border border-sky-400/45 bg-[#112042]/95 px-3 py-2 shadow-lg">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shrink-0">
                        <BellRing className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-black text-sky-300">
                          إشعار جديد • RWN Tech
                        </div>
                        <div className="text-[11px] font-bold text-white truncate">
                          تم تفعيل التحديث الجديد مجاناً لحسابك!
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* App Header inside Phone */}
                  <div className="flex items-center justify-between rounded-2xl bg-[#0e1629] border border-[#1e2d4a] px-3 py-2.5 mb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-blue-600 to-sky-400 flex items-center justify-center text-[10px] font-black text-white">
                        RWN
                      </div>
                      <div>
                        <div className="text-[11px] font-extrabold text-white">سنتر الأوائل</div>
                        <div className="text-[9px] text-emerald-400 font-bold">
                          SQLite محلي • جاهز أوفلاين
                        </div>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                      أوفلاين ✓
                    </span>
                  </div>

                  {/* Live Animated Barcode Scanner Box inside Phone */}
                  <div className="relative overflow-hidden rounded-2xl border border-sky-500/35 bg-[#091224] p-3.5 mb-2.5 text-center">
                    <div className="text-[10px] font-bold text-sky-300 mb-2">
                      مسح باركود الحضور الفوري (Code 128)
                    </div>
                    <div className="relative mx-auto h-16 w-48 rounded-xl bg-white/95 p-2 flex items-center justify-center gap-[3px]">
                      {[3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4, 2, 3, 1, 2, 3].map(
                        (w, i) => (
                          <span
                            key={i}
                            className="h-full bg-slate-950 rounded-[1px]"
                            style={{ width: `${w * 2}px` }}
                          />
                        )
                      )}
                      {/* Animated Laser Line */}
                      <div className="rwn-scan-line pointer-events-none absolute inset-x-1 h-0.5 bg-sky-400 shadow-[0_0_12px_3px_rgba(56,189,248,0.95)]" />
                    </div>
                    <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      تم تسجيل الحضور في ٠.٢ ثانية
                    </div>
                  </div>

                  {/* Mini Quick Modules Grid */}
                  <div className="grid grid-cols-3 gap-1.5 mb-3">
                    <div className="rounded-xl border border-[#1e2d4a] bg-[#0e1629] p-2 text-center">
                      <Users className="mx-auto h-4 w-4 text-sky-400 mb-1" />
                      <div className="text-[10px] font-bold text-white">الطلاب</div>
                    </div>
                    <div className="rounded-xl border border-[#1e2d4a] bg-[#0e1629] p-2 text-center">
                      <CreditCard className="mx-auto h-4 w-4 text-emerald-400 mb-1" />
                      <div className="text-[10px] font-bold text-white">الإيصالات</div>
                    </div>
                    <div className="rounded-xl border border-[#1e2d4a] bg-[#0e1629] p-2 text-center">
                      <FileBarChart2 className="mx-auto h-4 w-4 text-amber-400 mb-1" />
                      <div className="text-[10px] font-bold text-white">الامتحانات</div>
                    </div>
                  </div>

                  {/* Native Bottom Tab Bar inside Phone */}
                  <div className="grid grid-cols-5 items-end rounded-2xl border border-[#1e2d4a] bg-[#0c1427] px-2 py-2 text-center">
                    <div className="text-[9px] font-bold text-sky-400">الرئيسية</div>
                    <div className="text-[9px] font-semibold text-slate-400">الطلاب</div>
                    <div className="flex flex-col items-center -mt-5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-400 text-white shadow-lg shadow-blue-600/60 border-2 border-[#080c16]">
                        <Barcode className="h-5 w-5" />
                      </span>
                      <span className="text-[9px] font-extrabold text-sky-300 mt-0.5">الحضور</span>
                    </div>
                    <div className="text-[9px] font-semibold text-slate-400">المدفوعات</div>
                    <div className="text-[9px] font-semibold text-slate-400">المزيد</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. DETAILED FEATURES GRID */}
        <section id="features" className="py-12 border-t border-[#162238] scroll-mt-20">
          <div className="text-center max-w-2xl mx-auto mb-9 space-y-2">
            <Badge variant="default">تفاصيل ومميزات شاملة</Badge>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              كل أداة يحتاجها المدرس والسنتر المصري في مكان واحد
            </h2>
            <p className="text-sm text-slate-400">
              صممنا كل تفصيلة بناءً على مشاكل المدرسين الحقيقية: سرعة، سهولة، ومنع أي أخطاء أو تكرار.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {detailedFeatures.map((feat, idx) => (
              <div
                key={feat.title}
                className={`rwn-fade-up rwn-delay-${Math.min(idx + 1, 6)} rounded-2xl border border-[#1d2d4a] bg-[#0c1528] p-5 space-y-3 hover:border-blue-400/50 transition-all hover:-translate-y-0.5`}
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border ${feat.accent}`}
                >
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-extrabold text-white">{feat.title}</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 5. FREE FOREVER LAUNCH OFFER (ZERO PRICES SHOWN) */}
        <section id="free-offer" className="py-12 border-t border-[#162238] scroll-mt-20">
          <div className="relative overflow-hidden rounded-3xl border border-emerald-400/40 bg-gradient-to-b from-[#10243d] via-[#0c182f] to-[#081020] p-6 sm:p-10 shadow-[0_24px_70px_-20px_rgba(16,185,129,0.35)]">
            <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />

            <div className="relative z-10 grid gap-8 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5 space-y-4 text-center lg:text-right">
                <Badge variant="success" className="rwn-shimmer text-xs px-3.5 py-1">
                  <Gift className="h-3.5 w-3.5" />
                  عرض الإطلاق الخاص — لأول ١٠٠ مدرس
                </Badge>
                <h2 className="text-3xl sm:text-4xl font-black text-white leading-snug">
                  المنصة مفتوحة{" "}
                  <span className="text-emerald-400">مجاناً بالكامل مدى الحياة</span>
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  بمناسبة إطلاق النسخة الجديدة المتطورة، أول{" "}
                  <strong className="text-white">١٠٠ مدرس</strong> يسجلوا بياناتهم بيحصلوا على
                  الباقة الأساسية مفتوحة دايماً معاهم بدون أي مصاريف أو اشتراكات شهرية.
                </p>

                <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2.5 text-sm font-black text-emerald-200">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  {founder.remaining > 0
                    ? `باقي ${formatArNumber(founder.remaining)} مقعد مجاني فقط من أصل ١٠٠`
                    : "اكتملت المقاعد الـ ١٠٠ — سجّل للمراجعة السريعة"}
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center lg:justify-start">
                  <Link href="/register">
                    <Button size="lg" className="w-full sm:w-auto px-8 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black">
                      <Gift className="h-4 w-4" />
                      سجّل مجاناً الآن
                    </Button>
                  </Link>
                  <a href="/downloads/RWN-Teacher-OS.apk" download="RWN-Teacher-OS.apk">
                    <Button variant="outline" size="lg" className="w-full sm:w-auto">
                      <Download className="h-4 w-4 text-sky-400" />
                      حمّل تطبيق الأندرويد
                    </Button>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-white/10 bg-[#080f1f]/85 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#1c2b47] pb-3">
                    <span className="text-base font-black text-white">
                      كل المميزات المفتوحة لك مجاناً:
                    </span>
                    <Badge variant="success">مجاني ١٠٠٪</Badge>
                  </div>
                  <ul className="grid gap-3 sm:grid-cols-2 text-xs sm:text-sm text-slate-200">
                    {includedFreeFeatures.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. STUDENTS & PARENTS PORTALS */}
        <section className="py-12 border-t border-[#162238]">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl border border-amber-400/30 bg-gradient-to-br from-[#1b1c2e] to-[#0c1428] p-6 space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 px-3 py-1 text-xs font-bold text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                للطلاب
              </div>
              <h3 className="text-xl font-black text-white">
                اعرف درجتك وترتيبك بكود الطالب (<span dir="ltr" className="text-amber-300">201، 202...</span>)
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                صفحة سريعة ومباشرة للطلاب لمعرفة نتائج امتحاناتهم وترتيبهم فوراً باستخدام الكود
                الشخصي، مع دعم الامتحانات الإلكترونية المحمية بالـ Lock Screen.
              </p>
              <Link href="/grades" className="inline-block">
                <Button className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold">
                  <Trophy className="h-4 w-4" />
                  فتح صفحة درجات الطلاب
                </Button>
              </Link>
            </div>

            <div className="rounded-3xl border border-emerald-400/30 bg-gradient-to-br from-[#0e222e] to-[#0c1428] p-6 space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 px-3 py-1 text-xs font-bold text-emerald-300">
                <GraduationCap className="h-3.5 w-3.5" />
                لأولياء الأمور
              </div>
              <h3 className="text-xl font-black text-white">
                بوابة ولي الأمر لمتابعة الحضور والمستوى
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                بوابة مخصصة ومبسطة لولي الأمر لمتابعة حضور ابنه وغيابه ودرجاته ومدفوعاته أول بأول
                من غير ما يحتاج يتصل أو يبعت رسائل طول اليوم.
              </p>
              <Link href="/portal" className="inline-block">
                <Button
                  variant="outline"
                  className="border-emerald-400/45 text-emerald-300 hover:bg-emerald-500/15"
                >
                  <GraduationCap className="h-4 w-4" />
                  دخول بوابة ولي الأمر
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* 7. FAQ / MORE DETAILS */}
        <section className="py-12 border-t border-[#162238]">
          <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
            <Badge variant="default">
              <HelpCircle className="h-3.5 w-3.5" />
              أسئلة شائعة
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              كل التفاصيل اللي تهمك قبل ما تبدأ
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {faqs.map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border border-[#1d2d4a] bg-[#0c1528] p-5 space-y-2"
              >
                <h3 className="text-sm sm:text-base font-extrabold text-sky-300">
                  {item.q}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 8. FINAL CTA & SUPPORT BAR */}
        <section className="py-10 border-t border-[#162238]">
          <div className="rounded-3xl border border-[#233658] bg-[#0d1629] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="text-center md:text-right">
              <h2 className="text-xl sm:text-2xl font-black text-white">
                جاهز تنظم سنترك في دقيقتين ومجاناً؟
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                سجّل دلوقتي وحمّل تطبيق الأندرويد الأوفلاين — فريق RWN Tech معاك خطوة بخطوة.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link href="/register">
                <Button size="lg">
                  <Gift className="h-4 w-4" />
                  إنشاء حساب مجاناً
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
                  <MessageCircle className="h-4 w-4" />
                  دعم واتساب (01032190560)
                </Button>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 mt-4 border-t border-[#162238] bg-[#040812] py-6">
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
