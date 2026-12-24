"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarDays,
  CreditCard,
  FileBarChart2,
  Gift,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  QrCode,
  Settings,
  Sparkles,
  UserCog,
  Users,
  Layers,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { cn, formatArDateTime, formatArNumber } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { RwnLogo } from "@/components/rwn-logo";
import { AnnouncementPopup } from "@/components/announcement-popup";

export interface TeacherShellProps {
  teacherName: string;
  centerName: string;
  avatarUrl: string | null;
  packageNameAr: string;
  isTrial?: boolean;
  isFreeFounder?: boolean;
  trialDaysLeft?: number | null;
  initialUnreadCount?: number;
  isAssistant?: boolean;
  assistantPermissions?: Record<string, boolean> | null;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "الرئيسية", icon: LayoutDashboard, perm: null, teacherOnly: false },
  { href: "/dashboard/students", label: "الطلاب", icon: Users, perm: "students", teacherOnly: false },
  { href: "/dashboard/groups", label: "المجموعات", icon: Layers, perm: "groups", teacherOnly: false },
  { href: "/dashboard/lessons", label: "الحصص", icon: CalendarDays, perm: "lessons", teacherOnly: false },
  { href: "/dashboard/attendance", label: "الحضور والغياب", icon: QrCode, perm: "attendance", teacherOnly: false },
  { href: "/dashboard/payments", label: "المدفوعات", icon: CreditCard, perm: "payments", teacherOnly: false },
  { href: "/dashboard/exams", label: "الامتحانات", icon: BookOpen, perm: "exams", teacherOnly: false },
  { href: "/dashboard/online-exams", label: "الامتحانات الإلكترونية", icon: Sparkles, perm: "exams", teacherOnly: false },
  { href: "/dashboard/whatsapp", label: "واتساب تلقائي", icon: MessageCircle, perm: null, teacherOnly: true },
  { href: "/dashboard/assistants", label: "المساعدين والسكرتارية", icon: UserCog, perm: null, teacherOnly: true },
  { href: "/dashboard/reports", label: "التقارير", icon: FileBarChart2, perm: "reports", teacherOnly: false },
  { href: "/dashboard/announcements", label: "الإعلانات", icon: Megaphone, perm: null, teacherOnly: true },
  { href: "/dashboard/settings", label: "الإعدادات", icon: Settings, perm: null, teacherOnly: true },
];

const MOBILE_BOTTOM_NAV = [
  { href: "/dashboard", label: "الرئيسية", icon: LayoutDashboard },
  { href: "/dashboard/students", label: "الطلاب", icon: Users },
  { href: "/dashboard/attendance", label: "الحضور", icon: QrCode, center: true },
  { href: "/dashboard/payments", label: "المدفوعات", icon: CreditCard },
];

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  linkUrl: string | null;
  createdAt: string;
}

