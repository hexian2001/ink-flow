import { type ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@design";

export type InkButtonVariant = "primary" | "ghost" | "blade" | "cinnabar" | "ink";
export type InkButtonSize = "sm" | "md" | "lg";

export interface InkButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: InkButtonVariant;
  size?: InkButtonSize;
  stamped?: boolean;
}

const variantClasses: Record<InkButtonVariant, string> = {
  primary: "bg-gold-500/15 text-gold-100 ring-1 ring-gold-500/40 hover:bg-gold-500/25 hover:ring-gold-400/60",
  ghost: "bg-transparent text-paper-100 ring-1 ring-paper-50/15 hover:ring-paper-50/30 hover:bg-ink-700/40",
  blade: "bg-blade-500/15 text-blade-300 ring-1 ring-blade-500/40 hover:bg-blade-500/25",
  cinnabar: "bg-cinnabar-500/15 text-cinnabar-400 ring-1 ring-cinnabar-500/40 hover:bg-cinnabar-500/25",
  ink: "bg-ink-700 text-paper-100 hover:bg-ink-600",
};

const sizeClasses: Record<InkButtonSize, string> = {
  sm: "px-2.5 py-1 text-[12px]",
  md: "px-4 py-2 text-[13px]",
  lg: "px-6 py-2.5 text-[14px]",
};

export const InkButton = forwardRef<HTMLButtonElement, InkButtonProps>(
  ({ variant = "ghost", size = "md", stamped, className, children, ...rest }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-stone font-medium transition-all duration-200 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed",
        variantClasses[variant],
        sizeClasses[size],
        stamped && "shadow-[0_0_12px_rgba(212,175,55,0.3)]",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  ),
);
InkButton.displayName = "InkButton";
