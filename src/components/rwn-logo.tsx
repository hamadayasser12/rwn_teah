import * as React from "react";
import { cn } from "@/lib/utils";

interface RwnLogoProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  showWordmark?: boolean;
  className?: string;
}

export function RwnLogo({
  size = "md",
  subtitle = "من تطوير RWN Tech",
  showWordmark = true,
  className,
}: RwnLogoProps) {
  const imgSize =
    size === "sm"
      ? "h-9 w-9 rounded-xl"
      : size === "lg"
        ? "h-14 w-14 rounded-2xl"
        : "h-10 w-10 rounded-xl";

  return (
    <div className={cn("flex items-center gap-3 shrink-0", className)}>
      <div
        className={cn(
          "relative overflow-hidden border border-blue-500/35 bg-[#080c16] shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] shrink-0",
          imgSize
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/rwn-logo.png"
          alt="RWN Tech Logo"
          className="h-full w-full object-cover scale-125"
        />
      </div>
      {showWordmark ? (
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              "font-extrabold tracking-tight text-white truncate",
              size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base"
            )}
          >
            RWN <span className="text-blue-400">Teacher OS</span>
          </div>
          {subtitle ? (
            <div className="text-[11px] font-semibold text-blue-300/80 truncate">
              {subtitle}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
