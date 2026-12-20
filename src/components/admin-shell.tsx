"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ClipboardCheck,
  Laptop,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  ScrollText,
  Users,
  X,
} from "lucide-react";
import { cn, formatArDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { RwnLogo } from "@/components/rwn-logo";

const ADMIN_NAV = [
  { href: "/admin", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/admin/teacher-requests", label: "طلبات التسجيل", icon: ClipboardCheck },
  { href: "/admin/teachers", label: "إدارة المدرسين", icon: Users },
  { href: "/admin/devices", label: "الأجهزة والتراخيص", icon: Laptop },
  { href: "/admin/packages", label: "باقات الاشتراك", icon: Package },
  { href: "/admin/announcements", label: "الإعلانات والإضافات", icon: Megaphone },
  { href: "/admin/audit-logs", label: "سجل الأمان", icon: ScrollText },
];

export function AdminShell({
  adminName,
  children,
}: {
  adminName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<
    Array<{ id: string; title: string; body: string; isRead: boolean; createdAt: string }>
  >([]);
  const [unreadCount, setUnreadCount] = React.useState(0);

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore
    }
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadNotifications();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadNotifications]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setUnreadCount(0);
    setNotifications((p) => p.map((n) => ({ ...n, isRead: true })));
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const renderLinks = () => (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {ADMIN_NAV.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setSidebarOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all",
              active
                ? "bg-gradient-to-l from-blue-600 to-indigo-600 text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.75)]"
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
    <div className="min-h-screen bg-[#080c16] text-slate-50 flex">
      {/* Desktop Dark Admin Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:right-0 border-l border-[#1e2d4a] bg-[#0b1120] z-30">
        <div className="border-b border-[#1e2d4a] px-4 py-4">
          <RwnLogo size="sm" subtitle="Super Admin Control" />
        </div>
        {renderLinks()}
        <div className="border-t border-[#1e2d4a] p-4">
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

      {/* Mobile Sidebar */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="fixed inset-y-0 right-0 flex w-72 flex-col border-l border-[#1e2d4a] bg-[#0b1120]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1e2d4a] px-4 py-4">
              <RwnLogo size="sm" subtitle="Super Admin" />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderLinks()}
            <div className="border-t border-[#1e2d4a] p-4">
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

      <div className="flex-1 flex flex-col lg:pr-64 min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#1e2d4a] bg-[#0b1120]/90 px-4 sm:px-6 backdrop-blur-lg">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-slate-300 hover:bg-white/5 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-extrabold text-white">
              لوحة إدارة RWN Tech
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) loadNotifications();
                }}
                className="relative rounded-xl p-2 text-slate-300 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 ? (
                  <span className="absolute top-1 left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                ) : null}
              </button>
              {notifOpen ? (
                <div className="absolute left-0 mt-2 w-80 rounded-2xl border border-[#243554] bg-[#0e1629] shadow-2xl z-40">
                  <div className="flex items-center justify-between border-b border-[#1e2d4a] px-4 py-3">
                    <span className="text-sm font-bold text-white">إشعارات الإدارة</span>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-semibold text-blue-400 hover:underline cursor-pointer"
                      >
                        تحديد كمقروء
                      </button>
                    ) : null}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#1e2d4a]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        مفيش إشعارات جديدة
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-3.5 text-xs space-y-1">
                          <div className="font-bold text-white">{n.title}</div>
                          <div className="text-slate-300">{n.body}</div>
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

            <div className="rounded-xl bg-blue-500/15 border border-blue-500/35 px-3 py-1.5 text-xs font-bold text-blue-200">
              {adminName}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div key={pathname} className="rwn-page-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
