import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import { WhatsAppSupportFab } from "@/components/whatsapp-support-fab";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#080c16",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "RWN Teacher OS — نظام إدارة المدرسين والسناتر | RWN Tech",
  description:
    "منصة RWN Tech المصرية وتطبيق الأندرويد الأوفلاين لإدارة الطلاب، المجموعات، الحضور بالباركود Code 128، المدفوعات، والامتحانات. مجاني بالكامل لأول ١٠٠ مدرس!",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "RWN Teacher OS",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar-EG" dir="rtl" className={`${cairo.variable} dark`}>
      <body className="min-h-screen bg-[#080c16] font-sans text-slate-50 antialiased selection:bg-blue-600/40 selection:text-white">
        {children}
        <PwaRegister />
        <WhatsAppSupportFab />
      </body>
    </html>
  );
}
