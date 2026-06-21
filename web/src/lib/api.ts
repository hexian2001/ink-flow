/**
 * API Client — 后端通信层
 * Base URL: http://127.0.0.1:4101
 * 所有页面统一通过此模块访问后端
 */

const BASE = (import.meta as any).env?.VITE_API_URL || "http://127.0.0.1:4101";

/** 管理后台 — 用户行 */
export interface AdminUser {
  id: string;
  username: string;
  email: string;
  plan?: string;
  role?: string;
  createdAt?: string;
}

/** 管理后台 — 小说行 */
export interface AdminNovel {
  id: string;
  title: string;
  genre?: string;
  chapterCount?: number;
  createdAt?: string;
}

/** 系统日志条目 */
export interface LogEntry {
  timestamp?: string;
  agentName?: string;
  action?: string;
  detail?: string;
  level?: string;
}

export interface Novel {
  id: string;
  title: string;
  genre?: string;
  status?: string;
  chapterCount?: number;
  wordCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Task {
  id: string;
  type: string;
  status: string;
  progress?: number;
  novelId?: string;
  chapterId?: string;
  agentName?: string;
  result?: string;
  createdAt?: string;
}

export interface AgentStat {
  name: string;
  role: string;
  status: "idle" | "busy" | "error";
  progress: number;
  tokensUsed: number;
  currentTask?: string;
}

/** 后端 AgentMeta 原始结构（/api/v1/agents 和 /api/v1/stats 返回） */
interface BackendAgentMeta {
  id: string;
  name: string;
  nameZh?: string;
  role?: string;
  capabilities?: string[];
  status: string; // idle | busy | paused | error | offline
  currentTaskId?: string;
  tasksCompleted?: number;
  tasksFailed?: number;
  tokensConsumed?: number;
  totalDurationMs?: number;
  lastHeartbeat?: string;
}

/** 后端 /api/v1/stats 原始结构 */
interface BackendStats {
  store?: { novels: number; chapters: number; characters: number; tasks: number };
  agents?: BackendAgentMeta[];
  versions?: { total: number; chapters: number };
  ws?: { clients: number };
}

/** 将后端 AgentMeta 映射为前端 AgentStat */
function mapAgentStat(raw: BackendAgentMeta): AgentStat {
  // status 映射: paused→busy, offline→error, 其余保留
  const statusMap: Record<string, AgentStat["status"]> = {
    idle: "idle",
    busy: "busy",
    paused: "busy",
    error: "error",
    offline: "error",
  };
  const tasksCompleted = raw.tasksCompleted ?? 0;
  // progress 估算: 有任务完成数则按比例，idle 为 100，busy 默认 0
  let progress = 0;
  const st = statusMap[raw.status] ?? "idle";
  if (st === "idle") progress = 100;
  else if (st === "busy") progress = Math.min(99, tasksCompleted > 0 ? 50 : 0);
  else progress = 0;

  return {
    name: raw.id, // 用 agent.id 作为唯一 key (outline/character/chapter/memory/orchestrator)
    role: raw.nameZh || raw.role || raw.name || raw.id,
    status: st,
    progress,
    tokensUsed: raw.tokensConsumed ?? 0,
    currentTask: raw.currentTaskId || undefined,
  };
}

export interface Chapter {
  id: string;
  novelId: string;
  volumeIndex: number;
  chapterIndex: number;
  title: string;
  content?: string;
  wordCount?: number;
  status?: string;
}

export interface Stats {
  agents: AgentStat[];
  totalNovels?: number;
  totalChapters?: number;
  totalWords?: number;
  totalCharacters?: number;
  totalTasks?: number;
  totalVersions?: number;
  wsClients?: number;
}

async function fetchJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  const json = await res.json();
  return (json?.data ?? json) as T;
}

