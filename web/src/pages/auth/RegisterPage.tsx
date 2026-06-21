import { useState, type FormEvent } from "react";
import { InkButton, BrushInput, SealBadge } from "@ui";
import { useAuth } from "@/features/auth";
import { navigateTo } from "@/features/auth/useHashRoute";

export function RegisterPage() {
  const { register, loading } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault(); setError("");
    if (!username || !email || !password) { setError("请填写所有必填字段"); return; }
    if (password !== confirmPassword) { setError("两次输入的密码不一致"); return; }
    if (!agree) { setError("请同意服务条款"); return; }
    try { await register(username, email, password); navigateTo("/workspace"); } catch { setError("注册失败，请重试"); }
  };
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-950 px-4 py-8">
      <div className="pointer-events-none absolute inset-0"><div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-cinnabar-500/5 blur-3xl" /><div className="absolute bottom-0 left-0 h-96 w-96 rounded-full bg-gold-500/5 blur-3xl" /></div>
      <button onClick={() => navigateTo("/")} className="absolute left-6 top-6 z-10 text-sm text-paper-300 transition-colors hover:text-gold-500">← 返回首页</button>
      <div className="relative z-10 w-full max-w-md">
        <div className="relative overflow-hidden rounded-window border border-gold-500/20 bg-ink-800/60 backdrop-blur-xl"><div className="pointer-events-none absolute inset-0 rounded-window border border-gold-500/10" /><div className="p-8">
          <div className="mb-8 text-center"><div className="mb-4 flex justify-center"><SealBadge tone="cinnabar" shape="square" size="md">墨</SealBadge></div><h1 className="title-xiaowei text-2xl text-paper-50">注册</h1><p className="mt-2 text-xs text-paper-300 tracking-kai">开启你的AI创作之旅</p></div>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div><label className="mb-1.5 block text-xs text-paper-300 tracking-kai">笔名</label><BrushInput size="md" placeholder="给自己取一个墨名" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full" /></div>
            <div><label className="mb-1.5 block text-xs text-paper-300 tracking-kai">邮箱</label><BrushInput type="email" size="md" placeholder="inkeer@lingxiao.dev" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full" /></div>
            <div><label className="mb-1.5 block text-xs text-paper-300 tracking-kai">密码</label><BrushInput type="password" size="md" placeholder="至少8位字符" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full" /></div>
            <div><label className="mb-1.5 block text-xs text-paper-300 tracking-kai">确认密码</label><BrushInput type="password" size="md" placeholder="再次输入密码" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full" /></div>
            {error && <div className="rounded-stone border border-cinnabar-500/30 bg-cinnabar-500/10 px-3 py-2 text-xs text-cinnabar-400">{error}</div>}
            <label className="flex items-start gap-2 text-xs text-paper-300"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-3 w-3 rounded border-gold-500/30 bg-transparent" /><span>我已阅读并同意<a href="#/register" className="text-gold-500 hover:text-gold-400">《服务条款》</a>和<a href="#/register" className="text-gold-500 hover:text-gold-400">《隐私政策》</a></span></label>
            <InkButton variant="cinnabar" size="lg" stamped type="submit" disabled={loading} className="w-full">{loading ? "注册中..." : "创建账号"}</InkButton>
          </form>
          <div className="my-6 flex items-center gap-4"><div className="h-px flex-1 bg-gold-500/15" /><span className="text-xs text-paper-300">或</span><div className="h-px flex-1 bg-gold-500/15" /></div>
          <div className="text-center text-xs text-paper-300">已有账号？<button onClick={() => navigateTo("/login")} className="ml-1 text-gold-500 transition-colors hover:text-gold-400">立即登录 →</button></div>
        </div></div>
        <p className="mt-6 text-center text-xs text-paper-300">© {new Date().getFullYear()} Lingxiao Forge · 水墨鎏金</p>
      </div>
    </div>
  );
}
