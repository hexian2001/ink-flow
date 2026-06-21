import { useState, useMemo } from "react";
import { cn } from "@design/cn";
import { GoldCard, SealBadge } from "@ui";
import type { ConflictItem, Severity, ConflictType } from "@/features/consistency/types";
import { getSeverityLabel, getConflictTypeLabel } from "@/features/consistency/types";
interface DriftListProps { conflicts: ConflictItem[]; }
const sevCfg: Record<Severity, { color: string; bg: string; border: string; pulse: boolean }> = {
  critical: { color: "text-cinnabar-500", bg: "bg-cinnabar-500/8", border: "border-cinnabar-500/40", pulse: true },
  warning: { color: "text-gold-500", bg: "bg-gold-500/8", border: "border-gold-500/30", pulse: false },
  info: { color: "text-blade-500", bg: "bg-blade-500/8", border: "border-blade-500/25", pulse: false },
};
const defaultSev = { color: "text-paper-300", bg: "bg-ink-700/40", border: "border-gold-500/15", pulse: false };
const typeIcons: Record<ConflictType, string> = { setting_drift: "\u25c8", character_ooc: "\u25c7", timeline_error: "\u25d0", logic_gap: "\u25b3", power_inconsistency: "\u25c6" };
const defaultTypeIcon = "\u25c6";
export function DriftList({ conflicts }: DriftListProps) {
  const [filter, setFilter] = useState<Severity | "all">("all");
  const filtered = useMemo(() => filter === "all" ? conflicts : conflicts.filter((c) => c.severity === filter), [conflicts, filter]);
  const counts = useMemo(() => ({ all: conflicts.length, critical: conflicts.filter((c) => c.severity === "critical").length, warning: conflicts.filter((c) => c.severity === "warning").length, info: conflicts.filter((c) => c.severity === "info").length }), [conflicts]);
  return (
    <GoldCard header={<div className="flex items-center gap-3"><SealBadge tone="cinnabar" size="sm" shape="square">{"\u6f02"}</SealBadge><span className="title-xiaowei text-lg">{"\u8bbe\u5b9a\u6f02\u79fb\u68c0\u6d4b"}</span><span className="data-mono text-xs text-paper-300">({filtered.length})</span><div className="ml-auto flex gap-1">{(["all", "critical", "warning", "info"] as const).map((f2) => (<button key={f2} onClick={() => setFilter(f2)} className={cn("rounded-[2px] px-2 py-0.5 text-[11px] transition-colors", filter === f2 ? "bg-gold-500/20 text-gold-500 border border-gold-500/40" : "text-paper-300 hover:text-paper-100 border border-transparent")}>{f2 === "all" ? "\u5168\u90e8" : getSeverityLabel(f2)}<span className="ml-1 data-mono">({counts[f2]})</span></button>))}</div></div>} className="h-full">
      <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
        {filtered.length === 0 && <div className="flex items-center justify-center py-8 text-sm text-paper-300"><SealBadge tone="blade" size="sm" shape="round" className="mr-2">{"\u2713"}</SealBadge>{"\u5f53\u524d\u7b5b\u9009\u4e0b\u65e0\u6f02\u79fb\u8bb0\u5f55"}</div>}
        {filtered.map((item, idx) => { const cfg = sevCfg[item.severity] ?? defaultSev; return (
          <div key={item.id} className={cn("relative rounded-page border p-3 transition-all animate-brush-in", cfg.bg, cfg.border, "hover:border-gold-500/30")} style={{ animationDelay: `${idx * 60}ms` }}>
            {cfg.pulse && <span className="absolute -left-px top-3 h-[calc(100%-1.5rem)] w-0.5 animate-pulse rounded-full bg-cinnabar-500" />}
            <div className="flex items-start gap-3"><span className={cn("mt-0.5 text-lg leading-none", cfg.color)}>{typeIcons[item.type] ?? defaultTypeIcon}</span><div className="min-w-0 flex-1"><div className="mb-1 flex items-center gap-2"><span className={cn("rounded-[1px] border px-1.5 py-0.5 text-[10px]", cfg.bg, cfg.color, cfg.border)}>{getConflictTypeLabel(item.type)}</span><span className="data-mono text-[11px] text-paper-300">{item.location}</span><span className={cn("ml-auto text-[10px] font-bold", cfg.color)}>{getSeverityLabel(item.severity)}</span></div><p className="text-sm leading-relaxed text-paper-100">{item.description}</p><div className="mt-1.5 flex items-center gap-2 text-[10px] text-paper-300"><span className="data-mono">{new Date(item.detectedAt).toLocaleString("zh-CN", { hour: "2-digit", minute: "2-digit", month: "numeric", day: "numeric" })}</span>{item.chapter && <span>{"\u00b7 "}{item.chapter}</span>}</div></div></div>
          </div>); })}
      </div>
    </GoldCard>
  );
}
