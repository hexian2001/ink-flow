import { type ReactNode } from "react";
import { cn } from "@design";

export type SealTone = "gold" | "cinnabar" | "blade" | "ink";
export type SealSize = "sm" | "md" | "lg";
export type SealShape = "round" | "square" | "banner";

export interface SealBadgeProps {
  tone?: SealTone;
  size?: SealSize;
  shape?: SealShape;
  animated?: boolean;
  className?: string;
  children?: ReactNode;
}

const toneStyles: Record<SealTone, { color: string; bg: string }> = {
  gold: { color: "#D4AF37", bg: "rgba(212,175,55,0.15)" },
  cinnabar: { color: "#E5484D", bg: "rgba(229,72,77,0.15)" },
  blade: { color: "#5FE0C7", bg: "rgba(95,224,199,0.15)" },
  ink: { color: "#8A93A1", bg: "rgba(138,147,161,0.12)" },
};

const sizeClasses: Record<SealSize, string> = {
  sm: "h-5 min-w-5 px-1.5 text-[10px]",
  md: "h-7 min-w-7 px-2 text-[12px]",
  lg: "h-9 min-w-9 px-2.5 text-[14px]",
};

export function SealBadge({ tone = "gold", size = "md", shape = "square", animated, className, children }: SealBadgeProps) {
  const ts = toneStyles[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center font-bold title-xiaowei",
        sizeClasses[size],
        shape === "round" && "rounded-full",
        shape === "square" && "rounded-stone",
        shape === "banner" && "rounded-stone px-2",
        animated && "animate-pulse",
        className,
      )}
      style={{ color: ts.color, background: ts.bg, border: `1px solid ${ts.color}44` }}
    >
      {children}
    </span>
  );
}
