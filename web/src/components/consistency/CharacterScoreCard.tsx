import { useEffect, useState } from "react";
import { cn } from "@design/cn";
import { GoldCard, SealBadge } from "@ui";
import type { CharacterScore } from "@/features/consistency/types";
interface CharacterScoreCardProps { scores: CharacterScore[]; }
function getScoreColor(s: number): string { if (s >= 80) return "#5FE0C7"; if (s >= 60) return "#C9A86A"; return "#E5484D"; }
function getScoreBg(s: number): string { if (s >= 80) return "rgba(95,224,199,0.1)"; if (s >= 60) return "rgba(201,168,106,0.1)"; return "rgba(229,72,77,0.1)"; }
const trendIcons = { up: { icon: "\u2191", color: "text-blade-500" }, down: { icon: "\u2193", color: "text-cinnabar-500" }, stable: { icon: "\u2192", color: "text-paper-300" } };
function AnimatedBar({ value, delay }: { value: number; delay: number }) {
  const [width, setWidth] = useState(0); const color = getScoreColor(value);
  useEffect(() => { const t = setTimeout(() => setWidth(value), delay + 100); return () => clearTimeout(t); }, [value, delay]);
  return (<div className="relative h-2 w-full overflow-hidden rounded-full bg-ink-700/60"><div className="h-full rounded-full transition-all duration-1000 ease-out" style={{ width: `${width}%`, background: color, boxShadow: `0 0 8px ${color}66` }} /></div>);
}
export function CharacterScoreCard({ scores }: CharacterScoreCardProps) {
  const sorted = [...scores].sort((a, b) => a.score - b.score);
  return (
    <GoldCard header={<div className="flex items-center gap-3"><SealBadge tone="gold" size="sm" shape="square">{"\u8bc4"}</SealBadge><span className="title-xiaowei text-lg">{"\u89d2\u8272\u4e00\u81f4\u6027\u8bc4\u5206"}</span><span className="data-mono text-xs text-paper-300">OOC {"\u98ce\u9669\u68c0\u6d4b"}</span></div>} className="h-full">
      <div className="space-y-3">{sorted.map((char, idx) => { const color = getScoreColor(char.score); const bg = getScoreBg(char.score); const trend = trendIcons[char.trend] ?? trendIcons.stable; const isLow = char.score < 60; return (
        <div key={char.characterId} className={cn("animate-brush-in rounded-page border p-3 transition-all", isLow ? "border-cinnabar-500/20" : "border-gold-500/15")} style={{ background: bg, animationDelay: `${idx * 80}ms` }}>
          <div className="mb-2 flex items-center gap-3"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] font-xiaowei text-sm" style={{ background: `${color}22`, color, border: `1px solid ${color}44` }}>{char.avatar || char.name[0]}</div><span className="text-sm font-medium text-paper-50">{char.name}</span><span className={cn("ml-auto text-xs", trend.color)}>{trend.icon}</span><span className="data-mono text-xl font-bold" style={{ color, textShadow: `0 0 10px ${color}44` }}>{char.score}</span></div>
          <AnimatedBar value={char.score} delay={idx * 80} />
          {char.issues?.length > 0 ? <div className="mt-2 space-y-1">{char.issues.map((issue, i) => (<div key={i} className="flex items-start gap-1.5 text-[11px] text-paper-300"><span className="mt-px text-cinnabar-500/70">{"\u00b7"}</span><span>{issue}</span></div>))}</div> : <div className="mt-2 flex items-center gap-1 text-[11px] text-blade-500/70"><span>{"\u2713"}</span><span>{"\u65e0\u5f02\u5e38"}</span></div>}
        </div>); })}</div>
    </GoldCard>
  );
}
