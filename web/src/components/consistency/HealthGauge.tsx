import { useEffect, useState, useRef } from "react";
import { cn } from "@design/cn";
import { getHealthLevel, type HealthLevel } from "@/features/consistency/types";
interface HealthGaugeProps { score: number; size?: number; }
const levelColors: Record<HealthLevel, { stroke: string; glow: string; label: string; bg: string }> = {
  healthy: { stroke: "#5FE0C7", glow: "rgba(95,224,199,0.4)", label: "\u5065\u5eb7", bg: "rgba(95,224,199,0.08)" },
  warning: { stroke: "#C9A86A", glow: "rgba(201,168,106,0.4)", label: "\u6ce8\u610f", bg: "rgba(201,168,106,0.08)" },
  critical: { stroke: "#E5484D", glow: "rgba(229,72,77,0.4)", label: "\u5371\u9669", bg: "rgba(229,72,77,0.08)" },
};
export function HealthGauge({ score, size = 200 }: HealthGaugeProps) {
  const [displayScore, setDisplayScore] = useState(0);
  const rafRef = useRef<number>(0);
  const level = getHealthLevel(score);
  const colors = levelColors[level];
  const radius = size / 2 - 20;
  const cx = size / 2;
  const cy = size / 2 + radius / 2;
  const circumference = Math.PI * radius;
  useEffect(() => {
    const start = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - start) / 1200, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(score * eased));
      if (progress < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [score]);
  const dashOffset = circumference - (displayScore / 100) * circumference;
  const bgArc = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;
  const ticks = [0, 25, 50, 75, 100];
  return (
    <div className="flex flex-col items-center" style={{ width: size }}>
      <div className="relative" style={{ width: size, height: size * 0.7 }}>
        <svg width={size} height={size * 0.7} viewBox={`0 0 ${size} ${size * 0.7}`}>
          <path d={bgArc} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={12} strokeLinecap="round" />
          <path d={bgArc} fill="none" stroke={colors.stroke} strokeWidth={12} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={dashOffset} style={{ transition: "stroke-dashoffset 0.3s ease, stroke 0.5s ease", filter: `drop-shadow(0 0 8px ${colors.glow})` }} />
          {ticks.map((tick) => { const angle = Math.PI - (tick / 100) * Math.PI; return (<g key={tick}><line x1={cx + Math.cos(angle) * (radius + 2)} y1={cy - Math.sin(angle) * (radius + 2)} x2={cx + Math.cos(angle) * (radius - 8)} y2={cy - Math.sin(angle) * (radius - 8)} stroke="rgba(255,255,255,0.15)" strokeWidth={1} /><text x={cx + Math.cos(angle) * (radius + 14)} y={cy - Math.sin(angle) * (radius + 14) + 4} fill="rgba(255,255,255,0.3)" fontSize={9} textAnchor="middle" className="data-mono">{tick}</text></g>); })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-2">
          <span className="data-mono text-4xl font-bold transition-colors duration-500" style={{ color: colors.stroke, textShadow: `0 0 20px ${colors.glow}` }}>{Math.round(displayScore)}</span>
          <span className="text-[11px] text-paper-300 tracking-wider">{"\u5065\u5eb7\u5ea6"}</span>
        </div>
      </div>
      <div className={cn("mt-1 flex items-center gap-2 rounded-[2px] px-3 py-1 text-xs")} style={{ background: colors.bg, color: colors.stroke }}>
        <span className="h-2 w-2 rounded-full" style={{ background: colors.stroke, boxShadow: `0 0 6px ${colors.glow}` }} />
        <span className="font-xiaowei tracking-kai">{colors.label}</span>
      </div>
    </div>
  );
}
