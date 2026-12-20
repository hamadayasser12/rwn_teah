import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080c16] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-l from-blue-600 to-blue-500 text-white shadow-[0_6px_22px_-6px_rgba(37,99,235,0.65)] hover:from-blue-500 hover:to-sky-500 active:scale-[0.98]",
        destructive:
          "bg-rose-600/90 text-white shadow-sm hover:bg-rose-500 active:scale-[0.98]",
        outline:
          "border border-[#26385b] bg-[#0e1629]/80 text-slate-100 hover:border-blue-500/60 hover:bg-[#16223d] hover:text-white",
        secondary:
          "bg-[#16223d] text-slate-100 border border-[#243554] hover:bg-[#1e2d4f]",
        ghost:
          "text-slate-300 hover:bg-white/5 hover:text-white",
        link:
          "text-blue-400 underline-offset-4 hover:underline hover:text-blue-300",
        amber:
          "bg-gradient-to-l from-amber-500 to-orange-500 text-slate-950 font-extrabold shadow-[0_6px_20px_-6px_rgba(245,158,11,0.55)] hover:from-amber-400 hover:to-orange-400",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-7 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
