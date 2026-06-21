/**
 * T-7 · 逻辑防漂移监控面板
 * 一致性健康度 + 漂移检测 + OOC评分 + 时间线矛盾 + RAG检索
 */
import { useState } from "react";
import { GoldCard, SealBadge, InkButton } from "@ui";
import { cn } from "@design";

interface DriftItem {
  id: string;
  chapter: string;
  type: "设定冲突" | "角色OOC" | "时间线矛盾" | "逻辑漏洞";
  severity: "高" | "中" | "低";
  description: string;
  status: "未处理" | "已修复" | "忽略";
}

interface OOCScore {
  character: string;
  score: number; // 0-100, higher = more consistent
  issues: number;
  lastChapter: string;
}

interface TimelineConflict {
  id: string;
  event: string;
  chapterA: string;
  chapterB: string;
  conflict: string;
}

interface RAGEntry {
  id: string;
  query: string;
  snippet: string;
  similarity: number;
  source: string;
}

const DRIFT_ITEMS: DriftItem[] = [
  { id: "d1", chapter: "第6章", type: "角色OOC", severity: "高", description: "苏婉清在丹道场景中对林远态度过于冷淡，与第3章建立的温柔人设不符", status: "未处理" },
  { id: "d2", chapter: "第12章", type: "时间线矛盾", severity: "中", description: "林远在悟道崖修炼时间为三年，但第10章提到仅过两年", status: "未处理" },
  { id: "d3", chapter: "第15章", type: "设定冲突", severity: "高", description: "断剑在第8章已被修复为灵剑，但第15章再次描写为断裂状态", status: "未处理" },
  { id: "d4", chapter: "第18章", type: "逻辑漏洞", severity: "低", description: "萧玄修为突然提升两个境界，缺乏合理突破描述", status: "已修复" },
  { id: "d5", chapter: "第20章", type: "设定冲突", severity: "中", description: "云隐仙宗宗门大比规则前后不一致（第11章vs第20章）", status: "未处理" },
];

const OOC_SCORES: OOCScore[] = [
  { character: "林远", score: 92, issues: 1, lastChapter: "第21章" },
  { character: "白曦真人", score: 87, issues: 2, lastChapter: "第19章" },
  { character: "苏婉清", score: 68, issues: 4, lastChapter: "第20章" },
  { character: "萧玄", score: 75, issues: 3, lastChapter: "第18章" },
  { character: "魔尊·无相", score: 81, issues: 2, lastChapter: "第20章" },
];

const TIMELINE_CONFLICTS: TimelineConflict[] = [
  { id: "tc1", event: "修炼时间线", chapterA: "第10章 (2年)", chapterB: "第12章 (3年)", conflict: "悟道崖修炼时长描述不一致" },
  { id: "tc2", event: "断剑状态", chapterA: "第8章 (已修复)", chapterB: "第15章 (断裂)", conflict: "同一物品在不同章节状态矛盾" },
];

const RAG_ENTRIES: RAGEntry[] = [
  { id: "r1", query: "苏婉清 性格特征", snippet: "苏婉清温柔聪慧，精通丹道，对林远暗生情愫。说话轻声细语，常带微笑…", similarity: 0.94, source: "角色档案·苏婉清" },
  { id: "r2", query: "断剑 设定", snippet: "林远所持断剑为上古灵剑「云隐」，第8章被白曦真人以金丹之力修复…", similarity: 0.89, source: "设定集·法宝篇" },
  { id: "r3", query: "修炼时间 悟道崖", snippet: "林远于入门第三年开始在悟道崖闭关修炼剑意…", similarity: 0.82, source: "第10章正文" },
];

const SEVERITY_STYLE = {
  "高": { tone: "cinnabar" as const, color: "#E5484D", bg: "rgba(229,72,77,0.12)" },
  "中": { tone: "gold" as const, color: "#D4AF37", bg: "rgba(212,175,55,0.12)" },
  "低": { tone: "blade" as const, color: "#5FE0C7", bg: "rgba(95,224,199,0.12)" },
};

