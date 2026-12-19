import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "RWN Teacher OS — نظام إدارة المدرسين والسناتر",
  description:
    "منصة مصرية متكاملة من RWN Tech لإدارة الطلاب، المجموعات، الحضور بالباركود، المدفوعات، والامتحانات.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "RWN Teacher OS",
    statusBarStyle: "default",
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
    <html lang="ar-EG" dir="rtl" className={cairo.variable}>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
