import { useState, useMemo } from "react";
import { GoldCard, SealBadge, BrushInput } from "@ui";
import type { MemoryFragment } from "@/features/consistency/types";
interface MemoryRetrievalProps { fragments: MemoryFragment[]; }
function getSimColor(sim: number): string { if (sim >= 0.85) return "#5FE0C7"; if (sim >= 0.75) return "#C9A86A"; return "#E5484D"; }
export function MemoryRetrieval({ fragments }: MemoryRetrievalProps) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => { if (!query.trim()) return fragments; const q = query.toLowerCase(); return fragments.filter((f) => f.content.toLowerCase().includes(q) || f.source?.toLowerCase().includes(q) || f.tags?.some((t) => t.toLowerCase().includes(q))); }, [fragments, query]);
  return (
    <GoldCard header={<div className="flex items-center gap-3"><SealBadge tone="ink" size="sm" shape="square">{"\u5fc6"}</SealBadge><span className="title-xiaowei text-lg">RAG {"\u8bb0\u5fc6\u68c0\u7d22"}</span><span className="data-mono text-xs text-paper-300">{filtered.length}/{fragments.length} {"\u7247\u6bb5"}</span></div>} className="h-full">
      <div className="mb-3"><BrushInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={"\u68c0\u7d22\u8bb0\u5fc6\u7247\u6bb5\u2026"} size="sm" /></div>
      <div className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1">
        {filtered.length === 0 && <div className="flex items-center justify-center py-8 text-sm text-paper-300">{"\u672a\u627e\u5230\u5339\u914d\u7684\u8bb0\u5fc6\u7247\u6bb5"}</div>}
        {filtered.map((frag, idx) => { const simColor = getSimColor(frag.similarity); return (
          <div key={frag.id} className="animate-brush-in rounded-page border border-gold-500/15 bg-ink-900/40 p-3 transition-all hover:border-gold-500/30" style={{ animationDelay: `${idx * 60}ms` }}>
            <p className="mb-2 text-sm leading-relaxed text-paper-100">{frag.content}</p>
            <div className="mb-2 flex flex-wrap items-center gap-2">{frag.source && <span className="rounded-[1px] bg-gold-500/10 px-1.5 py-0.5 text-[10px] text-gold-500">{frag.source}</span>}{frag.tags?.map((tag) => <span key={tag} className="rounded-[1px] bg-ink-700/60 px-1.5 py-0.5 text-[10px] text-paper-300">#{tag}</span>)}</div>
            <div className="flex items-center gap-4"><div className="flex-1"><div className="mb-1 flex items-center justify-between"><span className="text-[10px] text-paper-300">{"\u76f8\u4f3c\u5ea6"}</span><span className="data-mono text-[10px]" style={{ color: simColor }}>{(frag.similarity * 100).toFixed(0)}%</span></div><div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700/60"><div className="h-full rounded-full transition-all duration-1000 ease-out" style={{ width: `${frag.similarity * 100}%`, background: simColor, boxShadow: `0 0 6px ${simColor}44` }} /></div></div><div className="flex flex-col items-end"><span className="text-[9px] text-paper-300">{"\u8d28\u91cf"}</span><span className="data-mono text-sm font-bold" style={{ color: frag.score >= 85 ? "#5FE0C7" : "#C9A86A" }}>{frag.score}</span></div></div>
          </div>); })}
      </div>
    </GoldCard>
  );
}
