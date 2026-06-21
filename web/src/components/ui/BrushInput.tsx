import { type InputHTMLAttributes, type TextareaHTMLAttributes, type ReactNode, forwardRef } from "react";
import { cn } from "@design";

export type BrushInputSize = "sm" | "md" | "lg";

export interface BrushInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  leading?: ReactNode;
  hint?: string;
  error?: string;
  maxCount?: number;
  size?: BrushInputSize;
}

export const BrushInput = forwardRef<HTMLInputElement, BrushInputProps>(
  ({ label, leading, hint, error, maxCount, size = "md", className, value, ...rest }, ref) => {
    const len = typeof value === "string" ? value.length : 0;
    return (
      <label className="block">
        {label && (
          <span className="mb-1 block text-[12px] text-paper-200">{label}</span>
        )}
        <div className="relative flex items-center">
          {leading && <span className="absolute left-2.5 text-[14px] text-paper-300">{leading}</span>}
          <input
            ref={ref}
            value={value}
            className={cn(
              "w-full rounded-stone bg-ink-900/60 text-[13px] text-paper-50 placeholder:text-paper-300/50 outline-none ring-1 transition-all",
              leading ? "pl-8 pr-3" : "px-3",
              size === "sm" ? "py-1.5" : size === "lg" ? "py-3" : "py-2",
              error ? "ring-cinnabar-500/50" : "ring-paper-50/10 focus:ring-gold-500/40",
              className,
            )}
            {...rest}
          />
        </div>
        {(hint || error || maxCount) && (
          <div className="mt-1 flex items-center justify-between text-[10px]">
            <span className={error ? "text-cinnabar-400" : "text-paper-300"}>{error || hint}</span>
            {maxCount && <span className="data-mono text-paper-300">{len}/{maxCount}</span>}
          </div>
        )}
      </label>
    );
  },
);
BrushInput.displayName = "BrushInput";

export interface BrushTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  maxCount?: number;
}

export const BrushTextarea = forwardRef<HTMLTextAreaElement, BrushTextareaProps>(
  ({ label, hint, error, maxCount, className, value, rows = 3, ...rest }, ref) => {
    const len = typeof value === "string" ? value.length : 0;
    return (
      <label className="block">
        {label && <span className="mb-1 block text-[12px] text-paper-200">{label}</span>}
        <textarea
          ref={ref}
          value={value}
          rows={rows}
          className={cn(
            "w-full resize-none rounded-stone bg-ink-900/60 px-3 py-2 text-[13px] text-paper-50 placeholder:text-paper-300/50 outline-none ring-1 transition-all",
            error ? "ring-cinnabar-500/50" : "ring-paper-50/10 focus:ring-gold-500/40",
            className,
          )}
          {...rest}
        />
        {(hint || error || maxCount) && (
          <div className="mt-1 flex items-center justify-between text-[10px]">
            <span className={error ? "text-cinnabar-400" : "text-paper-300"}>{error || hint}</span>
            {maxCount && <span className="data-mono text-paper-300">{len}/{maxCount}</span>}
          </div>
        )}
      </label>
    );
  },
);
BrushTextarea.displayName = "BrushTextarea";
