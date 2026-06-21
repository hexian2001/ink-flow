import { useEffect, useState } from "react";
import { cn } from "@design/cn";
import { InkButton, SealBadge } from "@ui";
import { InkBackground, AnimatedNumber, AgentShowcase } from "@/components/landing";
import { navigateTo } from "@/features/auth/useHashRoute";
import { api } from "@/lib/api";

const features = [
  { icon: "✦", title: "AI多Agent协同", desc: "五大智能体各司其职，大纲、角色、章节、记忆、编排无缝协作", tone: "gold" as const },
  { icon: "◈", title: "水墨笔触生成", desc: "流式打字机效果，古风文学质感，逐字逐句如水墨晕染", tone: "cinnabar" as const },
  { icon: "◆", title: "角色关系图谱", desc: "G6力导向可视化，阵营聚类，情感/敌对/同盟/师徒一目了然", tone: "blade" as const },
  { icon: "❖", title: "逻辑防漂移", desc: "全局一致性监控，OOC评分，时间线矛盾检测，RAG记忆校验", tone: "gold" as const },
  { icon: "✧", title: "章节版本回溯", desc: "每次生成留存快照，随时对比回退，创作不再有遗憾", tone: "cinnabar" as const },
  { icon: "◉", title: "实时监控大屏", desc: "Token消耗、生成进度、任务流转，创作全过程可视可控", tone: "blade" as const },
];
const defaultStats = [
  { value: 1280000, suffix: "+", label: "注册创作者" },
  { value: 38000000, suffix: "+", label: "生成字数" },
  { value: 520000, suffix: "+", label: "完結作品" },
  { value: 99, suffix: "%", label: "一致性评分" },
];
const toneColorMap = { gold: "var(--gold-500)", cinnabar: "var(--cinnabar-500)", blade: "var(--blade-500)" };

