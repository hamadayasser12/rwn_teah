"use client";

import * as React from "react";
import JsBarcode from "jsbarcode";

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  className?: string;
}

export function BarcodeSvg({
  value,
  height = 52,
  width = 1.6,
  displayValue = true,
  className,
}: BarcodeSvgProps) {
  const svgRef = React.useRef<SVGSVGElement>(null);

  React.useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: "CODE128",
        lineColor: "#0f172a",
        width,
        height,
        displayValue,
        fontSize: 13,
        margin: 6,
        background: "#ffffff",
      });
    } catch (err) {
      console.error("[BarcodeSvg] Failed to render Code 128:", err);
    }
  }, [value, height, width, displayValue]);

  return <svg ref={svgRef} className={className} />;
}
