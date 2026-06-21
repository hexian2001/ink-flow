import { type ReactNode } from "react";
import { cn } from "@design";

export interface SidebarItem {
  key: string;
  label: string;
  meta?: string;
  disabled?: boolean;
}

export interface SidebarProps {
  items: SidebarItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}

export function Sidebar({ items, activeKey, onSelect }: SidebarProps) {
  return (
    <nav className="flex h-full flex-col">
      <div className="px-4 py-4">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-stone bg-cinnabar-500/15 ring-1 ring-cinnabar-500/30 text-[13px] title-xiaowei text-cinnabar-400">凌</span>
          <span className="title-xiaowei text-base text-gold-100">凌霄工坊</span>
        </div>
      </div>
      <div className="h-px bg-gold-500/10" />
      <div className="flex-1 overflow-y-auto py-2">
        {items.map(item => (
          <button
            key={item.key}
            onClick={() => !item.disabled && onSelect(item.key)}
            disabled={item.disabled}
            className={cn(
              "flex w-full items-center gap-3 px-4 py-2 text-left text-[13px] transition-all",
              activeKey === item.key
                ? "bg-gold-500/10 text-gold-100 ring-1 ring-gold-500/20"
                : "text-paper-200 hover:bg-ink-700/40 hover:text-paper-100",
              item.disabled && "opacity-40 cursor-not-allowed",
            )}
          >
            {item.meta && (
              <span className={cn(
                "w-6 text-center text-[10px] data-mono",
                activeKey === item.key ? "text-gold-400" : "text-paper-300",
              )}>{item.meta}</span>
            )}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

export interface TopNavProps {
  chapterLabel?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  status?: ReactNode;
}

export function TopNav({ chapterLabel, title, subtitle, actions, status }: TopNavProps) {
  return (
    <header className="flex items-center justify-between border-b border-gold-500/12 bg-ink-900/60 px-5 py-2.5">
      <div className="flex items-center gap-3">
        {chapterLabel && <span className="chapter-no text-base text-gold-400">{chapterLabel}</span>}
        <div>
          <div className="text-[15px] font-medium text-paper-50">{title}</div>
          {subtitle && <div className="text-[11px] text-paper-300">{subtitle}</div>}
        </div>
      </div>
      <div className="flex items-center gap-3">
        {status}
        {actions}
      </div>
    </header>
  );
}
