import { useState } from "react";
import { cn } from "@design/cn";
import { GoldCard, SealBadge } from "@ui";
import type { TimelineEvent } from "@/features/consistency/types";
interface TimelineViewProps { events: TimelineEvent[]; }
export function TimelineView({ events }: TimelineViewProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const conflictCount = events.filter((e) => !e.consistent).length;
  return (
    <GoldCard header={<div className="flex items-center gap-3"><SealBadge tone="blade" size="sm" shape="square">{"\u7ebf"}</SealBadge><span className="title-xiaowei text-lg">{"\u65f6\u95f4\u7ebf\u77db\u76fe\u68c0\u6d4b"}</span>{conflictCount > 0 ? <span className="ml-auto flex items-center gap-1.5 text-[11px] text-cinnabar-500"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cinnabar-500" />{"\u68c0\u51fa "}{conflictCount}{" \u5904\u77db\u76fe"}</span> : <span className="ml-auto text-[11px] text-blade-500">{"\u2713 \u65f6\u95f4\u7ebf\u4e00\u81f4"}</span>}</div>} className="h-full">
      <div className="overflow-x-auto pb-2"><div className="relative min-w-[600px] px-2 py-4">
        <div className="absolute left-0 right-0 top-[36px] h-px bg-gradient-to-r from-gold-500/10 via-gold-500/40 to-gold-500/10" />
        <div className="relative flex justify-between gap-2">{events.map((event) => { const isConflict = !event.consistent; return (
          <div key={event.id} className="relative flex flex-col items-center" style={{ flex: "1 1 0", minWidth: "80px" }} onMouseEnter={() => setHovered(event.id)} onMouseLeave={() => setHovered(null)}>
            <span className="data-mono mb-1 whitespace-nowrap text-[10px] text-paper-300">{event.chapter}</span>
            <div className="relative z-10 mb-2">{isConflict ? <div className="relative"><span className="absolute inset-0 -m-1 animate-pulse rounded-full bg-cinnabar-500/30" /><div className="relative h-3.5 w-3.5 rounded-full border-2 border-ink-950 bg-cinnabar-500" style={{ boxShadow: "0 0 8px rgba(229,72,77,0.6)" }} /></div> : <div className="h-3 w-3 rounded-full border-2 border-ink-950 bg-gold-500" style={{ boxShadow: "0 0 6px rgba(201,168,106,0.4)" }} />}</div>
            <div className={cn("max-w-[100px] text-center text-[11px] leading-tight transition-opacity", isConflict ? "text-cinnabar-400" : "text-paper-200", hovered === event.id ? "opacity-100" : "opacity-70")}>{event.event}</div>
            <span className="data-mono mt-1 whitespace-nowrap text-[9px] text-paper-300/60">{event.time}</span>
            {isConflict && hovered === event.id && <div className="absolute top-[68px] z-20 w-48 animate-brush-in rounded-page border border-cinnabar-500/40 bg-ink-900/95 p-2.5 shadow-xl"><div className="mb-1 flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-cinnabar-500" /><span className="text-[10px] font-bold text-cinnabar-500">{"\u77db\u76fe\u68c0\u51fa"}</span></div><p className="text-[11px] leading-relaxed text-paper-100">{event.conflictNote}</p></div>}
          </div>); })}</div>
        <div className="mt-6 flex items-center justify-center gap-6 text-[11px]"><div className="flex items-center gap-1.5"><div className="h-2.5 w-2.5 rounded-full border border-ink-950 bg-gold-500" /><span className="text-paper-300">{"\u4e00\u81f4\u4e8b\u4ef6"}</span></div><div className="flex items-center gap-1.5"><div className="relative"><div className="h-2.5 w-2.5 rounded-full border border-ink-950 bg-cinnabar-500" /><span className="absolute inset-0 -m-0.5 animate-pulse rounded-full bg-cinnabar-500/30" /></div><span className="text-paper-300">{"\u77db\u76fe\u6807\u8bb0"}</span></div></div>
      </div></div>
    </GoldCard>
  );
}
