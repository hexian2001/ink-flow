/**
 * T-5 · Agent 实时监控大屏
 * 5个Agent节点动态卡片 + Token消耗 + 任务流转时间线 + 实时日志流
 */
import { useState, useEffect, useRef } from "react";
import { GoldCard, SealBadge } from "@ui";
import { api, connectWS, type AgentStat } from "@/lib/api";
import { cn } from "@design";

interface LogEntry {
  time: string;
  agent: string;
  event: string;
  detail: string;
}

interface TimelineItem {
  id: string;
  from: string;
  to: string;
  action: string;
  time: string;
}

const AGENT_META: Record<string, { label: string; tone: "gold" | "cinnabar" | "blade"; color: string; icon: string }> = {
  outline: { label: "大纲师", tone: "gold", color: "#D4AF37", icon: "卷" },
  character: { label: "角色师", tone: "cinnabar", color: "#E5484D", icon: "人" },
  chapter: { label: "执笔师", tone: "blade", color: "#5FE0C7", icon: "笔" },
  memory: { label: "记忆师", tone: "gold", color: "#A8884A", icon: "忆" },
  orchestrator: { label: "编排官", tone: "cinnabar", color: "#B8303A", icon: "御" },
};

const SEED_AGENTS: AgentStat[] = [
  { name: "outline", role: "大纲构建", status: "idle", progress: 100, tokensUsed: 12480 },
  { name: "character", role: "角色管理", status: "idle", progress: 100, tokensUsed: 8920 },
  { name: "chapter", role: "章节生成", status: "busy", progress: 42, tokensUsed: 45200, currentTask: "第6章·丹炉秘辛" },
  { name: "memory", role: "RAG检索", status: "idle", progress: 100, tokensUsed: 5340 },
  { name: "orchestrator", role: "任务调度", status: "busy", progress: 67, tokensUsed: 23100, currentTask: "编排第6章生成" },
];

const SEED_LOGS: LogEntry[] = [];

const SEED_TIMELINE: TimelineItem[] = [];

