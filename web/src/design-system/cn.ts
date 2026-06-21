import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * cn — 合并 className, 同步处理 Tailwind 冲突
 * 例: cn("p-2", condition && "p-4", className)  → 最终只有一个 p-* 生效
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