export const api = {
  base: BASE,
  health: () => fetchJSON<{ status: string; agents: number }>("/api/v1/health"),
  getStats: async (): Promise<Stats> => {
    const raw = await fetchJSON<BackendStats>("/api/v1/stats");
    return {
      agents: (raw.agents ?? []).map(mapAgentStat),
      totalNovels: raw.store?.novels,
      totalChapters: raw.store?.chapters,
      totalCharacters: raw.store?.characters,
      totalTasks: raw.store?.tasks,
      totalVersions: raw.versions?.total,
      wsClients: raw.ws?.clients,
    };
  },
  getNovels: () => fetchJSON<{ items: Novel[] } | Novel[]>("/api/v1/novels"),
  getNovel: (id: string) => fetchJSON<Novel>(`/api/v1/novels/${id}`),
  createNovel: (data: Partial<Novel>) =>
    fetchJSON<Novel>("/api/v1/novels", { method: "POST", body: JSON.stringify(data) }),
  getTasks: () => fetchJSON<{ items: Task[] } | Task[]>("/api/v1/tasks"),
  getChapters: (novelId: string) =>
    fetchJSON<{ items: Chapter[] } | Chapter[]>(`/api/v1/novels/${novelId}/chapters`),
  getAgents: async (): Promise<AgentStat[]> => {
    const raw = await fetchJSON<{ items: BackendAgentMeta[] } | BackendAgentMeta[]>("/api/v1/agents");
    const items = Array.isArray(raw) ? raw : (raw.items ?? []);
    return items.map(mapAgentStat);
  },
  orchestrate: (novelId: string, mode: string) =>
    fetchJSON<{ taskId: string; status: string }>(`/api/v1/orchestrate`, {
      method: "POST",
      body: JSON.stringify({ novelId, mode }),
    }),
  generate: (novelId: string, chapterId: string) =>
    fetchJSON<{ taskId: string; status: string }>(`/api/v1/generate`, {
      method: "POST",
      body: JSON.stringify({ novelId, chapterId }),
    }),
  /** 认证相关 */
  auth: {
    login: async (email: string, password: string) => {
      const raw = await fetchJSON<{ token: string; user: Record<string, unknown> }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      return raw;
    },
    register: async (username: string, email: string, password: string) => {
      const raw = await fetchJSON<{ token: string; user: Record<string, unknown> }>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, email, password }),
      });
      return raw;
    },
    me: async (token: string) => {
      const raw = await fetchJSON<Record<string, unknown>>("/api/v1/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      return raw;
    },
    updatePlan: async (plan: string, token: string) => {
      const raw = await fetchJSON<{ plan: string }>("/api/v1/user/plan", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plan }),
      });
      return raw;
    },
  },
  /** 统计趋势 — 月度创作数据 */
  getStatsTrend: () =>
    fetchJSON<{ items: Array<{ month: string; words: number }> }>("/api/v1/stats/trend"),
  /** 统计 Token 分组详情 */
  getStatsTokens: () =>
    fetchJSON<{ items: Array<{ label: string; tokens: number; color: string }> }>("/api/v1/stats/tokens"),
  /** 用户设置 — GET /api/v1/user/settings */
  getSettings: (token: string) =>
    fetchJSON<Record<string, unknown>>("/api/v1/user/settings", {
      headers: { Authorization: `Bearer ${token}` },
    }),
  /** 用户设置 — PATCH /api/v1/user/settings */
  saveSettings: (token: string, body: Record<string, unknown>) =>
    fetchJSON<Record<string, unknown>>("/api/v1/user/settings", {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  /** 管理员 — 平台总览统计 */
  adminStats: (token: string) =>
    fetchJSON<Record<string, unknown>>("/api/v1/admin/stats", {
      headers: { Authorization: `Bearer ${token}` },
    }),
  /** 管理员 — 用户列表 */
  adminUsers: (token: string) =>
    fetchJSON<{ items: AdminUser[] } | AdminUser[]>("/api/v1/admin/users", {
      headers: { Authorization: `Bearer ${token}` },
    }),
  /** 管理员 — 小说列表 */
  adminNovels: (token: string) =>
    fetchJSON<{ items: AdminNovel[] } | AdminNovel[]>("/api/v1/admin/novels", {
      headers: { Authorization: `Bearer ${token}` },
    }),
  /** 管理员 — 修改用户套餐 */
  adminUpdateUserPlan: (token: string, userId: string, plan: string) =>
    fetchJSON<Record<string, unknown>>(`/api/v1/admin/users/${userId}/plan`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ plan }),
    }),
  /** 管理员 — 删除小说 */
  adminDeleteNovel: (token: string, novelId: string) =>
    fetchJSON<Record<string, unknown>>(`/api/v1/admin/novels/${novelId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }),
  /** 系统日志 */
  getLogs: (token: string) =>
    fetchJSON<{ items: LogEntry[] } | LogEntry[]>("/api/v1/logs", {
      headers: { Authorization: `Bearer ${token}` },
    }),
  /** LLM 模型列表 — POST /api/v1/llm/models（支持传入自定义配置实时拉取） */
  llmModels: (token: string, body?: { baseUrl?: string; apiKey?: string; proxy?: string }) =>
    fetchJSON<{ models: Array<{ id: string; name: string }>; source: string; status: string; error?: string; count?: number; baseUrl?: string }>("/api/v1/llm/models", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    }),
  /** LLM 连通测试 — POST /api/v1/llm/test（支持代理） */
  llmTest: (token: string, body: { baseUrl?: string; apiKey?: string; model?: string; proxy?: string }) =>
    fetchJSON<{ success: boolean; status: string; model?: string; reply?: string; error?: string }>("/api/v1/llm/test", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  /** SSE 流式生成 URL 构造器 */
  generateStreamURL: (novelId: string, params: {
    type?: string;
    chapterId?: string;
    prompt?: string;
    temperature?: number;
    maxTokens?: number;
    mode?: string;
  }) => {
    const query = new URLSearchParams();
    if (params.type) query.set("type", params.type);
    if (params.chapterId) query.set("chapterId", params.chapterId);
    if (params.prompt) query.set("prompt", params.prompt);
    if (params.temperature !== undefined) query.set("temperature", String(params.temperature));
    if (params.maxTokens !== undefined) query.set("maxTokens", String(params.maxTokens));
    if (params.mode) query.set("mode", params.mode);
    return `${BASE}/api/v1/novels/${novelId}/generate/stream?${query.toString()}`;
  },
};

/** WebSocket 连接器 — 实时事件推送 */
export function connectWS(onMessage: (data: any) => void): WebSocket {
  const wsUrl = BASE.replace("http", "ws") + "/api/v1/ws";
  const ws = new WebSocket(wsUrl);
  ws.onmessage = (ev) => {
    try {
      onMessage(JSON.parse(ev.data));
    } catch {
      onMessage({ raw: ev.data });
    }
  };
  return ws;
}
