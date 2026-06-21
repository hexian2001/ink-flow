/**
 * T-8 · 品牌落地页 + 认证 + 个人中心
 * 三合一：未登录显示落地页，点击进入认证模态框，登录后显示个人中心
 */
import { useState } from "react";
import { GoldCard, InkButton, SealBadge, BrushInput } from "@ui";
import { cn } from "@design";

type View = "landing" | "auth" | "profile";

const FEATURES = [
  { icon: "卷", title: "多Agent协作引擎", desc: "5个AI智能体各司其职——大纲师构建骨架、角色师维护人设、执笔师生成正文、记忆师RAG检索、编排官全局调度。", tone: "gold" as const },
  { icon: "笔", title: "流式实时生成", desc: "逐字打字机效果，边写边看。章节生成过程中随时暂停、修改指令、重新召唤Agent。", tone: "blade" as const },
  { icon: "人", title: "角色关系图谱", desc: "力导向布局可视化全部角色关系。阵营聚类、情感连线、敌对标记、点击展开角色档案。", tone: "cinnabar" as const },
  { icon: "忆", title: "逻辑防漂移监控", desc: "长文本一致性校验——OOC评分、时间线矛盾检测、设定冲突告警、RAG记忆检索全程护航。", tone: "gold" as const },
];

const STATS = [
  { value: "5", label: "协作Agent" },
  { value: "1200+", label: "字/章生成" },
  { value: "100+", label: "角色管理" },
  { value: "98%", label: "一致性评分" },
];

const PLANS = [
  { name: "墨韵", price: "免费", features: ["3部小说", "每日50章生成", "基础Agent协作", "角色图谱"], tone: "ghost" as const, highlight: false },
  { name: "鎏金", price: "¥39/月", features: ["无限小说", "每日500章生成", "全5Agent协作", "逻辑防漂移", "优先队列"], tone: "default" as const, highlight: true },
  { name: "仙尊", price: "¥99/月", features: ["鎏金全部功能", "自定义Agent", "私有知识库", "API接入", "专属客服"], tone: "raised" as const, highlight: false },
];

