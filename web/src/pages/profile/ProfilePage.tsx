import { useEffect, useState } from "react";
import { cn } from "@design/cn";
import { InkButton, GoldCard, SealBadge } from "@ui";
import { useAuth } from "@/features/auth";
import { navigateTo } from "@/features/auth/useHashRoute";
import type { UserInfo } from "@/features/auth";
import { api, type Novel } from "@/lib/api";

// 月度趋势和 Token 详情从后端 API 动态获取，空数据时显示"暂无数据"
// 小说列表从后端 API 动态获取，统计从 api.getStats() 获取
const planLabels: Record<UserInfo["plan"], string> = { free: "免费版", pro: "专业版", enterprise: "企业版" };

export function ProfilePage() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<"stats" | "novels" | "tokens">("stats");
  const [novels, setNovels] = useState<Novel[]>([]);
  const [statsData, setStatsData] = useState<{ novelsCount: number; chaptersCount: number; totalWords: number } | null>(null);
  const [monthlyData, setMonthlyData] = useState<Array<{ month: string; words: number }>>([]);
  const [tokenDetails, setTokenDetails] = useState<Array<{ label: string; tokens: number; color: string }>>([]);

  useEffect(() => {
    if (!user) { const t = setTimeout(() => navigateTo("/login"), 100); return () => clearTimeout(t); }
  }, [user]);

  // 获取真实小说列表和统计数据
  useEffect(() => {
    if (!user) return;
    api.getNovels().then((data) => { setNovels(Array.isArray(data) ? data : (data.items ?? [])); }).catch(() => {});
    api.getStats().then((data) => {
      setStatsData({
        novelsCount: data.totalNovels ?? 0,
        chaptersCount: data.totalChapters ?? 0,
        totalWords: data.totalWords ?? 0,
      });
    }).catch(() => {});
    // 获取月度趋势数据（后端返回 {months:[{month,words,chapters}]}）
    api.getStatsTrend().then((data) => {
      const items = (data as any)?.months ?? (data as any)?.items ?? data;
      if (Array.isArray(items) && items.length > 0) {
        setMonthlyData(items.map((d: any) => ({ month: d.month ?? "—", words: d.words ?? 0 })));
      }
    }).catch(() => {});
    // 获取 Token 分组详情（后端返回 {breakdown:[{type,tokens}],total}）
    api.getStatsTokens().then((data) => {
      const items = (data as any)?.breakdown ?? (data as any)?.items ?? data;
      if (Array.isArray(items) && items.length > 0) {
        const colorMap: Record<string, string> = {
          outline: "var(--gold-500)", character: "var(--cinnabar-500)",
          chapter: "var(--blade-500)", memory: "var(--paper-100)", orchestrator: "var(--gold-300)",
        };
        setTokenDetails(items.map((d: any) => ({ label: d.label ?? d.type ?? "—", tokens: d.tokens ?? 0, color: d.color ?? colorMap[d.type] ?? "var(--gold-500)" })));
      }
    }).catch(() => {});
  }, [user]);

  if (!user) return <div className="flex min-h-screen items-center justify-center bg-ink-950"><p className="text-paper-300">正在跳转登录页...</p></div>;

  const tokenUsage = (user.tokensUsed / user.tokensQuota) * 100;
  const maxWords = monthlyData.length > 0 ? Math.max(...monthlyData.map((d) => d.words)) : 1;
  // 使用真实统计数据（fallback 到 user 对象的值）
  const realNovelsCount = statsData?.novelsCount ?? user.novelsCount;
  const realChaptersCount = statsData?.chaptersCount ?? user.chaptersCount;
  const realTotalWords = statsData?.totalWords ?? user.totalWords;

  return (
    <div className="min-h-screen bg-ink-950">
      <header className="sticky top-0 z-40 border-b border-gold-500/15 bg-ink-900/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3"><button onClick={() => navigateTo("/")} className="text-xl font-xiaowei text-gold-500">凌霄</button><span className="text-xs text-paper-300">个人中心</span></div>
          <div className="flex items-center gap-3">
            <InkButton variant="ghost" size="sm" onClick={() => navigateTo("/settings")}>设置</InkButton>
            <InkButton variant="ghost" size="sm" onClick={() => { logout(); navigateTo("/"); }}>退出</InkButton>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-8 flex flex-col items-center gap-6 rounded-window border border-gold-500/20 bg-ink-800/40 p-8 md:flex-row md:items-start">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-gold-500/40 bg-ink-700 text-3xl font-xiaowei text-gold-500">{user.avatar}</div>
          <div className="flex-1 text-center md:text-left">
            <div className="flex flex-col items-center gap-2 md:flex-row md:items-baseline">
              <h2 className="title-xiaowei text-2xl text-paper-50">{user.username}</h2>
              <SealBadge tone={user.plan === "enterprise" ? "cinnabar" : "gold"} shape="banner" size="sm">{planLabels[user.plan]}</SealBadge>
            </div>
            <p className="mt-1 text-sm text-paper-300">{user.email}</p>
            <p className="mt-1 text-xs text-paper-300">加入时间：{user.joinedAt}</p>
          </div>
          {user.plan !== "enterprise" && <InkButton variant="cinnabar" size="md" stamped onClick={() => navigateTo("/billing")}>升级会员</InkButton>}
        </div>
        <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[{l:"作品数",v:realNovelsCount,s:"部",c:"var(--gold-500)"},{l:"章节数",v:realChaptersCount,s:"章",c:"var(--blade-500)"},{l:"总字数",v:realTotalWords,s:"字",c:"var(--cinnabar-500)"},{l:"Token用量",v:Math.round(user.tokensUsed/1000),s:"K",c:"var(--paper-100)"}].map((st,i)=>(
            <GoldCard key={i} tone="default" className="p-4"><div className="text-xs text-paper-300 tracking-kai">{st.l}</div><div className="mt-1 data-mono text-2xl" style={{color:st.c}}>{st.v.toLocaleString("zh-CN")}<span className="ml-1 text-sm">{st.s}</span></div></GoldCard>
          ))}
        </div>
        <div className="mb-6 flex gap-2 border-b border-gold-500/15">
          {[{k:"stats" as const,l:"创作统计"},{k:"novels" as const,l:"最近作品"},{k:"tokens" as const,l:"Token用量"}].map(tab=>(
            <button key={tab.k} onClick={()=>setActiveTab(tab.k)} className={cn("relative px-4 py-3 text-sm transition-colors",activeTab===tab.k?"text-gold-500":"text-paper-300 hover:text-paper-100")}>{tab.l}{activeTab===tab.k&&<div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gold-500" />}</button>
          ))}
        </div>
        {activeTab==="stats" && (
          <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
            <h3 className="mb-6 font-xiaowei text-lg text-paper-50">近6个月创作趋势</h3>
            <div className="flex h-64 items-end justify-between gap-3">
              {monthlyData.length === 0 && <div className="w-full py-12 text-center text-sm text-paper-300">暂无数据</div>}
              {monthlyData.map((d,i)=>(
                <div key={i} className="group flex flex-1 flex-col items-center gap-2">
                  <div className="relative flex w-full flex-1 items-end">
                    <div className="w-full rounded-t-stone transition-all duration-500 hover:opacity-80" style={{height:`${(d.words/maxWords)*100}%`,background:"linear-gradient(to top, var(--gold-700), var(--gold-500), var(--gold-400))",minHeight:"4px"}}>
                      <div className="absolute -top-8 left-1/2 -translate-x-1/2 rounded-stone bg-ink-700 px-2 py-1 text-[10px] data-mono text-gold-500 opacity-0 transition-opacity group-hover:opacity-100">{d.words.toLocaleString("zh-CN")}</div>
                    </div>
                  </div>
                  <span className="text-xs text-paper-300">{d.month}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-gold-500/10 pt-4 text-xs text-paper-300"><span>总字数：{monthlyData.reduce((s,d)=>s+d.words,0).toLocaleString("zh-CN")} 字</span><span>总章节：{monthlyData.length*12} 章</span></div>
          </div>
        )}
        {activeTab==="novels" && (
          <div className="space-y-4">
            {novels.length === 0 && (
              <div className="rounded-page border border-gold-500/15 bg-ink-800/40 p-8 text-center text-sm text-paper-300">暂无作品，<button onClick={() => navigateTo("/workspace")} className="text-gold-500 hover:text-gold-400">开始创作 →</button></div>
            )}
            {novels.map((n,i)=>{
              const words = n.wordCount ?? 0;
              const progress = n.chapterCount ? Math.min(99, n.chapterCount * 10) : 0;
              const updatedAt = n.updatedAt ? new Date(n.updatedAt).toLocaleDateString("zh-CN") : "—";
              return (
              <div key={n.id || i} className="flex items-center gap-4 rounded-page border border-gold-500/15 bg-ink-800/40 p-4 transition-colors hover:border-gold-500/30">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-page bg-ink-700 text-lg font-xiaowei text-gold-500">{n.title[0]}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2"><h4 className="truncate font-xiaowei text-sm text-paper-50">{n.title}</h4>{n.genre && <SealBadge tone="blade" shape="banner" size="sm">{n.genre}</SealBadge>}</div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-paper-300"><span className="data-mono">{words.toLocaleString("zh-CN")} 字</span><span>·</span><span>更新于 {updatedAt}</span></div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink-600"><div className="h-full rounded-full transition-all duration-500" style={{width:`${progress}%`,background:"linear-gradient(to right, var(--gold-600), var(--gold-400))"}} /></div>
                </div>
                <div className="shrink-0 text-right"><div className="data-mono text-sm text-gold-500">{progress}%</div></div>
              </div>
              );
            })}
          </div>
        )}
        {activeTab==="tokens" && (
          <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
            <h3 className="mb-6 font-xiaowei text-lg text-paper-50">Token 用量详情</h3>
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between text-sm"><span className="text-paper-200">本月用量</span><span className="data-mono text-gold-500">{user.tokensUsed.toLocaleString("zh-CN")} / {user.tokensQuota.toLocaleString("zh-CN")}</span></div>
                <div className="h-3 overflow-hidden rounded-full bg-ink-600"><div className="h-full rounded-full transition-all duration-700" style={{width:`${Math.min(tokenUsage,100)}%`,background:tokenUsage>80?"linear-gradient(to right, var(--cinnabar-600), var(--cinnabar-500))":"linear-gradient(to right, var(--gold-600), var(--gold-400))"}} /></div>
                <p className="mt-2 text-xs text-paper-300">已使用 {tokenUsage.toFixed(1)}%{tokenUsage>80?" · 即将达到上限，建议升级套餐":""}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-4">
                {tokenDetails.length === 0 && <div className="col-span-2 py-6 text-center text-sm text-paper-300">暂无数据</div>}
                {tokenDetails.map((td, i) => (
                  <div key={i} className="rounded-stone border border-gold-500/10 bg-ink-700/40 p-3"><div className="text-xs text-paper-300">{td.label}</div><div className="mt-1 data-mono text-sm" style={{color:td.color}}>{td.tokens}K</div></div>
                ))}
              </div>
              <div className="pt-4"><InkButton variant="ghost" size="md" onClick={() => navigateTo("/billing")}>升级套餐获取更多 Token →</InkButton></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
