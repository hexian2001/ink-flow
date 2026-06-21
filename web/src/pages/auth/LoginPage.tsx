import { useState, type FormEvent } from "react";
import { InkButton, BrushInput, SealBadge } from "@ui";
import { useAuth } from "@/features/auth";
import { navigateTo } from "@/features/auth/useHashRoute";

export function LoginPage() {
  const { login, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault(); setError("");
    if (!email || !password) { setError("请填写邮箱和密码"); return; }
    try {
      const u = await login(email, password);
      // 跳转已在 useAuth.login 内根据 role 完成
    } catch { setError("登录失败，请重试"); }
  };
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-950 px-4">
      <div className="pointer-events-none absolute inset-0"><div className="absolute left-0 top-0 h-96 w-96 rounded-full bg-gold-500/5 blur-3xl" /><div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-cinnabar-500/5 blur-3xl" /></div>
      <button onClick={() => navigateTo("/")} className="absolute left-6 top-6 z-10 text-sm text-paper-300 transition-colors hover:text-gold-500">← 返回首页</button>
      <div className="relative z-10 w-full max-w-md">
        <div className="relative overflow-hidden rounded-window border border-gold-500/20 bg-ink-800/60 backdrop-blur-xl"><div className="pointer-events-none absolute inset-0 rounded-window border border-gold-500/10" /><div className="p-8">
          <div className="mb-8 text-center"><div className="mb-4 flex justify-center"><SealBadge tone="gold" shape="square" size="md">凌霄</SealBadge></div><h1 className="title-xiaowei text-2xl text-paper-50">登录</h1><p className="mt-2 text-xs text-paper-300 tracking-kai">重返你的创作天地</p></div>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div><label className="mb-1.5 block text-xs text-paper-300 tracking-kai">邮箱</label><BrushInput type="email" size="md" placeholder="inkeer@lingxiao.dev" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full" /></div>
            <div><label className="mb-1.5 block text-xs text-paper-300 tracking-kai">密码</label><BrushInput type="password" size="md" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full" /></div>
            {error && <div className="rounded-stone border border-cinnabar-500/30 bg-cinnabar-500/10 px-3 py-2 text-xs text-cinnabar-400">{error}</div>}
            <div className="flex items-center justify-between text-xs"><label className="flex items-center gap-2 text-paper-300"><input type="checkbox" className="h-3 w-3 rounded border-gold-500/30 bg-transparent" />记住我</label><a href="#/login" className="text-gold-500 hover:text-gold-400">忘记密码？</a></div>
            <InkButton variant="primary" size="lg" stamped type="submit" disabled={loading} className="w-full">{loading ? "登录中..." : "登录"}</InkButton>
          </form>
          <div className="my-6 flex items-center gap-4"><div className="h-px flex-1 bg-gold-500/15" /><span className="text-xs text-paper-300">或</span><div className="h-px flex-1 bg-gold-500/15" /></div>
          <div className="text-center text-xs text-paper-300">还没有账号？<button onClick={() => navigateTo("/register")} className="ml-1 text-gold-500 transition-colors hover:text-gold-400">立即注册 →</button></div>
          <div className="mt-4 rounded-stone border border-gold-500/15 bg-ink-900/40 p-4 space-y-2">
            <div className="text-xs text-paper-300 tracking-kai">默认账号提示</div>
            <button onClick={() => { setEmail("admin@lingxiao.dev"); setPassword("admin123456"); }} className="block w-full text-left text-xs text-gold-400 hover:text-gold-300 transition-colors">
              <span className="text-paper-300">管理员账号：</span>admin@lingxiao.dev / admin123456
            </button>
            <div className="text-xs text-paper-400">
              <span className="text-paper-300">测试账号：</span>注册任意邮箱即可
            </div>
          </div>
        </div></div>
        <p className="mt-6 text-center text-xs text-paper-300">© {new Date().getFullYear()} Lingxiao Forge · 水墨鎏金</p>
      </div>
    </div>
  );
}
