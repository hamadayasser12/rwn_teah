"use client";

import * as React from "react";
import { formatArNumber, formatEgp } from "@/lib/utils";

export function AnimatedNumber({
  value,
  isCurrency = false,
  durationMs = 650,
}: {
  value: number;
  isCurrency?: boolean;
  durationMs?: number;
}) {
  const [display, setDisplay] = React.useState(0);

  React.useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    if (target === 0) {
      const id = window.setTimeout(() => setDisplay(0), 0);
      return () => window.clearTimeout(id);
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <>{isCurrency ? formatEgp(display) : formatArNumber(display)}</>;
}