export default function Monitor() {
  const [agents, setAgents] = useState<AgentStat[]>(SEED_AGENTS);
  const [logs, setLogs] = useState<LogEntry[]>(SEED_LOGS);
  const [timeline, setTimeline] = useState<TimelineItem[]>(SEED_TIMELINE);
  const [connected, setConnected] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);

  // Poll stats + connect WS
  useEffect(() => {
    let ws: WebSocket | null = null;
    let pollTimer: ReturnType<typeof setInterval>;

    const poll = async () => {
      try {
        const stats = await api.getStats();
        if (stats.agents && stats.agents.length > 0) setAgents(stats.agents);
      } catch { /* keep seed data on API error */ }
      // 获取真实任务列表作为时间线
      try {
        const tasksRaw = await api.getTasks();
        const tasks = Array.isArray(tasksRaw) ? tasksRaw : (tasksRaw.items ?? []);
        if (tasks.length > 0) {
          const timelineItems: TimelineItem[] = tasks.slice(0, 8).map((t) => ({
            id: t.id,
            from: t.agentName || "orchestrator",
            to: t.agentName || "chapter",
            action: t.type || t.status || "task",
            time: t.createdAt ? new Date(t.createdAt).toLocaleTimeString("zh-CN", { hour12: false }) : "—",
          }));
          setTimeline(timelineItems);
        }
      } catch { /* keep seed timeline */ }
    };
    poll();
    pollTimer = setInterval(poll, 5000);

    try {
      ws = connectWS((data) => {
        setConnected(true);
        if (data.type === "agent:progress" || data.type === "agent:complete" || data.type === "log") {
          const entry: LogEntry = {
            time: new Date().toLocaleTimeString("zh-CN", { hour12: false }),
            agent: data.agent || data.agentName || "system",
            event: data.type || data.event || "info",
            detail: data.detail || data.message || JSON.stringify(data).slice(0, 80),
          };
          setLogs(prev => [entry, ...prev].slice(0, 50));
        }
      });
      ws.onopen = () => setConnected(true);
      ws.onclose = () => setConnected(false);
      ws.onerror = () => setConnected(false);
    } catch { /* offline mode */ }

    return () => {
      clearInterval(pollTimer);
      // 仅在已 OPEN 的连接上调用 close()，避免 StrictMode 双调用时关闭 CONNECTING 状态导致 1006
      if (ws && ws.readyState === WebSocket.OPEN) {
        try { ws.close(1000, 'unmount'); } catch { /* ignore */ }
      }
    };
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const totalTokens = agents.reduce((s, a) => s + (a.tokensUsed ?? 0), 0);
  const activeCount = agents.filter(a => a.status === "busy").length;
  const errorCount = agents.filter(a => a.status === "error").length;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header strip */}
      <div className="flex items-center justify-between border-b border-gold-500/15 bg-ink-900/80 px-6 py-3">
        <div className="flex items-center gap-3">
          <h2 className="title-xiaowei text-xl text-gold-100">Agent · 监控大屏</h2>
          <SealBadge tone={connected ? "blade" : "cinnabar"} size="sm">
            {connected ? "WS 已连接" : "离线模式"}
          </SealBadge>
        </div>
        <div className="flex items-center gap-6 text-[12px] data-mono text-paper-300">
          <span className="flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", activeCount > 0 ? "bg-blade-500 animate-pulse" : "bg-gold-500/40")} />
            {activeCount} 活跃 / {agents.length} 总计
          </span>
          <span>Token: <span className="text-gold-100">{(totalTokens || 0).toLocaleString()}</span></span>
          {errorCount > 0 && <span className="text-cinnabar-400">{errorCount} 异常</span>}
          <span>更新: 5s</span>
        </div>
      </div>

      <div className="flex flex-1 gap-4 overflow-hidden p-4">
        {/* Left: Agent Cards + Token Heatmap */}
        <div className="flex w-1/2 flex-col gap-4 overflow-y-auto">
          {/* Agent Node Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {agents.map(agent => {
              const meta = AGENT_META[agent.name] || AGENT_META.orchestrator;
              return (
                <GoldCard key={agent.name} tone="default" cornerSeal>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-stone text-sm font-bold"
                        style={{ background: `${meta.color}22`, border: `1px solid ${meta.color}44`, color: meta.color }}
                      >
                        {meta.icon}
                      </div>
                      <div>
                        <div className="text-[14px] text-paper-50">{meta.label}</div>
                        <div className="text-[10px] text-paper-300">{agent.role}</div>
                      </div>
                    </div>
                    <span className={cn(
                      "rounded-stone px-1.5 py-0.5 text-[10px] data-mono",
                      agent.status === "idle" ? "bg-gold-500/15 text-gold-200" :
                      agent.status === "busy" ? "bg-blade-500/15 text-blade-300 animate-pulse" :
                      "bg-cinnabar-500/15 text-cinnabar-400"
                    )}>
                      {agent.status === "idle" ? "待命" : agent.status === "busy" ? "执行中" : "异常"}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[10px] text-paper-300 data-mono">
                      <span>{agent.currentTask || "空闲"}</span>
                      <span>{agent.progress ?? 0}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-700">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${agent.progress ?? 0}%`, background: meta.color }}
                      />
                    </div>
                  </div>

                  {/* Token usage */}
                  <div className="mt-2 flex items-center justify-between text-[10px] data-mono text-paper-300">
                    <span>Token: {(agent.tokensUsed ?? 0).toLocaleString()}</span>
                    <span className="text-gold-500/60">{meta.label}</span>
                  </div>
                </GoldCard>
              );
            })}
          </div>

          {/* Token Heatmap */}
          <GoldCard tone="ghost" header={<span className="title-xiaowei text-sm text-gold-100">Token 消耗热力</span>}>
            <div className="space-y-2">
              {agents.map(a => {
                const meta = AGENT_META[a.name] || AGENT_META.orchestrator;
                const tk = a.tokensUsed ?? 0;
                const pct = totalTokens > 0 ? (tk / totalTokens) * 100 : 0;
                return (
                  <div key={a.name} className="flex items-center gap-2">
                    <span className="w-16 text-[11px] text-paper-200">{meta.label}</span>
                    <div className="flex-1 h-5 overflow-hidden rounded-stone bg-ink-700/60">
                      <div
                        className="flex h-full items-center justify-end rounded-stone px-1.5 text-[10px] data-mono text-ink-950 transition-all"
                        style={{ width: `${Math.max(pct, 5)}%`, background: `${meta.color}` }}
                      >
                        {tk > 0 ? tk.toLocaleString() : ""}
                      </div>
                    </div>
                    <span className="w-10 text-right text-[10px] text-paper-300 data-mono">{pct.toFixed(0)}%</span>
                  </div>
                );
              })}
            </div>
          </GoldCard>
        </div>

        {/* Right: Timeline + Log Stream */}
        <div className="flex w-1/2 flex-col gap-4 overflow-hidden">
          {/* Task Flow Timeline */}
          <GoldCard
            tone="default"
            cornerSeal
            header={<span className="title-xiaowei text-sm text-gold-100">任务流转 · 时间线</span>}
          >
            <div className="relative">
              {timeline.length === 0 && <div className="py-6 text-center text-xs text-paper-300">暂无任务数据</div>}
              {timeline.map((item, i) => {
                const fromMeta = AGENT_META[item.from] || AGENT_META.orchestrator;
                const toMeta = AGENT_META[item.to] || AGENT_META.chapter;
                return (
                  <div key={item.id} className="relative flex items-center gap-3 pb-3">
                    {/* Vertical line */}
                    {i < timeline.length - 1 && (
                      <div className="absolute left-4 top-8 h-full w-px bg-gold-500/15" />
                    )}
                    <div
                      className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] data-mono"
                      style={{ background: `${fromMeta.color}22`, border: `1.5px solid ${fromMeta.color}` }}
                    >
                      {fromMeta.icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5 text-[12px]">
                        <span style={{ color: fromMeta.color }}>{fromMeta.label}</span>
                        <span className="text-paper-300">→</span>
                        <span style={{ color: toMeta.color }}>{toMeta.label}</span>
                      </div>
                      <div className="text-[11px] text-paper-200">{item.action}</div>
                    </div>
                    <span className="text-[10px] text-paper-300 data-mono">{item.time}</span>
                  </div>
                );
              })}
            </div>
          </GoldCard>

          {/* Real-time Log Stream */}
          <GoldCard
            tone="ghost"
            className="flex flex-1 flex-col overflow-hidden"
            header={
              <div className="flex w-full items-center justify-between">
                <span className="title-xiaowei text-sm text-gold-100">实时日志流</span>
                <span className="text-[10px] text-paper-300 data-mono">{logs.length} 条</span>
              </div>
            }
          >
            <div className="flex-1 overflow-y-auto font-mono text-[11px] leading-relaxed">
              {logs.length === 0 && <div className="py-6 text-center text-xs text-paper-300">暂无日志</div>}
              {logs.map((log, i) => {
                const meta = AGENT_META[log.agent] || AGENT_META.orchestrator;
                return (
                  <div key={i} className="flex items-start gap-2 border-b border-ink-700/40 py-1.5 px-1">
                    <span className="text-paper-300">{log.time}</span>
                    <span style={{ color: meta.color }} className="shrink-0">[{meta.label}]</span>
                    <span className="text-gold-500/70 shrink-0">{log.event}</span>
                    <span className="text-paper-100">{log.detail}</span>
                  </div>
                );
              })}
              <div ref={logEndRef} />
            </div>
          </GoldCard>
        </div>
      </div>
    </div>
  );
}
