import Link from "next/link";
import {
  Barcode,
  BookOpen,
  CheckCircle2,
  CreditCard,
  FileBarChart2,
  GraduationCap,
  Laptop,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function HomePage() {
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
      title: "تقارير شاملة PDF و Excel",
      desc: "تقارير تفصيلية للحضور والمدفوعات والمتأخرات والامتحانات جاهزة للطباعة والمشاركة.",
    },
    {
      icon: Laptop,
      title: "ويب + تطبيق ويندوز أوفلاين",
      desc: "اشتغل من المتصفح أو من تطبيق ويندوز حتى لو النت قطع، والبيانات هتتزامن أوتوماتيك.",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-teal-50/30">
      {/* Top Navbar — Zero admin links exposed */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <div className="text-lg font-extrabold tracking-tight text-slate-900">
                RWN Teacher OS
              </div>
              <div className="text-[11px] font-semibold text-teal-700">
                من تطوير RWN Tech
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link href="/register/status">
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex">
                متابعة حالة طلبك
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="sm">
                تسجيل الدخول
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">سجل كمدرس جديد</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-4 py-1.5 text-xs font-bold text-teal-800">
            <ShieldCheck className="h-4 w-4" />
            نظام إدارة المدرسين والسناتر رقم ١ في مصر — من RWN Tech
          </div>
          <h1 className="text-3xl font-extrabold leading-tight text-slate-900 sm:text-5xl">
            أهلاً بيك في{" "}
            <span className="text-teal-700">RWN Teacher OS</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
            نظّم طلابك ومجموعاتك وحصصك وحضور الباركود والمدفوعات والامتحانات من مكان واحد بسيط وسريع —
            على الويب وعلى تطبيق ويندوز حتى بدون إنترنت.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto px-8">
                سجّل حسابك دلوقتي
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto px-8">
                عندي حساب — تسجيل الدخول
              </Button>
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-slate-500">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-teal-600" />
              تفعيل آمن بمراجعة إدارة RWN Tech
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-teal-600" />
              الباقة الأساسية تبدأ من ٥٠٠ ج.م / شهرياً
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-teal-600" />
              عزل كامل وخصوصية لبيانات كل مدرس
            </span>
          </div>
        </div>

        {/* Features Grid */}
        <section className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((item) => (
            <Card
              key={item.title}
              className="border-slate-200/80 transition-shadow hover:shadow-md"
            >
              <CardContent className="p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <item.icon className="h-6 w-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* How Registration Works */}
        <section className="mt-16 rounded-3xl border border-teal-100 bg-white p-8 shadow-xs">
          <h2 className="text-center text-2xl font-extrabold text-slate-900">
            إزاي تبدأ في ٣ خطوات بس؟
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "١",
                title: "سجّل بياناتك وصورتك",
                desc: "املأ بياناتك وبيانات السنتر والمادة وارفع صورتك الشخصية في دقيقتين.",
              },
              {
                step: "٢",
                title: "مراجعة وتفعيل من RWN Tech",
                desc: "فريق RWN Tech بيراجع طلبك ويفعل حسابك ويخصصلك الباقة المناسبة.",
              },
              {
                step: "٣",
                title: "ابدأ شغلك فوراً",
                desc: "سجّل دخولك وابدأ إضافة طلابك وطباعة كروت الباركود ومتابعة الحضور والتحصيل.",
              },
            ].map((s) => (
              <div
                key={s.step}
                className="flex flex-col items-center text-center rounded-2xl bg-slate-50 p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 text-lg font-extrabold text-white">
                  {s.step}
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        جميع الحقوق محفوظة © {new Date().getFullYear()} RWN Tech — RWN Teacher OS
      </footer>
    </div>
  );
}