export default function Consistency() {
  const [activeTab, setActiveTab] = useState<"drift" | "ooc" | "timeline" | "rag">("drift");
  const [driftItems, setDriftItems] = useState(DRIFT_ITEMS);

  const healthScore = Math.round(
    driftItems.filter(d => d.status !== "未处理").length / driftItems.length * 100
  );

  const handleResolve = (id: string, status: DriftItem["status"]) => {
    setDriftItems(prev => prev.map(d => d.id === id ? { ...d, status } : d));
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header + Health Score */}
      <div className="flex items-center justify-between border-b border-gold-500/15 bg-ink-900/80 px-6 py-3">
        <div className="flex items-center gap-3">
          <h2 className="title-xiaowei text-xl text-gold-100">逻辑 · 防漂移监控</h2>
        </div>
        {/* Health Score Gauge */}
        <div className="flex items-center gap-4">
          <div className="relative flex h-14 w-14 items-center justify-center">
            <svg className="absolute inset-0" viewBox="0 0 56 56">
              <circle cx="28" cy="28" r="24" fill="none" stroke="#22262D" strokeWidth="4" />
              <circle
                cx="28" cy="28" r="24" fill="none"
                stroke={healthScore > 80 ? "#5FE0C7" : healthScore > 50 ? "#D4AF37" : "#E5484D"}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${(healthScore / 100) * 150.8} 150.8`}
                transform="rotate(-90 28 28)"
                className="transition-all duration-1000"
              />
            </svg>
            <span className={cn("text-base font-bold data-mono", healthScore > 80 ? "text-blade-300" : healthScore > 50 ? "text-gold-100" : "text-cinnabar-400")}>{healthScore}</span>
          </div>
          <div className="text-[11px] text-paper-300">
            <div>一致性健康度</div>
            <div className="text-[10px]">{driftItems.filter(d => d.status === "未处理").length} 个待处理</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-gold-500/10 bg-ink-900/40 px-4 py-1.5">
        {[
          { key: "drift", label: "漂移检测", count: driftItems.filter(d => d.status === "未处理").length },
          { key: "ooc", label: "OOC评分", count: OOC_SCORES.filter(o => o.score < 80).length },
          { key: "timeline", label: "时间线矛盾", count: TIMELINE_CONFLICTS.length },
          { key: "rag", label: "RAG检索", count: RAG_ENTRIES.length },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={cn(
              "flex items-center gap-1.5 rounded-stone px-3 py-1.5 text-[13px] transition-all",
              activeTab === tab.key ? "bg-gold-500/15 text-gold-100" : "text-paper-300 hover:text-paper-100"
            )}
          >
            {tab.label}
            {tab.count > 0 && (
              <span className={cn(
                "rounded-full px-1.5 text-[10px] data-mono",
                activeTab === tab.key ? "bg-gold-500/30 text-gold-50" : "bg-ink-700 text-paper-300"
              )}>{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "drift" && (
          <div className="space-y-2">
            {driftItems.map(item => {
              const style = SEVERITY_STYLE[item.severity];
              return (
                <GoldCard key={item.id} tone="ghost" className="transition-all" >
                  <div className="flex items-start gap-3">
                    <div className="flex flex-col items-center gap-1">
                      <SealBadge tone={style.tone} size="sm">{item.severity}</SealBadge>
                      <span className="text-[10px] text-paper-300">{item.chapter}</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] text-paper-50">{item.type}</span>
                        <span className={cn(
                          "rounded-stone px-1.5 py-0.5 text-[10px]",
                          item.status === "未处理" ? "bg-cinnabar-500/15 text-cinnabar-400" :
                          item.status === "已修复" ? "bg-blade-500/15 text-blade-300" :
                          "bg-ink-600 text-paper-300"
                        )}>{item.status}</span>
                      </div>
                      <p className="mt-1 text-[12px] leading-relaxed text-paper-200">{item.description}</p>
                      {item.status === "未处理" && (
                        <div className="mt-2 flex gap-2">
                          <InkButton variant="blade" size="sm" onClick={() => handleResolve(item.id, "已修复")}>标记已修复</InkButton>
                          <InkButton variant="ghost" size="sm" onClick={() => handleResolve(item.id, "忽略")}>忽略</InkButton>
                        </div>
                      )}
                    </div>
                  </div>
                </GoldCard>
              );
            })}
          </div>
        )}

        {activeTab === "ooc" && (
          <div className="grid gap-3 md:grid-cols-2">
            {OOC_SCORES.map(ooc => {
              const color = ooc.score >= 80 ? "#5FE0C7" : ooc.score >= 70 ? "#D4AF37" : "#E5484D";
              return (
                <GoldCard key={ooc.character} tone="default" cornerSeal>
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] text-paper-50">{ooc.character}</span>
                    <span className="text-[11px] text-paper-300">最近: {ooc.lastChapter}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="relative flex h-10 w-10 items-center justify-center">
                      <svg className="absolute inset-0" viewBox="0 0 40 40">
                        <circle cx="20" cy="20" r="16" fill="none" stroke="#22262D" strokeWidth="3" />
                        <circle cx="20" cy="20" r="16" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(ooc.score / 100) * 100.5} 100.5`} transform="rotate(-90 20 20)" />
                      </svg>
                      <span className="text-[12px] font-bold data-mono" style={{ color }}>{ooc.score}</span>
                    </div>
                    <div className="flex-1">
                      <div className="h-2 overflow-hidden rounded-full bg-ink-700">
                        <div className="h-full rounded-full transition-all" style={{ width: `${ooc.score}%`, background: color }} />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-paper-300">
                        <span>一致性评分</span>
                        <span>{ooc.issues} 个OOC事件</span>
                      </div>
                    </div>
                  </div>
                </GoldCard>
              );
            })}
          </div>
        )}

        {activeTab === "timeline" && (
          <div className="space-y-3">
            {TIMELINE_CONFLICTS.map(tc => (
              <GoldCard key={tc.id} tone="ghost" cornerSeal>
                <div className="mb-2 flex items-center gap-2">
                  <SealBadge tone="cinnabar" size="sm">矛盾</SealBadge>
                  <span className="text-[13px] text-paper-50">{tc.event}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 rounded-stone bg-cinnabar-500/10 p-2">
                    <div className="text-[10px] text-cinnabar-400">章节 A</div>
                    <div className="text-[12px] text-paper-100">{tc.chapterA}</div>
                  </div>
                  <span className="text-cinnabar-400">⇄</span>
                  <div className="flex-1 rounded-stone bg-cinnabar-500/10 p-2">
                    <div className="text-[10px] text-cinnabar-400">章节 B</div>
                    <div className="text-[12px] text-paper-100">{tc.chapterB}</div>
                  </div>
                </div>
                <p className="mt-2 text-[12px] text-paper-200">{tc.conflict}</p>
              </GoldCard>
            ))}
          </div>
        )}

        {activeTab === "rag" && (
          <div className="space-y-2">
            {RAG_ENTRIES.map(entry => (
              <GoldCard key={entry.id} tone="ghost">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1">
                    <div className="relative flex h-10 w-10 items-center justify-center">
                      <svg className="absolute inset-0" viewBox="0 0 40 40">
                        <circle cx="20" cy="20" r="16" fill="none" stroke="#22262D" strokeWidth="3" />
                        <circle cx="20" cy="20" r="16" fill="none" stroke="#D4AF37" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${entry.similarity * 100.5} 100.5`} transform="rotate(-90 20 20)" />
                      </svg>
                      <span className="text-[10px] font-bold data-mono text-gold-100">{Math.round(entry.similarity * 100)}</span>
                    </div>
                    <span className="text-[9px] text-paper-300">相似度</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-gold-500/70 data-mono">query: {entry.query}</span>
                      <SealBadge tone="gold" size="sm">{entry.source}</SealBadge>
                    </div>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-paper-100">{entry.snippet}</p>
                  </div>
                </div>
              </GoldCard>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
