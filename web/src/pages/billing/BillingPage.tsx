import { useEffect, useState } from "react";
import { cn } from "@design/cn";
import { InkButton, SealBadge } from "@ui";
import { useAuth } from "@/features/auth";
import { navigateTo } from "@/features/auth/useHashRoute";
import type { UserInfo } from "@/features/auth";

type PlanId = UserInfo["plan"];
interface PlanTier { id: PlanId; name: string; price: number; period: string; tagline: string; highlighted: boolean; features: { text: string; included: boolean }[]; cta: string; tone: "gold" | "cinnabar" | "blade"; }

const plans: PlanTier[] = [
  { id: "free", name: "免费版", price: 0, period: "永久免费", tagline: "初识水墨，体验AI创作", highlighted: false, tone: "blade", cta: "开始使用", features: [
    { text: "每月 100K Token", included: true }, { text: "最多 3 部作品", included: true }, { text: "基础大纲生成", included: true }, { text: "章节生成（每日5次）", included: true },
    { text: "角色关系图谱", included: false }, { text: "逻辑防漂移监控", included: false }, { text: "章节版本回溯", included: false }, { text: "优先客服支持", included: false },
  ]},
  { id: "pro", name: "专业版", price: 49, period: "/月", tagline: "进阶创作，全功能解锁", highlighted: true, tone: "gold", cta: "升级专业版", features: [
    { text: "每月 1M Token", included: true }, { text: "无限作品数量", included: true }, { text: "高级大纲生成", included: true }, { text: "章节生成（无限次）", included: true },
    { text: "角色关系图谱", included: true }, { text: "逻辑防漂移监控", included: true }, { text: "章节版本回溯", included: true }, { text: "邮件客服支持", included: true },
  ]},
  { id: "enterprise", name: "企业版", price: 199, period: "/月", tagline: "团队协作，专属定制", highlighted: false, tone: "cinnabar", cta: "联系销售", features: [
    { text: "每月 10M Token", included: true }, { text: "无限作品数量", included: true }, { text: "高级大纲生成", included: true }, { text: "章节生成（无限次）", included: true },
    { text: "角色关系图谱", included: true }, { text: "逻辑防漂移监控", included: true }, { text: "章节版本回溯", included: true }, { text: "专属客服 + API接入", included: true },
  ]},
];
const toneColorMap = { gold: "var(--gold-500)", cinnabar: "var(--cinnabar-500)", blade: "var(--blade-500)" };
const comparisonRows = [
  { label: "Token 额度", values: ["100K/月", "1M/月", "10M/月"] }, { label: "作品数量", values: ["3部", "无限", "无限"] },
  { label: "大纲生成", values: ["基础", "高级", "高级"] }, { label: "章节生成", values: ["5次/日", "无限", "无限"] },
  { label: "角色图谱", values: ["—", "✓", "✓"] }, { label: "防漂移监控", values: ["—", "✓", "✓"] },
  { label: "版本回溯", values: ["—", "✓", "✓"] }, { label: "API接入", values: ["—", "—", "✓"] }, { label: "客服支持", values: ["社区", "邮件", "专属"] },
];

