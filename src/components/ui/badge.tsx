import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold",
  {
    variants: {
      variant: {
        default: "bg-blue-500/15 text-blue-300 border border-blue-500/30",
        success: "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
        warning: "bg-amber-500/15 text-amber-300 border border-amber-500/30",
        danger: "bg-rose-500/15 text-rose-300 border border-rose-500/30",
        info: "bg-sky-500/15 text-sky-300 border border-sky-500/30",
        secondary: "bg-slate-800/80 text-slate-300 border border-slate-700/80",
        purple: "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
