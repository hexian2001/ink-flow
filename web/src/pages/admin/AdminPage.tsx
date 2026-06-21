import { useEffect, useState, useCallback } from "react";
import { cn } from "@design/cn";
import { InkButton, SealBadge } from "@ui";
import { useAuth } from "@/features/auth";
import { navigateTo } from "@/features/auth/useHashRoute";
import { api, type AdminUser, type AdminNovel, type LogEntry } from "@/lib/api";

type AdminTab = "overview" | "users" | "novels" | "logs";

interface AdminStats {
  users?: number;
  novels?: number;
  chapters?: number;
  tasks?: number;
  agents?: number;
  totalTokens?: number;
  wsClients?: number;
}

export function AdminPage() {
  const { user, isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [novels, setNovels] = useState<AdminNovel[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const token = typeof localStorage !== "undefined" ? localStorage.getItem("lingxiao_auth_token") : null;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  useEffect(() => {
    if (!user) {
      const t = setTimeout(() => navigateTo("/login"), 100);
      return () => clearTimeout(t);
    }
    if (!isAdmin) {
      const t = setTimeout(() => navigateTo("/workspace"), 100);
      return () => clearTimeout(t);
    }
    loadTab("overview");
  }, [user, isAdmin]);

  const loadTab = useCallback(async (t: AdminTab) => {
    if (!token) return;
    setLoading(true); setError("");
    try {
      if (t === "overview") {
        const raw = await api.adminStats(token);
        setStats(raw as unknown as AdminStats);
      } else if (t === "users") {
        const raw = await api.adminUsers(token);
        const items = Array.isArray(raw) ? raw : (raw as { items?: AdminUser[] }).items ?? [];
        setUsers(items);
      } else if (t === "novels") {
        const raw = await api.adminNovels(token);
        const items = Array.isArray(raw) ? raw : (raw as { items?: AdminNovel[] }).items ?? [];
        setNovels(items);
      } else if (t === "logs") {
        const raw = await api.getLogs(token);
        const items = Array.isArray(raw) ? raw : (raw as { items?: LogEntry[] }).items ?? [];
        setLogs(items);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [token]);

  const handleTabChange = (t: AdminTab) => {
    setTab(t);
    loadTab(t);
  };

  const handleUpdatePlan = async (userId: string, plan: string) => {
    if (!token) return;
    try {
      await api.adminUpdateUserPlan(token, userId, plan);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, plan } : u));
      showToast(`用户套餐已更新为 ${plan === "free" ? "免费版" : plan === "pro" ? "专业版" : "企业版"}`);
    } catch {
      setError("更新套餐失败");
    }
  };

  const handleDeleteNovel = async (novelId: string) => {
    if (!token) return;
    if (!confirm("确认删除此小说？此操作不可撤销。")) return;
    try {
      await api.adminDeleteNovel(token, novelId);
      setNovels(prev => prev.filter(n => n.id !== novelId));
      showToast("小说已删除");
    } catch {
      setError("删除小说失败");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("lingxiao_auth_token");
    localStorage.removeItem("lingxiao_auth_user");
    navigateTo("/login");
  };

  if (!user) return <div className="flex min-h-screen items-center justify-center bg-ink-950"><p className="text-paper-300">正在跳转登录页...</p></div>;
  if (!isAdmin) return <div className="flex min-h-screen items-center justify-center bg-ink-950"><p className="text-paper-300">无管理员权限，正在跳转...</p></div>;

  const tabs: { key: AdminTab; label: string; icon: string }[] = [
    { key: "overview", label: "平台总览", icon: "总" },
    { key: "users", label: "用户管理", icon: "人" },
    { key: "novels", label: "作品管理", icon: "书" },
    { key: "logs", label: "系统日志", icon: "志" },
  ];

  const statCards = [
    { label: "用户数", value: stats?.users ?? 0, icon: "人", tone: "gold" as const, desc: "注册用户总量" },
    { label: "小说数", value: stats?.novels ?? 0, icon: "书", tone: "gold" as const, desc: "平台作品总数" },
    { label: "章节数", value: stats?.chapters ?? 0, icon: "章", tone: "blade" as const, desc: "所有章节累计" },
    { label: "任务数", value: stats?.tasks ?? 0, icon: "任", tone: "blade" as const, desc: "生成任务总量" },
    { label: "Agent数", value: stats?.agents ?? 5, icon: "智", tone: "cinnabar" as const, desc: "AI Agent 实例" },
    { label: "Token总量", value: stats?.totalTokens ?? 0, icon: "T", tone: "cinnabar" as const, desc: "Token 消耗累计" },
  ];

  return (
    <div className="min-h-screen bg-ink-950">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-gold-500/15 bg-ink-900/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <SealBadge tone="cinnabar" size="md" shape="square">管</SealBadge>
            <button onClick={() => navigateTo("/")} className="text-xl font-xiaowei text-gold-500">凌霄</button>
            <SealBadge tone="cinnabar" size="sm" shape="banner">管理后台</SealBadge>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 md:flex">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-gold-500/40 bg-ink-700 text-sm font-xiaowei text-gold-500">{user.avatar}</div>
              <div>
                <div className="text-sm text-paper-100">{user.username}</div>
                <div className="text-[10px] text-cinnabar-400">超级管理员</div>
              </div>
            </div>
            <InkButton variant="ghost" size="sm" onClick={() => navigateTo("/workspace")}>← 工作台</InkButton>
            <InkButton variant="ghost" size="sm" onClick={handleLogout}>退出</InkButton>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-6">
        {/* Tab Navigation */}
        <div className="mb-6 flex gap-2 border-b border-gold-500/10 pb-3">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => handleTabChange(t.key)}
              className={cn(
                "flex items-center gap-2 rounded-stone px-5 py-2.5 text-sm transition-all",
                tab === t.key
                  ? "bg-gold-500/15 text-gold-500 shadow-[inset_0_-2px_0_0] shadow-gold-500/50"
                  : "text-paper-300 hover:bg-gold-500/5 hover:text-paper-100"
              )}
            >
              <span className="font-xiaowei text-base">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* Toast */}
        {toast && (
          <div className="mb-4 rounded-stone border border-blade-500/30 bg-blade-500/10 px-4 py-2.5 text-sm text-blade-300">
            ✓ {toast}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-stone border border-cinnabar-500/30 bg-cinnabar-500/10 px-4 py-2.5 text-sm text-cinnabar-400">
            ✗ {error}
          </div>
        )}
        {loading && (
          <div className="py-12 text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-gold-500/30 border-t-gold-500" />
            <p className="mt-2 text-sm text-paper-300">加载中...</p>
          </div>
        )}

        {/* ============ Overview Tab ============ */}
        {!loading && tab === "overview" && (
          <div className="space-y-6">
            {/* Stat Cards */}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
              {statCards.map(card => (
                <div key={card.label} className="rounded-window border border-gold-500/15 bg-ink-800/40 p-5 transition-colors hover:border-gold-500/30">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-xiaowei text-2xl text-gold-500">{card.icon}</span>
                    <SealBadge tone={card.tone} size="sm" shape="square">{card.label}</SealBadge>
                  </div>
                  <div className="data-mono text-3xl text-paper-50">{card.value.toLocaleString()}</div>
                  <div className="mt-1 text-[10px] text-paper-400">{card.desc}</div>
                </div>
              ))}
            </div>

            {/* Admin Info Panel */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
                <h3 className="mb-4 flex items-center gap-2 font-xiaowei text-base text-gold-100">
                  <span className="text-gold-500">◍</span> 系统状态
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-gold-500/5 pb-2">
                    <span className="text-sm text-paper-300">后端服务</span>
                    <SealBadge tone="blade" size="sm">运行中 · :4101</SealBadge>
                  </div>
                  <div className="flex items-center justify-between border-b border-gold-500/5 pb-2">
                    <span className="text-sm text-paper-300">WebSocket 连接</span>
                    <span className="data-mono text-sm text-blade-400">{stats?.wsClients ?? 0} 个客户端</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-gold-500/5 pb-2">
                    <span className="text-sm text-paper-300">LLM 网关</span>
                    <SealBadge tone="cinnabar" size="sm">未连接</SealBadge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-paper-300">系统运行时间</span>
                    <span className="data-mono text-sm text-paper-200">{Math.floor((stats as any)?.uptime ?? 0 / 60)} 分钟</span>
                  </div>
                </div>
              </div>

              <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
                <h3 className="mb-4 flex items-center gap-2 font-xiaowei text-base text-gold-100">
                  <span className="text-gold-500">⚡</span> 快捷操作
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => handleTabChange("users")} className="rounded-stone border border-gold-500/15 bg-ink-700/40 p-4 text-left transition-colors hover:border-gold-500/30 hover:bg-gold-500/5">
                    <div className="mb-1 font-xiaowei text-lg text-gold-500">人</div>
                    <div className="text-sm text-paper-100">用户管理</div>
                    <div className="text-[10px] text-paper-400">查看/修改用户套餐</div>
                  </button>
                  <button onClick={() => handleTabChange("novels")} className="rounded-stone border border-gold-500/15 bg-ink-700/40 p-4 text-left transition-colors hover:border-gold-500/30 hover:bg-gold-500/5">
                    <div className="mb-1 font-xiaowei text-lg text-gold-500">书</div>
                    <div className="text-sm text-paper-100">作品管理</div>
                    <div className="text-[10px] text-paper-400">查看/删除平台作品</div>
                  </button>
                  <button onClick={() => handleTabChange("logs")} className="rounded-stone border border-gold-500/15 bg-ink-700/40 p-4 text-left transition-colors hover:border-gold-500/30 hover:bg-gold-500/5">
                    <div className="mb-1 font-xiaowei text-lg text-gold-500">志</div>
                    <div className="text-sm text-paper-100">系统日志</div>
                    <div className="text-[10px] text-paper-400">查看运行日志</div>
                  </button>
                  <button onClick={() => navigateTo("/settings")} className="rounded-stone border border-gold-500/15 bg-ink-700/40 p-4 text-left transition-colors hover:border-gold-500/30 hover:bg-gold-500/5">
                    <div className="mb-1 font-xiaowei text-lg text-gold-500">⚙</div>
                    <div className="text-sm text-paper-100">系统设置</div>
                    <div className="text-[10px] text-paper-400">AI 参数配置</div>
                  </button>
                </div>
              </div>
            </div>

            {/* Recent Users Preview */}
            {users.length === 0 && (
              <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
                <h3 className="mb-4 flex items-center gap-2 font-xiaowei text-base text-gold-100">
                  <span className="text-gold-500">人</span> 最近注册用户
                </h3>
                <button onClick={() => handleTabChange("users")} className="text-sm text-gold-500 hover:text-gold-400">点击「用户管理」加载列表 →</button>
              </div>
            )}
          </div>
        )}

        {/* ============ Users Tab ============ */}
        {!loading && tab === "users" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-xiaowei text-base text-gold-100">用户列表（{users.length}）</h3>
              <InkButton variant="ghost" size="sm" onClick={() => loadTab("users")}>刷新</InkButton>
            </div>
            <div className="overflow-x-auto rounded-window border border-gold-500/15 bg-ink-800/40">
              <table className="w-full text-sm">
                <thead className="border-b border-gold-500/15 text-paper-300">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">头像</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">用户名</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">邮箱</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">角色</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">当前套餐</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">注册时间</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-paper-300">暂无用户数据</td></tr>
                  ) : users.map(u => (
                    <tr key={u.id} className="border-b border-gold-500/5 last:border-0 hover:bg-gold-500/[0.02]">
                      <td className="px-4 py-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-gold-500/30 bg-ink-700 text-sm font-xiaowei text-gold-500">
                          {(u.username ?? "?")[0]}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-paper-100">{u.username}</td>
                      <td className="px-4 py-3 text-paper-300">{u.email}</td>
                      <td className="px-4 py-3">
                        {u.role === "admin" ? (
                          <SealBadge tone="cinnabar" size="sm">管理员</SealBadge>
                        ) : (
                          <SealBadge tone="blade" size="sm">普通用户</SealBadge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <SealBadge tone={u.plan === "enterprise" ? "cinnabar" : u.plan === "pro" ? "gold" : "blade"} size="sm">
                          {u.plan === "enterprise" ? "企业版" : u.plan === "pro" ? "专业版" : "免费版"}
                        </SealBadge>
                      </td>
                      <td className="px-4 py-3 text-xs text-paper-300 data-mono">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td>
                      <td className="px-4 py-3">
                        {u.role === "admin" ? (
                          <span className="text-xs text-paper-400">—</span>
                        ) : (
                          <select
                            value={u.plan ?? "free"}
                            onChange={(e) => handleUpdatePlan(u.id, e.target.value)}
                            className="rounded-stone border border-gold-500/20 bg-ink-700 px-2 py-1 text-xs text-paper-100 outline-none focus:border-gold-500/50"
                          >
                            <option value="free">免费版</option>
                            <option value="pro">专业版</option>
                            <option value="enterprise">企业版</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============ Novels Tab ============ */}
        {!loading && tab === "novels" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-xiaowei text-base text-gold-100">作品列表（{novels.length}）</h3>
              <InkButton variant="ghost" size="sm" onClick={() => loadTab("novels")}>刷新</InkButton>
            </div>
            <div className="overflow-x-auto rounded-window border border-gold-500/15 bg-ink-800/40">
              <table className="w-full text-sm">
                <thead className="border-b border-gold-500/15 text-paper-300">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">标题</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">类型</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">章节数</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">创建时间</th>
                    <th className="px-4 py-3 text-left text-xs tracking-kai">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {novels.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-12 text-center text-paper-300">暂无小说数据</td></tr>
                  ) : novels.map(n => (
                    <tr key={n.id} className="border-b border-gold-500/5 last:border-0 hover:bg-gold-500/[0.02]">
                      <td className="px-4 py-3 text-paper-100">{n.title}</td>
                      <td className="px-4 py-3 text-paper-300">{n.genre ?? "—"}</td>
                      <td className="px-4 py-3 text-paper-300">{n.chapterCount ?? 0}</td>
                      <td className="px-4 py-3 text-xs text-paper-300 data-mono">{n.createdAt ? new Date(n.createdAt).toLocaleDateString() : "—"}</td>
                      <td className="px-4 py-3">
                        <InkButton variant="ghost" size="sm" onClick={() => handleDeleteNovel(n.id)}>
                          <span className="text-cinnabar-400">删除</span>
                        </InkButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============ Logs Tab ============ */}
        {!loading && tab === "logs" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-xiaowei text-base text-gold-100">系统日志（{logs.length}）</h3>
              <InkButton variant="ghost" size="sm" onClick={() => loadTab("logs")}>刷新</InkButton>
            </div>
            <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-4">
              {logs.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-3xl text-gold-500/20 font-xiaowei">志</p>
                  <p className="mt-2 text-sm text-paper-300">暂无日志记录</p>
                  <p className="mt-1 text-xs text-paper-400">系统运行后的日志将在此显示</p>
                </div>
              ) : (
                <div className="max-h-[600px] space-y-1 overflow-y-auto font-mono text-xs">
                  {logs.map((log, i) => (
                    <div key={i} className="flex gap-3 border-b border-gold-500/5 pb-1.5 last:border-0 hover:bg-gold-500/[0.02] px-2 py-1 rounded">
                      <span className="shrink-0 text-paper-400">{log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : "—"}</span>
                      <span className="shrink-0 text-gold-500">[{log.agentName ?? "system"}]</span>
                      <span className="shrink-0 text-blade-400">{log.action ?? ""}</span>
                      <span className="truncate text-paper-300">{log.detail?.substring(0, 120) ?? ""}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="mx-auto max-w-7xl px-6 py-6 text-center text-xs text-paper-400">
        Lingxiao Forge · 管理后台 · {new Date().getFullYear()} · 当前管理员：{user.username}
      </footer>
    </div>
  );
}