export function TeacherShell({
  teacherName,
  centerName,
  avatarUrl,
  packageNameAr,
  isTrial = false,
  isFreeFounder = false,
  trialDaysLeft = null,
  initialUnreadCount = 0,
  isAssistant = false,
  assistantPermissions = null,
  children,
}: TeacherShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(initialUnreadCount);
  const isOnline = React.useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true
  );

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore offline
    }
  }, []);

  // Fetch full notification list lazily only when bell is opened (eliminates extra login waterfall)

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => {});
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (!isAssistant) return true;
    if (item.teacherOnly) return false;
    if (item.perm && assistantPermissions) {
      return assistantPermissions[item.perm] === true;
    }
    return true;
  });

  const renderNav = () => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {visibleNavItems.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setSidebarOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all",
              active
                ? "bg-gradient-to-l from-blue-600 to-blue-500 text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.75)]"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            )}
          >
            <item.icon className="h-5 w-5 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-50 flex overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:right-0 border-l border-[#1e2d4a] bg-[#0b1120] z-30">
        <div className="border-b border-[#1e2d4a] px-4 py-4">
          <RwnLogo size="sm" subtitle={centerName} />
        </div>

        {renderNav()}

        <div className="border-t border-[#1e2d4a] p-4 space-y-3">
          <div
            className={cn(
              "rounded-xl border px-3 py-2.5 text-xs",
              isFreeFounder
                ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-200"
                : isTrial
                  ? "bg-amber-500/10 border-amber-500/35 text-amber-200"
                  : "bg-blue-500/10 border-blue-500/30 text-blue-200"
            )}
          >
            <div className="flex items-center gap-1.5 text-[11px] opacity-85">
              {isFreeFounder || isTrial ? <Gift className="h-3.5 w-3.5 text-emerald-400" /> : null}
              <span>
                {isFreeFounder
                  ? "مجاني لأول ١٠٠ مدرس"
                  : isTrial
                    ? "فترة التجربة"
                    : "باقتك الحالية"}
              </span>
            </div>
            <div className="font-extrabold text-white mt-0.5">{packageNameAr}</div>
            {!isFreeFounder && isTrial && trialDaysLeft !== null ? (
              <div className="text-[11px] text-amber-300 font-bold mt-0.5">
                متبقي {formatArNumber(trialDaysLeft)} يوم
              </div>
            ) : null}
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            تسجيل الخروج
          </Button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen ? (
        <div
          className="no-print fixed inset-0 z-50 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="fixed inset-y-0 right-0 flex w-72 flex-col border-l border-[#1e2d4a] bg-[#0b1120] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1e2d4a] px-4 py-4">
              <RwnLogo size="sm" subtitle={centerName} />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav()}
            <div className="border-t border-[#1e2d4a] p-4 space-y-3">
              <div
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-xs",
                  isFreeFounder
                    ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-200"
                    : isTrial
                      ? "bg-amber-500/10 border-amber-500/35 text-amber-200"
                      : "bg-blue-500/10 border-blue-500/30 text-blue-200"
                )}
              >
                <div className="flex items-center gap-1.5 text-[11px] opacity-85">
                  {isFreeFounder || isTrial ? <Gift className="h-3.5 w-3.5 text-emerald-400" /> : null}
                  <span>
                    {isFreeFounder
                      ? "مجاني لأول ١٠٠ مدرس"
                      : isTrial
                        ? "فترة التجربة"
                        : "باقتك الحالية"}
                  </span>
                </div>
                <div className="font-extrabold text-white mt-0.5">{packageNameAr}</div>
                {!isFreeFounder && isTrial && trialDaysLeft !== null ? (
                  <div className="text-[11px] text-amber-300 font-bold mt-0.5">
                    متبقي {formatArNumber(trialDaysLeft)} يوم
                  </div>
                ) : null}
              </div>
              <Button
                variant="ghost"
                className="w-full justify-start text-rose-400 hover:bg-rose-500/10"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4" />
                تسجيل الخروج
              </Button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pr-64 min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-14 sm:h-16 items-center justify-between gap-2.5 sm:gap-4 border-b border-[#1e2d4a] bg-[#0b1120]/90 px-3 sm:px-6 backdrop-blur-lg">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="القائمة"
              className="rounded-xl p-2 text-slate-300 hover:bg-white/5 lg:hidden cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 lg:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/rwn-logo.png"
                alt="RWN Tech"
                className="h-7 w-7 rounded-lg object-cover border border-blue-500/35 shrink-0"
              />
              <span className="text-xs sm:text-sm font-extrabold text-white truncate max-w-[130px] sm:max-w-xs">
                {centerName}
              </span>
            </div>
            <div className="hidden lg:block min-w-0">
              <span className="text-sm font-extrabold text-white truncate">{centerName}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {isFreeFounder ? (
              <Link
                href="/dashboard/settings"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
              >
                <Gift className="h-3.5 w-3.5" />
                مجاني لأول ١٠٠ مدرس
              </Link>
            ) : isTrial && trialDaysLeft !== null ? (
              <Link
                href="/dashboard/settings"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
              >
                <Gift className="h-3.5 w-3.5" />
                تجربة مجانية: باقي {formatArNumber(trialDaysLeft)} يوم
              </Link>
            ) : null}

            {/* Online/Offline Indicator — Compact dot on mobile, full pill on sm+ */}
            <div
              title={isOnline ? "متصل" : "وضع أوفلاين"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2 sm:px-2.5 py-1 text-xs font-bold border shrink-0",
                isOnline
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/30"
              )}
            >
              {isOnline ? (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">متصل</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">أوفلاين</span>
                </>
              )}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) loadNotifications();
                }}
                className="relative rounded-xl p-2 text-slate-300 hover:bg-white/5 hover:text-white cursor-pointer"
                aria-label="الإشعارات"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 ? (
                  <span className="absolute top-1 left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:left-0 sm:top-auto sm:mt-2 sm:w-80 rounded-2xl border border-[#243554] bg-[#0e1629] shadow-2xl z-40">
                  <div className="flex items-center justify-between border-b border-[#1e2d4a] px-4 py-3">
                    <span className="text-sm font-bold text-white">الإشعارات</span>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-semibold text-blue-400 hover:underline cursor-pointer"
                      >
                        تحديد الكل كمقروء
                      </button>
                    ) : null}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#1e2d4a]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        مفيش إشعارات جديدة حالياً
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            "p-3.5 text-xs space-y-1",
                            !n.isRead && "bg-blue-500/10"
                          )}
                        >
                          <div className="font-bold text-white">{n.title}</div>
                          <div className="text-slate-300 leading-relaxed">{n.body}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatArDateTime(n.createdAt)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Teacher Profile Chip */}
            <Link
              href="/dashboard/settings"
              className="flex items-center gap-2.5 rounded-xl border border-[#243554] bg-[#0e1629] px-2.5 py-1.5 hover:border-blue-500/50 transition-colors"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={teacherName}
                  className="h-8 w-8 rounded-full object-cover border border-blue-500/35"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-xs font-extrabold text-white">
                  {teacherName.slice(0, 1)}
                </div>
              )}
              <span className="hidden md:inline text-sm font-bold text-white max-w-[140px] truncate">
                {teacherName}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-3 pb-24 sm:p-6 lg:p-8 lg:pb-8 min-w-0 max-w-full">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="التنقل السريع"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#1e2d4a] bg-[#0b1120]/95 backdrop-blur-xl safe-bottom"
      >
        <div className="grid grid-cols-5 items-end px-1.5 pt-1.5 pb-2">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            if (item.center) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col items-center justify-center -mt-6 group"
                >
                  <span
                    className={cn(
                      "flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white border-2 border-[#080c16] transition-transform active:scale-95",
                      active ? "rwn-pulse-ring scale-105" : "shadow-[0_10px_24px_-6px_rgba(37,99,235,0.7)]"
                    )}
                  >
                    <item.icon className="h-6 w-6" />
                  </span>
                  <span
                    className={cn(
                      "mt-1 text-[10px] font-extrabold",
                      active ? "text-blue-400" : "text-slate-400"
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-all active:scale-95",
                  active ? "text-blue-400" : "text-slate-400 hover:text-slate-200"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-xl transition-colors",
                    active ? "bg-blue-500/18" : ""
                  )}
                >
                  <item.icon className="h-[18px] w-[18px]" />
                </span>
                <span className="text-[10px] font-bold">{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-slate-400 hover:text-slate-200 transition-all active:scale-95 cursor-pointer"
          >
            <span className="flex h-7 w-10 items-center justify-center rounded-xl">
              <Menu className="h-[18px] w-[18px]" />
            </span>
            <span className="text-[10px] font-bold">المزيد</span>
          </button>
        </div>
      </nav>
      {!isAssistant ? <AnnouncementPopup /> : null}
    </div>
  );
}
