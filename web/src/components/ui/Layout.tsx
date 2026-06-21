import { type ReactNode } from "react";
import { cn } from "@design";
import { Sidebar, TopNav, type SidebarItem, type SidebarProps, type TopNavProps } from "./Sidebar";

export type { SidebarItem, SidebarProps, TopNavProps };

export interface AppLayoutProps {
  sidebar: SidebarItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  topNav: TopNavProps;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function AppLayout({ sidebar, activeKey, onSelect, topNav, footer, children, className }: AppLayoutProps) {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-ink-950 text-paper-50">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 border-r border-gold-500/10 bg-ink-900/50">
        <Sidebar items={sidebar} activeKey={activeKey} onSelect={onSelect} />
      </aside>

      {/* Main Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopNav {...topNav} />
        <main className={cn("flex-1 overflow-auto", className)}>
          {children}
        </main>
        {footer && (
          <footer className="border-t border-gold-500/8 bg-ink-900/40 px-5 py-2 text-[11px] text-paper-300">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
