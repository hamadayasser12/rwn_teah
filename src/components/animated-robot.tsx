"use client";

import * as React from "react";
import { Bell, Cpu, QrCode, ShieldCheck, Sparkles, WifiOff } from "lucide-react";

const ROBOT_MESSAGES = [
  "أهلاً يا مستر! أنا روبوت RWN — بدير سنترك في ثانية 🤖",
  "بيانات طلابك محفوظة أوفلاين على موبايلك بـ SQLite 🔒",
  "حضور بالباركود Code 128 في أقل من ثانية ⚡",
  "عرض الإطلاق: مجاني بالكامل لأول ١٠٠ مدرس 🎁",
];

export function AnimatedRobotHero() {
  const [msgIndex, setMsgIndex] = React.useState(0);
  const [excited, setExcited] = React.useState(false);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setMsgIndex((i) => (i + 1) % ROBOT_MESSAGES.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, []);

  const handleTap = () => {
    setExcited(true);
    setMsgIndex((i) => (i + 1) % ROBOT_MESSAGES.length);
    window.setTimeout(() => setExcited(false), 700);
  };

  return (
    <div className="relative mx-auto flex flex-col items-center justify-center py-4 select-none">
      {/* Ambient glowing halo */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-72 w-72 sm:h-80 sm:w-80 rounded-full bg-gradient-to-tr from-blue-600/30 via-sky-400/20 to-emerald-400/15 blur-3xl rwn-drift" />
      </div>

      {/* Rotating dashed tech ring */}
      <div className="pointer-events-none absolute h-[290px] w-[290px] sm:h-[340px] sm:w-[340px] rounded-full border border-dashed border-sky-400/25 rwn-orbit-slow" />
      <div className="pointer-events-none absolute h-[220px] w-[220px] sm:h-[260px] sm:w-[260px] rounded-full border border-blue-500/20" />

      {/* Live Speech Bubble */}
      <div
        key={msgIndex}
        className="rwn-fade-up relative z-20 mb-4 max-w-[300px] sm:max-w-[340px] rounded-2xl border border-sky-400/40 bg-[#0d1933]/95 px-4 py-2.5 text-center shadow-[0_12px_36px_-8px_rgba(56,189,248,0.45)] backdrop-blur-md"
      >
        <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-extrabold text-sky-100">
          <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          <span>{ROBOT_MESSAGES[msgIndex]}</span>
        </div>
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 h-3.5 w-3.5 rotate-45 border-b border-r border-sky-400/40 bg-[#0d1933]" />
      </div>

      {/* Floating orbiting chips */}
      <div className="hidden sm:flex items-center gap-1.5 absolute top-20 right-0 z-20 rounded-xl border border-emerald-400/35 bg-[#0a162b]/90 px-3 py-1.5 text-[11px] font-extrabold text-emerald-300 shadow-lg backdrop-blur-md rwn-float">
        <WifiOff className="h-3.5 w-3.5" />
        شغال أوفلاين SQLite
      </div>
      <div
        className="hidden sm:flex items-center gap-1.5 absolute top-32 left-0 z-20 rounded-xl border border-sky-400/35 bg-[#0a162b]/90 px-3 py-1.5 text-[11px] font-extrabold text-sky-300 shadow-lg backdrop-blur-md rwn-float"
        style={{ animationDelay: "1.1s" }}
      >
        <QrCode className="h-3.5 w-3.5" />
        باركود Code 128
      </div>
      <div
        className="hidden sm:flex items-center gap-1.5 absolute bottom-12 right-2 z-20 rounded-xl border border-amber-400/35 bg-[#0a162b]/90 px-3 py-1.5 text-[11px] font-extrabold text-amber-300 shadow-lg backdrop-blur-md rwn-float"
        style={{ animationDelay: "0.6s" }}
      >
        <Bell className="h-3.5 w-3.5" />
        إشعارات موبايل فورية
      </div>
      <div
        className="hidden sm:flex items-center gap-1.5 absolute bottom-10 left-2 z-20 rounded-xl border border-blue-400/35 bg-[#0a162b]/90 px-3 py-1.5 text-[11px] font-extrabold text-blue-300 shadow-lg backdrop-blur-md rwn-float"
        style={{ animationDelay: "1.7s" }}
      >
        <ShieldCheck className="h-3.5 w-3.5" />
        خصوصية ١٠٠٪
      </div>

      {/* Interactive SVG Robot Character */}
      <button
        type="button"
        onClick={handleTap}
        aria-label="اضغط على روبوت RWN"
        className={`relative z-10 cursor-pointer focus:outline-none transition-transform duration-300 ${
          excited ? "scale-110" : "hover:scale-105"
        }`}
      >
        <div className="rwn-robot-float">
          <svg
            viewBox="0 0 260 280"
            className="h-60 w-56 sm:h-72 sm:w-68 drop-shadow-[0_24px_35px_rgba(37,99,235,0.45)]"
            role="img"
            aria-label="روبوت RWN Tech الذكي المتحرك"
          >
            <defs>
              <linearGradient id="rwnBodyGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1e3a8a" />
                <stop offset="50%" stopColor="#1d4ed8" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
              <linearGradient id="rwnShellGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e2e8f0" />
                <stop offset="55%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
              <linearGradient id="rwnVisorGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#071124" />
                <stop offset="100%" stopColor="#0f2347" />
              </linearGradient>
              <linearGradient id="rwnGlowCyan" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#34d399" />
              </linearGradient>
              <filter id="neonGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Antenna + glowing orb */}
            <line x1="130" y1="42" x2="130" y2="18" stroke="#60a5fa" strokeWidth="5" strokeLinecap="round" />
            <circle cx="130" cy="14" r="10" fill="#38bdf8" filter="url(#neonGlow)" />
            <circle cx="130" cy="14" r="5" fill="#ffffff" />

            {/* Side ear pods */}
            <rect x="44" y="72" width="16" height="36" rx="8" fill="#2563eb" stroke="#60a5fa" strokeWidth="2" />
            <rect x="200" y="72" width="16" height="36" rx="8" fill="#2563eb" stroke="#60a5fa" strokeWidth="2" />

            {/* Robot Head */}
            <rect
              x="58"
              y="40"
              width="144"
              height="96"
              rx="34"
              fill="url(#rwnShellGrad)"
              stroke="#60a5fa"
              strokeWidth="3"
            />
            {/* Visor */}
            <rect
              x="72"
              y="55"
              width="116"
              height="66"
              rx="22"
              fill="url(#rwnVisorGrad)"
              stroke="#38bdf8"
              strokeWidth="2.2"
            />

            {/* Expressive Blinking Eyes */}
            <g className="rwn-robot-blink">
              <ellipse cx="105" cy="84" rx="12" ry="14" fill="url(#rwnGlowCyan)" filter="url(#neonGlow)" />
              <ellipse cx="155" cy="84" rx="12" ry="14" fill="url(#rwnGlowCyan)" filter="url(#neonGlow)" />
              <circle cx="109" cy="79" r="4" fill="#ffffff" />
              <circle cx="159" cy="79" r="4" fill="#ffffff" />
            </g>

            {/* Friendly glowing smile */}
            <path
              d="M 114 104 Q 130 116 146 104"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="4"
              strokeLinecap="round"
              filter="url(#neonGlow)"
            />

            {/* Neck */}
            <rect x="114" y="136" width="32" height="14" rx="5" fill="#1e293b" stroke="#3b82f6" strokeWidth="2" />

            {/* Waving Left Arm */}
            <g className="rwn-robot-wave">
              <path
                d="M 72 162 Q 36 145 30 112"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <circle cx="30" cy="108" r="12" fill="#38bdf8" stroke="#ffffff" strokeWidth="2.5" />
            </g>

            {/* Right Arm holding smart tablet */}
            <path
              d="M 188 164 Q 218 180 212 204"
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="16"
              strokeLinecap="round"
            />
            <circle cx="210" cy="206" r="11" fill="#3b82f6" stroke="#93c5fd" strokeWidth="2" />

            {/* Torso */}
            <rect
              x="72"
              y="148"
              width="116"
              height="90"
              rx="28"
              fill="url(#rwnBodyGrad)"
              stroke="#60a5fa"
              strokeWidth="3"
            />

            {/* Chest Screen with RWN emblem + animated pulse */}
            <rect
              x="92"
              y="168"
              width="76"
              height="48"
              rx="14"
              fill="#071124"
              stroke="#38bdf8"
              strokeWidth="2"
            />
            <text
              x="130"
              y="194"
              textAnchor="middle"
              fill="#38bdf8"
              fontWeight="900"
              fontSize="16"
              fontFamily="system-ui, sans-serif"
            >
              RWN
            </text>
            <rect x="106" y="203" width="48" height="4" rx="2" fill="#10b981" filter="url(#neonGlow)" />

            {/* Hover Thruster */}
            <path d="M 102 238 L 158 238 L 148 252 L 112 252 Z" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
            <ellipse cx="130" cy="264" rx="34" ry="8" fill="#38bdf8" opacity="0.35" filter="url(#neonGlow)" />
            <ellipse cx="130" cy="262" rx="18" ry="4" fill="#60a5fa" opacity="0.85" />
          </svg>
        </div>
      </button>

      {/* Mobile chip row below robot */}
      <div className="mt-2 flex flex-wrap sm:hidden items-center justify-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
          <WifiOff className="h-3 w-3" />
          أوفلاين SQLite
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 text-[10px] font-bold text-sky-300">
          <Cpu className="h-3 w-3" />
          سريع جداً
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold text-amber-300">
          <Bell className="h-3 w-3" />
          إشعارات موبايل
        </span>
      </div>
    </div>
  );
}