export function BillingPage() {
  const { user, updatePlan } = useAuth();
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  useEffect(() => { if (!user) { const t = setTimeout(() => navigateTo("/login"), 100); return () => clearTimeout(t); } }, [user]);
  if (!user) return <div className="flex min-h-screen items-center justify-center bg-ink-950"><p className="text-paper-300">正在跳转登录页...</p></div>;

  const handleSelect = (planId: PlanId) => { updatePlan(planId); navigateTo("/profile"); };

  return (
    <div className="min-h-screen bg-ink-950">
      <header className="sticky top-0 z-40 border-b border-gold-500/15 bg-ink-900/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3"><button onClick={() => navigateTo("/")} className="text-xl font-xiaowei text-gold-500">凌霄</button><span className="text-xs text-paper-300">会员计费</span></div>
          <InkButton variant="ghost" size="sm" onClick={() => navigateTo("/profile")}>← 返回个人中心</InkButton>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-8 text-center"><h1 className="title-xiaowei mb-3 text-4xl text-paper-50">选择适合你的套餐</h1><p className="text-sm text-paper-300 tracking-kai">从免费开始，随时升级或降级</p></div>
        <div className="mb-10 flex items-center justify-center gap-3">
          <button onClick={() => setBillingCycle("monthly")} className={cn("rounded-stone px-4 py-2 text-sm transition-colors", billingCycle === "monthly" ? "bg-gold-500/15 text-gold-500" : "text-paper-300 hover:text-paper-100")}>月付</button>
          <button onClick={() => setBillingCycle("yearly")} className={cn("flex items-center gap-2 rounded-stone px-4 py-2 text-sm transition-colors", billingCycle === "yearly" ? "bg-gold-500/15 text-gold-500" : "text-paper-300 hover:text-paper-100")}>年付<SealBadge tone="cinnabar" shape="banner" size="sm">省20%</SealBadge></button>
        </div>
        <div className="mb-16 grid grid-cols-1 gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = user.plan === plan.id;
            const price = billingCycle === "yearly" ? Math.round(plan.price * 12 * 0.8) : plan.price;
            return (
              <div key={plan.id} className={cn("relative overflow-hidden rounded-window border p-6 transition-all duration-300", plan.highlighted ? "border-gold-500/50 bg-ink-800/70 shadow-gold-glow md:scale-105" : "border-gold-500/15 bg-ink-800/40 hover:border-gold-500/30")}>
                {plan.highlighted && <div className="absolute right-4 top-4"><SealBadge tone="gold" shape="banner" size="sm">推荐</SealBadge></div>}
                <h3 className="mb-1 font-xiaowei text-xl" style={{ color: toneColorMap[plan.tone] }}>{plan.name}</h3>
                <p className="mb-4 text-xs text-paper-300">{plan.tagline}</p>
                <div className="mb-6 flex items-baseline gap-1"><span className="data-mono text-3xl text-paper-50">{price === 0 ? "免费" : `¥${price.toLocaleString("zh-CN")}`}</span><span className="text-sm text-paper-300">{billingCycle === "yearly" && plan.price > 0 ? "/年" : plan.period}</span></div>
                <ul className="mb-6 space-y-2.5">
                  {plan.features.map((f, i) => (
                    <li key={i} className={cn("flex items-center gap-2 text-sm", f.included ? "text-paper-200" : "text-paper-300/50")}>
                      <span className="shrink-0 text-xs" style={{ color: f.included ? toneColorMap[plan.tone] : "var(--paper-300)" }}>{f.included ? "✓" : "—"}</span>
                      <span className={f.included ? "" : "line-through"}>{f.text}</span>
                    </li>
                  ))}
                </ul>
                <InkButton variant={plan.highlighted ? "primary" : plan.tone === "cinnabar" ? "cinnabar" : "ghost"} size="md" stamped={plan.highlighted} disabled={isCurrent} className="w-full" onClick={() => handleSelect(plan.id)}>{isCurrent ? "当前套餐" : plan.cta}</InkButton>
              </div>
            );
          })}
        </div>
        <div className="overflow-hidden rounded-window border border-gold-500/15">
          <div className="border-b border-gold-500/15 bg-ink-800/40 px-6 py-4"><h2 className="font-xiaowei text-lg text-paper-50">功能对比</h2></div>
          <div className="overflow-x-auto"><table className="w-full">
            <thead><tr className="border-b border-gold-500/10"><th className="px-6 py-3 text-left text-xs text-paper-300 tracking-kai">功能</th>{plans.map(p => <th key={p.id} className="px-6 py-3 text-center text-sm font-xiaowei" style={{ color: toneColorMap[p.tone] }}>{p.name}</th>)}</tr></thead>
            <tbody>{comparisonRows.map((row, i) => (<tr key={i} className="border-b border-gold-500/5 transition-colors hover:bg-gold-500/5"><td className="px-6 py-3 text-sm text-paper-200">{row.label}</td>{row.values.map((v, j) => <td key={j} className="px-6 py-3 text-center text-sm text-paper-300">{v}</td>)}</tr>))}</tbody>
          </table></div>
        </div>
        <p className="mt-8 text-center text-xs text-paper-300">所有套餐均包含基础功能。Token 额度每月重置，未使用部分不累积。</p>
        <p className="mt-2 text-center text-[10px] text-paper-300/50">* 套餐信息为展示用途，实际以平台公告为准</p>
      </div>
    </div>
  );
}
