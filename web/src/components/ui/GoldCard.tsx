import { type ReactNode } from "react";
import { cn } from "@design";

export type GoldCardTone = "default" | "paper" | "raised" | "ghost";

export interface GoldCardProps {
  tone?: GoldCardTone;
  cornerSeal?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  className?: string;
  children?: ReactNode;
}

const toneClasses: Record<GoldCardTone, string> = {
  default: "bg-ink-800/80 ring-1 ring-gold-500/15",
  paper: "bg-paper-50/95 ring-1 ring-gold-500/20",
  raised: "bg-ink-800/90 ring-1 ring-gold-500/30 shadow-[0_0_20px_-4px_rgba(212,175,55,0.25)]",
  ghost: "bg-transparent ring-1 ring-paper-50/8",
};

export function GoldCard({ tone = "default", cornerSeal, header, footer, className, children }: GoldCardProps) {
  return (
    <div className={cn("relative rounded-window p-4", toneClasses[tone], className)}>
      {cornerSeal && (
        <span className="pointer-events-none absolute right-2 top-2 h-5 w-5 rounded-full border border-gold-500/25">
          <span className="absolute inset-[3px] rounded-full bg-gold-500/8" />
        </span>
      )}
      {header && (
        <div className="mb-3 flex items-center gap-2 border-b border-gold-500/10 pb-2">
          {header}
        </div>
      )}
      {children}
      {footer && (
        <div className="mt-3 border-t border-gold-500/10 pt-2 text-[11px] text-paper-300">
          {footer}
        </div>
      )}
    </div>
  );
}