export default function Landing() {
  const [view, setView] = useState<View>("landing");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [user, setUser] = useState<{ name: string; plan: string } | null>(null);

  const handleAuth = () => {
    setUser({ name: "凌霄客", plan: "鎏金" });
    setView("profile");
  };

  // === PROFILE VIEW ===
  if (view === "profile" && user) {
    return (
      <div className="min-h-full">
        <div className="mx-auto max-w-4xl px-6 py-8">
          {/* Profile Header */}
          <GoldCard tone="default" cornerSeal>
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-window bg-gold-500/15 title-xiaowei text-2xl text-gold-100 ring-2 ring-gold-500/30">
                {user.name[0]}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="title-xiaowei text-2xl text-paper-50">{user.name}</h2>
                  <SealBadge tone="gold" size="sm">{user.plan}会员</SealBadge>
                </div>
                <p className="mt-0.5 text-[12px] text-paper-300">加入于 2026年6月 · ID: LX_8842</p>
              </div>
              <InkButton variant="ghost" size="sm" onClick={() => { setUser(null); setView("landing"); }}>退出</InkButton>
            </div>
          </GoldCard>

          {/* Stats Grid */}
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "创作小说", value: "3", icon: "卷" },
              { label: "完成章节", value: "142", icon: "章" },
              { label: "总字数", value: "312K", icon: "字" },
              { label: "Token消耗", value: "1.2M", icon: "✦" },
            ].map(s => (
              <GoldCard key={s.label} tone="ghost">
                <div className="flex items-center gap-2">
                  <span className="title-xiaowei text-lg text-gold-500/70">{s.icon}</span>
                  <div>
                    <div className="text-xl font-bold data-mono text-gold-100">{s.value}</div>
                    <div className="text-[10px] text-paper-300">{s.label}</div>
                  </div>
                </div>
              </GoldCard>
            ))}
          </div>

          {/* Recent Novels */}
          <div className="mt-4">
            <h3 className="mb-2 title-xiaowei text-lg text-gold-100">我的作品</h3>
            <div className="grid gap-3 md:grid-cols-2">
              {[
                { title: "九州仙侠录", progress: 68, status: "进行中", chapters: 58 },
                { title: "星海远征", progress: 15, status: "草稿", chapters: 12 },
              ].map(n => (
                <GoldCard key={n.title} tone="default" cornerSeal>
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] text-paper-50">{n.title}</span>
                    <SealBadge tone={n.status === "进行中" ? "blade" : "gold"} size="sm">{n.status}</SealBadge>
                  </div>
                  <div className="mt-2">
                    <div className="flex items-center justify-between text-[10px] text-paper-300">
                      <span>{n.chapters} 章</span>
                      <span>{n.progress}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-700">
                      <div className="h-full rounded-full bg-gold-500" style={{ width: `${n.progress}%` }} />
                    </div>
                  </div>
                </GoldCard>
              ))}
            </div>
          </div>

          {/* Membership */}
          <div className="mt-4">
            <GoldCard tone="raised" cornerSeal>
              <div className="flex items-center justify-between">
                <div>
                  <span className="title-xiaowei text-base text-gold-100">当前会员: {user.plan}</span>
                  <p className="mt-0.5 text-[11px] text-paper-300">到期: 2026-07-17 · 剩余 30 天</p>
                </div>
                <InkButton variant="primary" size="sm" stamped>续费/升级</InkButton>
              </div>
            </GoldCard>
          </div>
        </div>
      </div>
    );
  }

  // === AUTH VIEW ===
  if (view === "auth") {
    return (
      <div className="flex min-h-full items-center justify-center px-6 py-8">
        <GoldCard tone="raised" cornerSeal className="w-full max-w-md">
          <div className="mb-6 text-center">
            <div className="mb-3 flex justify-center gap-2">
              <SealBadge tone="cinnabar" size="lg" animated>凌</SealBadge>
              <SealBadge tone="gold" size="lg">霄</SealBadge>
            </div>
            <h2 className="title-xiaowei text-2xl text-gold-100">
              {authMode === "login" ? "重入凌霄" : "踏入仙门"}
            </h2>
            <p className="mt-1 text-[12px] text-paper-300">
              {authMode === "login" ? "登录继续你的创作之旅" : "注册开启AI协作创作"}
            </p>
          </div>

          <div className="space-y-4">
            {authMode === "register" && (
              <BrushInput label="道号" placeholder="给自己起一个名字" maxCount={20} />
            )}
            <BrushInput label="邮箱" placeholder="your@email.com" maxCount={50} />
            <BrushInput label="密码" placeholder="••••••••" maxCount={30} hint="至少8位字符" />
            {authMode === "login" && (
              <div className="flex items-center justify-between text-[11px]">
                <label className="flex items-center gap-1.5 text-paper-300">
                  <input type="checkbox" className="accent-gold-500" /> 记住我
                </label>
                <a className="text-gold-500/70 hover:text-gold-300 cursor-pointer">忘记密码？</a>
              </div>
            )}
            <InkButton variant="primary" className="w-full" stamped onClick={handleAuth}>
              {authMode === "login" ? "登 · 录" : "注 · 册"}
            </InkButton>
          </div>

          <div className="mt-5 text-center text-[12px] text-paper-300">
            {authMode === "login" ? "还没有账号？" : "已有账号？"}
            <button
              onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
              className="ml-1 text-gold-400 hover:text-gold-200"
            >
              {authMode === "login" ? "注册新账号" : "直接登录"}
            </button>
          </div>

          <div className="mt-4 text-center">
            <button onClick={() => setView("landing")} className="text-[11px] text-paper-300 hover:text-paper-100">
              ← 返回首页
            </button>
          </div>
        </GoldCard>
      </div>
    );
  }

  // === LANDING VIEW ===
  return (
    <div className="min-h-full overflow-y-auto">
      {/* Nav Bar */}
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-gold-500/10 bg-ink-950/80 px-6 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <SealBadge tone="cinnabar" animated>凌霄</SealBadge>
          <span className="title-xiaowei text-lg text-gold-100">凌霄工坊</span>
          <span className="text-[10px] text-paper-300">Lingxiao Forge</span>
        </div>
        <div className="flex items-center gap-3">
          <InkButton variant="ghost" size="sm" onClick={() => setView("auth")}>登录</InkButton>
          <InkButton variant="primary" size="sm" stamped onClick={() => { setAuthMode("register"); setView("auth"); }}>免费注册</InkButton>
        </div>
      </div>

      {/* Hero */}
      <section className="relative overflow-hidden px-6 py-16">
        {/* Animated ink background */}
        <div className="pointer-events-none absolute inset-0 opacity-20">
          <div className="absolute -left-20 top-10 h-72 w-72 rounded-full bg-gold-500/20 blur-3xl" />
          <div className="absolute right-0 top-32 h-64 w-64 rounded-full bg-cinnabar-500/15 blur-3xl" />
          <div className="absolute bottom-0 left-1/3 h-48 w-48 rounded-full bg-blade-500/10 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-4xl text-center">
          <div className="mb-4 flex items-center justify-center gap-2">
            <span className="chapter-no text-sm">序</span>
            <span className="text-[11px] tracking-kai text-paper-300">AI · COLLABORATIVE · WRITING</span>
          </div>
          <h1 className="title-xiaowei text-5xl leading-tight md:text-6xl">
            水墨为骨，<span className="text-gold-500">鎏金</span>为饰
          </h1>
          <h2 className="mt-2 title-xiaowei text-2xl text-paper-100">
            多Agent协作 · 长篇小说创作引擎
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-[14px] leading-relaxed text-paper-200">
            凌霄工坊以五个AI智能体协作，为长篇叙事提供从大纲构建到角色管理、从流式生成到逻辑防漂移的全链路创作能力。
            墨色为底，纸白为面，鎏金为骨，朱砂为警——让每一笔落墨皆有章法。
          </p>
          <div className="mt-8 flex items-center justify-center gap-4">
            <InkButton variant="primary" size="lg" stamped onClick={() => { setAuthMode("register"); setView("auth"); }}>
              开始创作 →
            </InkButton>
            <InkButton variant="ghost" size="lg" onClick={() => setView("auth")}>
              已有账号
            </InkButton>
          </div>

          {/* Stats strip */}
          <div className="mx-auto mt-12 grid max-w-2xl grid-cols-2 gap-4 md:grid-cols-4">
            {STATS.map(s => (
              <div key={s.label} className="rounded-window bg-ink-900/60 p-3 ring-1 ring-gold-500/10">
                <div className="text-2xl font-bold data-mono text-gold-100">{s.value}</div>
                <div className="text-[11px] text-paper-300">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="px-6 py-12">
        <div className="mx-auto max-w-5xl">
          <div className="mb-8 text-center">
            <span className="chapter-no text-base">一</span>
            <h2 className="mt-1 title-xiaowei text-3xl text-gold-100">核心能力</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {FEATURES.map(f => (
              <GoldCard key={f.title} tone="default" cornerSeal>
                <div className="flex items-start gap-3">
                  <SealBadge tone={f.tone} size="lg">{f.icon}</SealBadge>
                  <div>
                    <h3 className="title-xiaowei text-lg text-paper-50">{f.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-paper-200">{f.desc}</p>
                  </div>
                </div>
              </GoldCard>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="px-6 py-12">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8 text-center">
            <span className="chapter-no text-base">二</span>
            <h2 className="mt-1 title-xiaowei text-3xl text-gold-100">会员方案</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {PLANS.map(plan => (
              <GoldCard
                key={plan.name}
                tone={plan.tone}
                cornerSeal={plan.highlight}
                className={cn(plan.highlight && "ring-2 ring-gold-500/40")}
              >
                {plan.highlight && (
                  <div className="mb-2 flex justify-center">
                    <SealBadge tone="cinnabar" size="sm" animated>推荐</SealBadge>
                  </div>
                )}
                <h3 className="title-xiaowei text-xl text-gold-100">{plan.name}</h3>
                <div className="mt-1 text-2xl font-bold data-mono text-paper-50">{plan.price}</div>
                <div className="my-3 h-px bg-gold-500/15" />
                <ul className="space-y-1.5">
                  {plan.features.map(feat => (
                    <li key={feat} className="flex items-center gap-2 text-[12px] text-paper-200">
                      <span className="text-blade-500">✦</span> {feat}
                    </li>
                  ))}
                </ul>
                <InkButton
                  variant={plan.highlight ? "primary" : "ghost"}
                  className="mt-4 w-full"
                  stamped={plan.highlight}
                  onClick={() => { setAuthMode("register"); setView("auth"); }}
                >
                  选择{plan.name}
                </InkButton>
              </GoldCard>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Footer */}
      <section className="px-6 py-12">
        <div className="mx-auto max-w-3xl">
          <GoldCard tone="raised" cornerSeal>
            <div className="text-center">
              <h2 className="title-xiaowei text-2xl text-gold-100">落笔生金 · 即刻开始</h2>
              <p className="mt-2 text-[13px] text-paper-200">
                注册即可免费体验墨韵方案，感受多Agent协作创作的力量
              </p>
              <div className="mt-4 flex justify-center">
                <InkButton variant="primary" size="lg" stamped onClick={() => { setAuthMode("register"); setView("auth"); }}>
                  免费注册 →
                </InkButton>
              </div>
            </div>
          </GoldCard>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gold-500/10 px-6 py-6 text-center text-[11px] text-paper-300">
        <p>© {new Date().getFullYear()} 凌霄工坊 · Lingxiao Forge · 水墨鎏金设计系统</p>
      </footer>
    </div>
  );
}
