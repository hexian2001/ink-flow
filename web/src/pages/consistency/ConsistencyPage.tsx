import { useMemo } from "react";
import { InkButton, SealBadge } from "@ui";
import { HealthGauge } from "@/components/consistency/HealthGauge";
import { DriftList } from "@/components/consistency/DriftList";
import { CharacterScoreCard } from "@/components/consistency/CharacterScoreCard";
import { TimelineView } from "@/components/consistency/TimelineView";
import { MemoryRetrieval } from "@/components/consistency/MemoryRetrieval";
import { useConsistencyCheck } from "@/features/consistency/useConsistency";
import { getHealthLevel } from "@/features/consistency/types";

function StatCard({ label, value, icon, color, pulse }: { label: string; value: number; icon: string; color: string; pulse?: boolean }) {
  return (
    <div className="relative rounded-page border bg-ink-800/60 p-4 transition-all hover:border-gold-500/30" style={{ borderColor: `${color}33` }}>
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-1 text-[11px] text-paper-300">{label}</div>
          <div className="data-mono text-3xl font-bold" style={{ color, textShadow: `0 0 12px ${color}44` }}>{value}</div>
        </div>
        <span className="text-2xl" style={{ color: `${color}88` }}>{icon}</span>
      </div>
      {pulse && value > 0 && <span className="absolute right-3 top-3 h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: color }} />}
    </div>
  );
}

export default function ConsistencyPage() {
  const { data, loading, isMock, refresh } = useConsistencyCheck({ novelId: "nov_demo_jiuzhou", polling: true, pollingInterval: 15000 });
  const stats = useMemo(() => {
    if (!data) return null;
    return {
      critical: data.conflicts.filter((c) => c.severity === "critical").length,
      warning: data.conflicts.filter((c) => c.severity === "warning").length,
      oocChars: data.characterScores.filter((s) => s.score < 60).length,
      timelineConflicts: data.timelineEvents.filter((e) => !e.consistent).length,
    };
  }, [data]);
  const healthLevel = data ? getHealthLevel(data.healthScore) : null;

  return (
    <div className="min-h-full p-6">
      {/* Toolbar */}
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="title-xiaowei text-xl text-paper-50">逻辑防漂移监控面板</h1>
          {isMock && <SealBadge tone="blade" shape="banner" size="sm">Mock</SealBadge>}
        </div>
        <div className="flex items-center gap-3">
          <span className="data-mono text-[11px] text-paper-300">
            {data ? `检查于 ${new Date(data.checkedAt).toLocaleTimeString("zh-CN")}` : "加载中…"}
          </span>
          <InkButton variant="ghost" size="sm" onClick={refresh}>↻ 刷新</InkButton>
          <InkButton variant="primary" size="sm" stamped>导出报告</InkButton>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex min-h-[400px] items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-gold-500/30 border-t-gold-500" />
            <span className="text-sm text-paper-300">正在检索一致性数据…</span>
          </div>
        </div>
      ) : !data ? (
        <div className="flex min-h-[400px] items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <span className="text-3xl text-paper-300/40">⚠</span>
            <span className="text-sm text-paper-300">暂无一致性数据，请确认后端服务已启动</span>
            <InkButton variant="ghost" size="sm" onClick={refresh}>重试</InkButton>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Health Gauge + Stat Cards */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <div className="relative h-full rounded-page border border-gold-500/30 bg-ink-800/80 p-5 shadow-[0_1px_0_rgba(245,242,232,0.04),0_24px_60px_-32px_rgba(0,0,0,0.9)]">
                <div className="mb-3 flex items-center gap-2">
                  <span className="chapter-no">壹</span>
                  <h2 className="title-xiaowei text-lg">全局健康度</h2>
                </div>
                <div className="flex flex-col items-center pt-2">
                  <HealthGauge score={data.healthScore} size={220} />
                  {healthLevel === "critical" && (
                    <div className="mt-3 flex animate-pulse items-center gap-2 rounded-[2px] border border-cinnabar-500/40 bg-cinnabar-500/10 px-3 py-1.5 text-xs text-cinnabar-500">
                      <span className="h-1.5 w-1.5 rounded-full bg-cinnabar-500" />
                      检出严重一致性问题，建议立即处理
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 lg:col-span-2">
              <StatCard label="严重冲突" value={stats?.critical ?? 0} icon="◆" color="#E5484D" pulse={stats ? stats.critical > 0 : false} />
              <StatCard label="警告冲突" value={stats?.warning ?? 0} icon="◇" color="#C9A86A" />
              <StatCard label="OOC 角色" value={stats?.oocChars ?? 0} icon="◐" color="#E5484D" pulse={stats ? stats.oocChars > 0 : false} />
              <StatCard label="时间线矛盾" value={stats?.timelineConflicts ?? 0} icon="△" color="#C9A86A" />
            </div>
          </div>

          {/* Drift List + Character Score Card */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DriftList conflicts={data.conflicts} />
            <CharacterScoreCard scores={data.characterScores} />
          </div>

          {/* Timeline View */}
          <TimelineView events={data.timelineEvents} />

          {/* Memory Retrieval */}
          <MemoryRetrieval fragments={data.memoryFragments} />

          {/* Footer summary */}
          <div className="flex items-center justify-between border-t border-gold-500/8 pt-3 text-[11px] text-paper-300">
            <span>凌霄工坊 · 逻辑防漂移监控</span>
            <span className="data-mono">
              {data ? `冲突 ${data.conflicts.length} · 角色 ${data.characterScores.length} · 记忆 ${data.memoryFragments.length}` : "—"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
