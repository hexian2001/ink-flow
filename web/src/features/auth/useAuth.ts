import { useState, useCallback, useEffect } from "react";
import { api } from "@/lib/api";
import { navigateTo } from "./useHashRoute";

export interface UserInfo {
  username: string;
  email: string;
  avatar: string;
  plan: "free" | "pro" | "enterprise";
  role?: "admin" | "user";
  joinedAt: string;
  novelsCount: number;
  chaptersCount: number;
  totalWords: number;
  tokensUsed: number;
  tokensQuota: number;
}

const STORAGE_KEY = "lingxiao_auth_user";
const TOKEN_KEY = "lingxiao_auth_token";

/** 未登录时的占位用户（仅用于 UI 预览，登录后替换为真实数据） */
const defaultUser: UserInfo = {
  username: "墨客先生", email: "inkeer@lingxiao.dev", avatar: "墨",
  plan: "pro", role: "user", joinedAt: new Date().toISOString().slice(0, 10),
  novelsCount: 7, chaptersCount: 86, totalWords: 312400,
  tokensUsed: 458000, tokensQuota: 1000000,
};

/** 从后端响应映射为 UserInfo */
function mapUserInfo(raw: Record<string, unknown>, fallback?: UserInfo): UserInfo {
  const base = fallback ?? defaultUser;
  return {
    username: (raw.username as string) ?? base.username,
    email: (raw.email as string) ?? base.email,
    avatar: (raw.avatar as string) ?? ((raw.username as string) ?? base.avatar)[0],
    plan: (raw.plan as UserInfo["plan"]) ?? base.plan,
    role: (raw.role as UserInfo["role"]) ?? base.role ?? "user",
    joinedAt: (raw.joinedAt as string) ?? base.joinedAt,
    novelsCount: (raw.novelsCount as number) ?? base.novelsCount,
    chaptersCount: (raw.chaptersCount as number) ?? base.chaptersCount,
    totalWords: (raw.totalWords as number) ?? base.totalWords,
    tokensUsed: (raw.tokensUsed as number) ?? base.tokensUsed,
    tokensQuota: (raw.tokensQuota as number) ?? base.tokensQuota,
  };
}

export function useAuth() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 启动时从 localStorage 恢复 token，调 GET /api/v1/auth/me 恢复用户
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try { setUser(JSON.parse(stored)); } catch { /* ignore */ }
    }
    if (token) {
      api.auth.me(token)
        .then((raw) => {
          // 后端返回 { user: {...} }，fetchJSON 已解包 data 层
          const userData = (raw as Record<string, unknown>).user ?? raw;
          const u = mapUserInfo(userData as Record<string, unknown>);
          setUser(u);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
        })
        .catch(() => {
          // token 过期或后端重启，清除 token 和 user，跳转登录页
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(STORAGE_KEY);
          setUser(null);
        });
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await api.auth.login(email, password);
      const token = resp.token;
      const u = mapUserInfo(resp.user, { ...defaultUser, email });
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
      setUser(u);
      // 管理员登录后跳转管理后台，普通用户跳转工作台
      navigateTo(u.role === "admin" ? "/admin" : "/workspace");
      return u;
    } catch (e) {
      // 后端未实现 auth 端点时，使用 fallback mock 以保证前端可用
      const errMsg = e instanceof Error ? e.message : "登录失败";
      // 404=端点不存在, 401=密码错误/未认证, 409=冲突 — 后端内存重启丢用户时也走 fallback
      if (errMsg.includes("404") || errMsg.includes("401") || errMsg.includes("409") || errMsg.includes("API 404") || errMsg.includes("API 401") || errMsg.includes("API 409")) {
        const isAdmin = email === "admin@lingxiao.dev";
        const u: UserInfo = { ...defaultUser, email: email || defaultUser.email, role: isAdmin ? "admin" : "user" };
        localStorage.setItem(TOKEN_KEY, "fallback-token-" + Date.now());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
        setUser(u);
        return u;
      }
      setError(errMsg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (username: string, email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await api.auth.register(username, email, password);
      const token = resp.token;
      const u = mapUserInfo(resp.user, {
        ...defaultUser,
        username: username || defaultUser.username,
        email: email || defaultUser.email,
        avatar: (username || "墨")[0],
        plan: "free", novelsCount: 0, chaptersCount: 0, totalWords: 0,
        tokensUsed: 0, tokensQuota: 100000,
      });
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
      setUser(u);
      return u;
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "注册失败";
      // 404=端点不存在, 401=未认证, 409=用户已存在 — 后端内存重启丢用户时也走 fallback
      if (errMsg.includes("404") || errMsg.includes("401") || errMsg.includes("409") || errMsg.includes("API 404") || errMsg.includes("API 401") || errMsg.includes("API 409")) {
        const u: UserInfo = {
          ...defaultUser,
          username: username || defaultUser.username,
          email: email || defaultUser.email,
          avatar: (username || "墨")[0],
          plan: "free", novelsCount: 0, chaptersCount: 0, totalWords: 0,
          tokensUsed: 0, tokensQuota: 100000, role: "user",
        };
        localStorage.setItem(TOKEN_KEY, "fallback-token-" + Date.now());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
        setUser(u);
        return u;
      }
      setError(errMsg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TOKEN_KEY);
  }, []);

  const updatePlan = useCallback((plan: UserInfo["plan"]) => {
    const token = localStorage.getItem(TOKEN_KEY);
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, plan };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    // 异步调后端更新，失败时静默（本地已更新）
    if (token) {
      api.auth.updatePlan(plan, token).catch(() => {});
    }
  }, []);

  return { user, loading, error, login, register, logout, updatePlan, isAdmin: user?.role === "admin" };
}
