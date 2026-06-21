import { useEffect, useState } from "react";
import { cn } from "@design/cn";

interface AgentInfo { name: string; role: string; icon: string; color: string; desc: string; }
const agents: AgentInfo[] = [
  { name: "大纲架构师", role: "Outline Agent", icon: "卷", color: "var(--gold-500)", desc: "梳理故事大纲，构建五卷五十八章的宏大叙事框架" },
  { name: "角色塑造师", role: "Character Agent", icon: "人", color: "var(--cinnabar-500)", desc: "创建角色卡，赋予性格、背景与成长弧线" },
  { name: "章节撰写师", role: "Chapter Agent", icon: "章", color: "var(--blade-500)", desc: "逐章生成正文，水墨笔触流淌出每一段情节" },
  { name: "记忆管理者", role: "Memory Agent", icon: "忆", color: "var(--gold-400)", desc: "RAG 记忆检索，保持前后文一致不漂移" },
  { name: "编排总指挥", role: "Orchestrator", icon: "帅", color: "var(--paper-100)", desc: "全局调度，协调各 Agent 协作完成创作" },
];

export function AgentShowcase() {
  const [activeIdx, setActiveIdx] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setActiveIdx((p) => (p + 1) % agents.length), 2500);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="relative w-full">
      <div className="mb-12 text-center">
        <h3 className="title-xiaowei text-2xl text-paper-50">五Agent协同创作体系</h3>
        <p className="mt-2 text-sm text-paper-300 tracking-kai">Multi-Agent Orchestration · 各司其职，浑然一体</p>
      </div>
      <div className="relative mx-auto max-w-5xl">
        <svg className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-full w-full -translate-x-1/2 -translate-y-1/2" viewBox="0 0 900 300" preserveAspectRatio="none">
          {agents.map((_, i) => <line key={i} x1="450" y1="150" x2={90 + i * 180} y2="150" stroke="url(#lineGrad)" strokeWidth="1" strokeDasharray="4 4" opacity={activeIdx === i ? 0.6 : 0.2} style={{ transition: "opacity 0.6s ease" }} />)}
          <defs><linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="var(--gold-500)" stopOpacity="0.4" /><stop offset="100%" stopColor="var(--gold-500)" stopOpacity="0.1" /></linearGradient></defs>
        </svg>
        <div className="relative z-10 grid grid-cols-2 gap-4 md:grid-cols-5 md:gap-3">
          {agents.map((agent, i) => (
            <div key={i} className={cn("group relative flex flex-col items-center rounded-page border p-4 transition-all duration-500 bg-ink-800/60 backdrop-blur-sm", activeIdx === i ? "border-gold-500/50 shadow-gold-glow scale-105" : "border-gold-500/15")} onMouseEnter={() => setActiveIdx(i)}>
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border-2 text-xl font-xiaowei transition-all duration-300" style={{ borderColor: agent.color, color: agent.color, boxShadow: activeIdx === i ? `0 0 20px ${agent.color}40` : "none", background: activeIdx === i ? `${agent.color}15` : "transparent" }}>{agent.icon}</div>
              <div className="text-center"><div className="font-xiaowei text-sm text-paper-50">{agent.name}</div><div className="mt-0.5 text-[10px] data-mono text-paper-300">{agent.role}</div></div>
              <div className="mt-2 max-h-0 overflow-hidden text-center text-[11px] leading-relaxed text-paper-300 transition-all duration-300 group-hover:max-h-20">{agent.desc}</div>
              {activeIdx === i && (<div className="absolute -top-1 -right-1 flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: agent.color }} /><span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: agent.color }} /></div>)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