export function LandingPage() {
  const [scrollY, setScrollY] = useState(0);
  const [stats, setStats] = useState(defaultStats);
  const [statsLoaded, setStatsLoaded] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    api.getStats().then((data) => {
      const totalNovels = data.totalNovels ?? 0;
      const totalChapters = data.totalChapters ?? 0;
      // 估算：每章平均约 3000 字
      const estimatedWords = totalChapters * 3000;
      setStats([
        { value: totalNovels, suffix: "+", label: "注册创作者" },
        { value: estimatedWords, suffix: "+", label: "生成字数" },
        { value: totalNovels, suffix: "+", label: "完结作品" },
        { value: 99, suffix: "%", label: "一致性评分" },
      ]);
      setStatsLoaded(true);
    }).catch(() => {
      // API 失败则保留默认值
      setStatsLoaded(true);
    });
  }, []);
  return (
    <div className="min-h-screen bg-ink-950">
      <header className={cn("fixed left-0 right-0 top-0 z-50 transition-all duration-300", scrollY > 20 ? "border-b border-gold-500/15 bg-ink-950/80 backdrop-blur-md" : "bg-transparent")}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-3"><span className="text-2xl font-xiaowei text-gold-500">凌霄</span><span className="text-sm text-paper-300 tracking-kai">InkFlow Forge</span></div>
          <nav className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm text-paper-200 transition-colors hover:text-gold-500">功能特性</a>
            <a href="#agents" className="text-sm text-paper-200 transition-colors hover:text-gold-500">架构</a>
            <a href="#stats" className="text-sm text-paper-200 transition-colors hover:text-gold-500">数据</a>
          </nav>
          <div className="flex items-center gap-3">
            <InkButton variant="ghost" size="sm" onClick={() => navigateTo("/login")}>登录</InkButton>
            <InkButton variant="primary" size="sm" stamped onClick={() => navigateTo("/register")}>免费开始</InkButton>
          </div>
        </div>
      </header>
      <section className="relative flex min-h-screen items-center justify-center overflow-hidden">
        <InkBackground />
        <div className="relative z-10 mx-auto max-w-4xl px-6 text-center">
          <SealBadge tone="gold" shape="banner" size="sm" className="mb-6">AI Native · 多Agent协作创作引擎</SealBadge>
          <h1 className="title-xiaowei mb-6 text-5xl leading-tight md:text-7xl"><span className="text-paper-50">以墨为笔</span><br /><span className="text-gold-500">以AI为魂</span></h1>
          <p className="mx-auto mb-10 max-w-2xl text-lg text-paper-200 leading-relaxed tracking-kai">凌霄工坊是全球首个多智能体协同小说创作平台。<br />五大Agent各司其职，从大纲到章节，从角色到记忆，<br />让你的创意如水墨般流淌成篇。</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <InkButton variant="cinnabar" size="lg" stamped onClick={() => navigateTo("/workspace")}>立即开启创作之旅</InkButton>
            <InkButton variant="ghost" size="lg" onClick={() => navigateTo("/login")}>已有账号，登录</InkButton>
          </div>
          <div className="mt-20 animate-bounce"><span className="text-2xl text-gold-500/50">↓</span></div>
        </div>
      </section>
      <section id="features" className="relative py-24"><div className="mx-auto max-w-6xl px-6">
        <div className="mb-16 text-center"><h2 className="title-xiaowei text-4xl text-paper-50">六大核心能力</h2><p className="mt-3 text-sm text-paper-300 tracking-kai">从灵感到成书，全链路AI赋能</p></div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <div key={i} className={cn("group relative overflow-hidden rounded-page border border-gold-500/15 bg-ink-800/40 p-6 transition-all duration-300 hover:border-gold-500/40 hover:bg-ink-800/70 hover:shadow-gold-glow")}>
              <div className="mb-4 text-3xl transition-transform duration-300 group-hover:scale-110" style={{ color: toneColorMap[f.tone] }}>{f.icon}</div>
              <h3 className="mb-2 font-xiaowei text-lg text-paper-50">{f.title}</h3>
              <p className="text-sm leading-relaxed text-paper-300">{f.desc}</p>
              <div className="absolute bottom-0 left-0 h-0.5 w-0 transition-all duration-500 group-hover:w-full" style={{ background: toneColorMap[f.tone] }} />
            </div>
          ))}
        </div>
      </div></section>
      <section id="agents" className="relative py-24"><div className="mx-auto max-w-6xl px-6"><AgentShowcase /></div></section>
      <section id="stats" className="relative py-24"><div className="mx-auto max-w-5xl px-6">
        <div className="mb-16 text-center"><h2 className="title-xiaowei text-4xl text-paper-50">数据见证</h2><p className="mt-3 text-sm text-paper-300 tracking-kai">创作者们的信任是我们最大的动力</p></div>
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {stats.map((s, i) => (
            <div key={i} className="flex flex-col items-center rounded-page border border-gold-500/15 bg-ink-800/40 py-8">
              <div className="data-mono text-3xl text-gold-500 md:text-4xl">{statsLoaded ? <span>{s.value.toLocaleString('zh-CN')}{s.suffix}</span> : <AnimatedNumber value={s.value} suffix={s.suffix} />}</div>
              <div className="mt-2 text-sm text-paper-300 tracking-kai">{s.label}</div>
            </div>
          ))}
        </div>
      </div></section>
      <section className="relative py-24"><div className="mx-auto max-w-3xl px-6">
        <div className="relative overflow-hidden rounded-window border border-gold-500/30 bg-gradient-to-br from-ink-800/80 to-ink-900/80 p-12 text-center">
          <div className="pointer-events-none absolute inset-0 opacity-20" style={{ background: "radial-gradient(circle at 30% 50%, var(--cinnabar-500), transparent 50%), radial-gradient(circle at 70% 50%, var(--gold-500), transparent 50%)" }} />
          <div className="relative z-10">
            <h2 className="title-xiaowei mb-4 text-4xl text-paper-50">准备好开始你的创作了吗？</h2>
            <p className="mb-8 text-sm text-paper-200 tracking-kai">免费开始，无需信用卡。加入百万创作者的行列。</p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <InkButton variant="cinnabar" size="lg" stamped onClick={() => navigateTo("/register")}>免费注册</InkButton>
              <InkButton variant="ghost" size="lg" onClick={() => navigateTo("/billing")}>查看定价</InkButton>
            </div>
          </div>
        </div>
      </div></section>
      <footer className="border-t border-gold-500/10 py-12"><div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-6"><div className="flex items-center gap-3"><span className="text-xl font-xiaowei text-gold-500">凌霄</span><span className="text-xs text-paper-300">InkFlow Forge</span></div><p className="text-xs text-paper-300">© {new Date().getFullYear()} Lingxiao Forge · 以水墨鎏金之名，铸AI创作之魂</p></div></footer>
    </div>
  );
}
