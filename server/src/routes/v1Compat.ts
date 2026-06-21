/**
 * /api/v1/ 兼容路由
 *
 * T-3 在 T-2 实现的 Service 层之上：
 *  1. 暴露 /api/v1/ 前缀 + novel/character/chapter/task 命名（与设计文档一致）
 *  2. 补充 T-2 缺失的章节版本管理（listVersions / getVersion / restoreVersion / snapshot）
 *  3. 直接调用 T-2 的 ProjectService / AgentService，避免 HTTP 代理路径参数问题
 *  4. /api/v1/health /api/v1/stats 健康/统计聚合
 *
 * 设计：
 *  - 数据访问直接调 projectService / agentService（已在 T-2 中实现）
 *  - 章节版本独立管理（chapterVersionStore）
 *  - 任务触发走 projectService.upsertTask + T-2 已有 TaskQueue（via orchestrate）
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import { projectService } from '../services/ProjectService.js';
import { agentService } from '../services/AgentService.js';
import { memoryService } from '../services/MemoryService.js';
import { chapterVersionStore } from '../store/versionStore.js';
import { stateStore } from '../core/StateStore.js';
import { taskQueue } from '../core/TaskQueue.js';
import { wsBroadcaster } from '../core/WSBroadcaster.js';
import { llmClient } from '../core/LLMClient.js';
import { orchestratorAgent } from '../agents/OrchestratorAgent.js';
import { eventBus } from '../core/EventBus.js';
import { config } from '../core/config.js';
import { randomUUID } from 'node:crypto';
import type { ApiResponse, ApiError, Chapter, Character, Novel, NovelDocument, ChatMessage } from '../types/index.js';
import { ErrorCodes } from '../types/index.js';
import { rootLogger } from '../utils/logger.js';

const log = rootLogger.child('v1');

// ============== Auth 内存存储 ==============
interface UserRecord {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  plan: 'free' | 'pro' | 'enterprise';
  role: 'admin' | 'user';
  createdAt: string;
}
const userStore = new Map<string, UserRecord>();
const tokenStore = new Map<string, string>(); // token -> userId

// ============== 用户设置存储 ==============
interface UserSettings {
  model: string;
  creativity: number;
  maxTokens: number;
  autoSave: boolean;
  inkDensity: number;
  fontScale: number;
  animations: boolean;
  emailNotify: boolean;
  chapterReady: boolean;
  consistencyAlert: boolean;
  marketing: boolean;
  // LLM 网关完整配置
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  llmProxy: string;
  temperature: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
  systemPrompt: string;
}
const userSettingsStore = new Map<string, UserSettings>();

// 初始化默认管理员账号
(function initAdmin() {
  const adminId = 'usr_admin_default';
  if (!userStore.has(adminId)) {
    userStore.set(adminId, {
      id: adminId,
      username: 'admin',
      email: 'admin@lingxiao.dev',
      passwordHash: hashPassword('admin123456'),
      plan: 'enterprise',
      role: 'admin',
      createdAt: nowTs(),
    });
    log.info('default admin account created', { email: 'admin@lingxiao.dev' });
  }
})();

function defaultUserSettings(): UserSettings {
  return {
    model: 'glm-5.2',
    creativity: 70,
    maxTokens: 2000,
    autoSave: true,
    inkDensity: 50,
    fontScale: 100,
    animations: true,
    emailNotify: true,
    chapterReady: true,
    consistencyAlert: true,
    marketing: false,
    llmBaseUrl: config.llm.openaiUrl,
    llmApiKey: '',
    llmModel: config.llm.model,
    llmProxy: '',
    temperature: 0.8,
    topP: 0.9,
    frequencyPenalty: 0,
    presencePenalty: 0,
    systemPrompt: '你是一位专业的小说创作助手，擅长仙侠、奇幻、都市等题材。请根据用户指令生成高质量的小说内容。',
  };
}

function getUserSettings(userId: string): UserSettings {
  return userSettingsStore.get(userId) ?? defaultUserSettings();
}

function hashPassword(pw: string): string {
  let h = 0;
  for (let i = 0; i < pw.length; i++) {
    h = (h << 5) - h + pw.charCodeAt(i);
    h |= 0;
  }
  return `h_${h}`;
}

function genToken(): string {
  return randomUUID();
}

function getUserByToken(authHeader?: string): UserRecord | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7);
  const userId = tokenStore.get(token);
  if (!userId) return null;
  return userStore.get(userId) ?? null;
}

function sanitizeUser(u: UserRecord) {
  return { id: u.id, username: u.username, email: u.email, plan: u.plan, role: u.role, createdAt: u.createdAt };
}

// requireAdmin 中间件 — 检查 Authorization header 中的用户是否为 admin
function requireAdmin(req: Request, res: Response): UserRecord | null {
  const user = getUserByToken(req.headers.authorization);
  if (!user) {
    fail(res, ErrorCodes.UNAUTHORIZED, '未登录或 token 无效', 401);
    return null;
  }
  if (user.role !== 'admin') {
    fail(res, ErrorCodes.FORBIDDEN, '需要管理员权限', 403);
    return null;
  }
  return user;
}

const router = Router();

function ok<T>(res: Response, data: T, status = 200, requestId?: string): void {
  const body: ApiResponse<T> = { success: true, data, requestId: requestId || (res.req as any).requestId };
  res.status(status).json(body);
}

function fail(res: Response, code: string, message: string, status = 400, requestId?: string): void {
  const error: ApiError = { code, message };
  res.status(status).json({ success: false, error, requestId: requestId || (res.req as any).requestId });
}

function wrap(fn: (req: Request, res: Response, next: NextFunction) => Promise<any> | any) {
  return (req: Request, res: Response, next: NextFunction) => {
    (req as any).requestId = `v1_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function nowTs(): string {
  return new Date().toISOString();
}

// ============== 小说 Novels (项目 projects 别名) ==============

router.get(
  '/novels',
  wrap((_req, res) => {
    const items = projectService.list();
    ok(res, { items });
  }),
);

router.post(
  '/novels',
  wrap((req, res) => {
    const body = req.body ?? {};
    if (!body.title || typeof body.title !== 'string') {
      return fail(res, ErrorCodes.VALIDATION_FAILED, 'title 必填');
    }
    const novel = projectService.create(body);
    ok(res, novel, 201);
  }),
);

router.get(
  '/novels/:novelId',
  wrap((req, res) => {
    const detail = projectService.getDetail(req.params.novelId);
    if (!detail) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    ok(res, detail);
  }),
);

router.patch(
  '/novels/:novelId',
  wrap((req, res) => {
    const novel = projectService.update(req.params.novelId, req.body ?? {});
    if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    ok(res, novel);
  }),
);

router.delete(
  '/novels/:novelId',
  wrap((req, res) => {
    const okFlag = projectService.delete(req.params.novelId);
    if (!okFlag) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    // 级联清理版本快照
    const chapters = stateStore.listChapters(req.params.novelId);
    for (const ch of chapters) chapterVersionStore.purge(ch.id);
    ok(res, { id: req.params.novelId, deleted: true });
  }),
);

// ============== 角色 Characters ==============

router.get(
  '/novels/:novelId/characters',
  wrap((req, res) => {
    const novel = projectService.get(req.params.novelId);
    if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    const items = projectService.listCharacters(req.params.novelId);
    ok(res, { items });
  }),
);

router.post(
  '/novels/:novelId/characters',
  wrap((req, res) => {
    const novel = projectService.get(req.params.novelId);
    if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== 'string') {
      return fail(res, ErrorCodes.VALIDATION_FAILED, 'name 必填');
    }
    const ch: Character = {
      id: body.id || `char_${Date.now()}`,
      novelId: req.params.novelId,
      name: body.name,
      description: body.description || '',
      personality: body.personality || '',
      relationships: body.relationships || [],
      arc: body.arc,
      createdAt: nowTs(),
      updatedAt: nowTs(),
    };
    const created = projectService.upsertCharacter(ch);
    ok(res, created, 201);
  }),
);

router.delete(
  '/characters/:characterId',
  wrap((req, res) => {
    const okFlag = projectService.deleteCharacter(req.params.characterId);
    if (!okFlag) return fail(res, ErrorCodes.NOT_FOUND, '角色不存在', 404);
    ok(res, { id: req.params.characterId, deleted: true });
  }),
);

// ============== 章节 Chapters ==============

router.get(
  '/novels/:novelId/chapters',
  wrap((req, res) => {
    const novel = projectService.get(req.params.novelId);
    if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    const items = projectService.listChapters(req.params.novelId);
    ok(res, { items });
  }),
);

router.post(
  '/novels/:novelId/chapters',
  wrap((req, res) => {
    const novel = projectService.get(req.params.novelId);
    if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    const body = req.body ?? {};
    if (!body.title) return fail(res, ErrorCodes.VALIDATION_FAILED, 'title 必填');
    const ch = projectService.createChapter({ ...body, novelId: req.params.novelId });
    if (ch) chapterVersionStore.snapshot(ch, 'created');
    ok(res, ch, 201);
  }),
);

router.get(
  '/chapters/:chapterId',
  wrap((req, res) => {
    const ch = projectService.getChapter(req.params.chapterId);
    if (!ch) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
    ok(res, ch);
  }),
);

router.patch(
  '/chapters/:chapterId',
  wrap((req, res) => {
    const ch = projectService.updateChapter(req.params.chapterId, req.body ?? {});
    if (!ch) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
    if (req.body?.content !== undefined || req.body?.title !== undefined) {
      chapterVersionStore.snapshot(ch, 'updated');
    }
    ok(res, ch);
  }),
);

router.delete(
  '/chapters/:chapterId',
  wrap((req, res) => {
    const okFlag = projectService.deleteChapter(req.params.chapterId);
    if (!okFlag) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
    chapterVersionStore.purge(req.params.chapterId);
    ok(res, { id: req.params.chapterId, deleted: true });
  }),
);

router.post(
  '/novels/:novelId/chapters/reorder',
  wrap((req, res) => {
    const novel = projectService.get(req.params.novelId);
    if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    const body = req.body ?? {};
    if (!Array.isArray(body.chapterIds)) {
      return fail(res, ErrorCodes.VALIDATION_FAILED, 'chapterIds 必填数组');
    }
    const items = projectService.reorderChapters(req.params.novelId, body.chapterIds);
    ok(res, { items });
  }),
);

// ============== 章节版本管理 (T-3 新增) ==============

router.get(
  '/chapters/:chapterId/versions',
  wrap((req, res) => {
    const ch = projectService.getChapter(req.params.chapterId);
    if (!ch) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
    const versions = chapterVersionStore.list(req.params.chapterId);
    ok(res, {
      chapterId: req.params.chapterId,
      currentVersion: ch.version,
      total: versions.length,
      versions: versions.map((v) => ({
        version: v.version,
        title: v.title,
        status: v.status,
        wordCount: v.wordCount,
        reason: v.reason,
        createdAt: v.createdAt,
      })),
    });
  }),
);

router.get(
  '/chapters/:chapterId/versions/:version',
  wrap((req, res) => {
    const v = Number(req.params.version);
    if (!Number.isInteger(v) || v < 1) {
      return fail(res, ErrorCodes.VALIDATION_FAILED, 'version 必须为正整数');
    }
    const snap = chapterVersionStore.get(req.params.chapterId, v);
    if (!snap) return fail(res, ErrorCodes.NOT_FOUND, `章节版本 v${v} 不存在`, 404);
    ok(res, snap);
  }),
);

router.post(
  '/chapters/:chapterId/versions/:version/restore',
  wrap((req, res) => {
    const v = Number(req.params.version);
    if (!Number.isInteger(v) || v < 1) {
      return fail(res, ErrorCodes.VALIDATION_FAILED, 'version 必须为正整数');
    }
    const snap = chapterVersionStore.get(req.params.chapterId, v);
    if (!snap) return fail(res, ErrorCodes.NOT_FOUND, `章节版本 v${v} 不存在`, 404);
    const updated = projectService.updateChapter(req.params.chapterId, {
      title: snap.title,
      content: snap.content,
      status: snap.status,
    } as Partial<Chapter>);
    if (!updated) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
    chapterVersionStore.snapshot(updated, 'restored');
    ok(res, { restored: true, currentChapter: updated, restoredFrom: v });
  }),
);

router.post(
  '/chapters/:chapterId/snapshots',
  wrap((req, res) => {
    const ch = projectService.getChapter(req.params.chapterId);
    if (!ch) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : 'manual';
    const snap = chapterVersionStore.snapshot(ch, reason);
    ok(res, snap, 201);
  }),
);

// ============== Agents 状态 ==============

router.get(
  '/agents',
  wrap((_req, res) => {
    const items = agentService.list();
    ok(res, { items });
  }),
);

router.get(
  '/agents/:agentId',
  wrap((req, res) => {
    const item = agentService.get(req.params.agentId as any);
    if (!item) return fail(res, ErrorCodes.NOT_FOUND, 'Agent 不存在', 404);
    ok(res, item);
  }),
);

// ============== 任务 Tasks ==============

router.get(
  '/tasks',
  wrap((req, res) => {
    // 合并两个数据源：T-2 动态任务队列 + T-3 种子任务记录
    const fromQueue = taskQueue.list();
    const fromState = (stateStore as any).tasks as Map<string, any> | undefined;
    const stateTasks: any[] = fromState && typeof fromState.values === 'function' ? Array.from((fromState as any).values()) : [];
    const all = [...fromQueue, ...stateTasks];
    // 应用过滤
    const novelId = typeof req.query.novelId === 'string' ? req.query.novelId : undefined;
    const agentId = typeof req.query.agentId === 'string' ? req.query.agentId : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const items = all.filter((t) => {
      if (novelId && t.novelId !== novelId) return false;
      if (agentId && t.agentId !== agentId) return false;
      if (status && t.status !== status) return false;
      return true;
    });
    ok(res, { items });
  }),
);

router.get(
  '/tasks/:taskId',
  wrap((req, res) => {
    const t =
      agentService.getTask(req.params.taskId) ||
      ((stateStore as any).tasks.get(req.params.taskId) ?? null);
    if (!t) return fail(res, ErrorCodes.NOT_FOUND, '任务不存在', 404);
    ok(res, t);
  }),
);

router.post(
  '/tasks/:taskId/cancel',
  wrap((req, res) => {
    const okFlag = agentService.cancelTask(req.params.taskId);
    if (!okFlag) return fail(res, ErrorCodes.NOT_FOUND, '任务不存在或已结束', 404);
    ok(res, { id: req.params.taskId, cancelled: true });
  }),
);

// ============== 触发生成 (T-3 额外暴露的便捷端点) ==============
// 复用 T-2 的 /api/projects/:id/orchestrate 能力
// POST /api/v1/novels/:novelId/orchestrate  { mode, stream?, chapterIndex? }
// POST /api/v1/novels/:novelId/generate     { type, chapterId?, input? }
router.post(
  '/novels/:novelId/orchestrate',
  wrap(async (req, res) => {
    const novel = projectService.get(req.params.novelId);
    if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    const body = req.body ?? {};
    const mode = body.mode || 'full';
    const orchestrateTaskId = `task_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const task = taskQueue.enqueue({
      type: 'orchestrate',
      agentId: 'orchestrator' as any,
      novelId: req.params.novelId,
      input: { mode, stream: !!body.stream, chapterIndex: body.chapterIndex },
      run: async () => {
        const result = await orchestratorAgent.handle(
          { novelId: req.params.novelId, mode, chapterIndex: body.chapterIndex, stream: !!body.stream },
          { task: { id: orchestrateTaskId } } as any,
          new AbortController().signal,
        );
        return result;
      },
    });
    res.status(202).json({ success: true, data: { taskId: task.id, status: task.status, mode } });
  }),
);

router.post(
  '/novels/:novelId/generate',
  wrap(async (req, res) => {
    const novel = projectService.get(req.params.novelId);
    if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
    const body = req.body ?? {};
    if (!body.type) return fail(res, ErrorCodes.VALIDATION_FAILED, 'type 必填');
    const novelId = req.params.novelId;
    const chapterId: string | undefined = body.chapterId;
    const userPrompt: string = body.input?.prompt || body.input?.text || '';
    const generateTaskId = `task_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

    const task = taskQueue.enqueue({
      type: body.type,
      agentId: 'orchestrator' as any,
      novelId,
      chapterId,
      input: body.input ?? {},
      run: async () => {
        // 构造 LLM prompt
        const chapters = projectService.listChapters(novelId);
        const characters = projectService.listCharacters(novelId);
        const chapter = chapterId ? projectService.getChapter(chapterId) : undefined;

        const charSummary = characters.slice(0, 8).map(c => `- ${c.name}：${c.description || c.role || ''}`).join('\n');
        const chapterContext = chapter ? `当前章节：${chapter.title}\n已有内容：${(chapter.content || '').slice(0, 500)}` : '';
        const recentChapters = chapters.slice(-3).map(c => c.title).join('、');

        const messages: ChatMessage[] = [
          {
            role: 'system',
            content: `你是一位优秀的网络小说创作助手。请根据以下信息创作内容。\n小说标题：${novel.title}\n小说简介：${novel.synopsis || ''}\n主要角色：\n${charSummary}\n近期章节：${recentChapters}\n${chapterContext}`,
          },
          {
            role: 'user',
            content: userPrompt || '请续写下一章内容，约1000字。',
          },
        ];

        const result = await llmClient.chat(messages, {
          temperature: 0.8,
          maxTokens: 2048,
          signal: new AbortController().signal,
        });

        // 写入章节 content
        if (chapterId) {
          projectService.updateChapter(chapterId, {
            content: result.content,
            wordCount: result.content.length,
            status: 'finalized',
          });
        }

        // 通过 wsBroadcaster 推送 generation_chunk
        eventBus.emit('generation:chunk', {
          novelId,
          chapterId,
          delta: result.content,
          tokens: result.tokensEstimated,
          taskId: generateTaskId,
          ts: nowTs(),
        });

        return { type: body.type, novelId, chapterId, content: result.content, tokens: result.tokensEstimated };
      },
    });
    res.status(202).json({ success: true, data: { taskId: task.id, status: task.status, type: body.type } });
  }),
);

// ============== Health / Stats ==============

router.get('/health', (_req, res) => {
  ok(res, {
    status: 'ok',
    service: 'ink-flow-server',
    version: '0.1.0',
    uptime: process.uptime(),
    time: new Date().toISOString(),
    agents: agentService.list().length,
  });
});

router.get('/stats', (_req, res) => {
  const novels = stateStore.listNovels();
  const allChapters = novels.flatMap(n => stateStore.listChapters(n.id));
  const totalWords = allChapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);
  ok(res, {
    store: {
      novels: (stateStore as any).novels.size,
      chapters: (stateStore as any).chapters.size,
      characters: (stateStore as any).characters.size,
      tasks: (stateStore as any).tasks.size,
    },
    totalNovels: novels.length,
    totalChapters: allChapters.length,
    totalWords,
    versions: chapterVersionStore.stats(),
    agents: agentService.list(),
    ws: { clients: wsBroadcaster.clientsCount() },
  });
});

// 错误处理
// ============== Consistency (逻辑防漂移) ==============

/**
 * POST /api/v1/consistency/check/:novelId
 * 调用 memoryService.check() 获取 DriftReport，适配映射为前端期望的结构
 * 前端期望: healthScore, conflicts[], characterScores[], timelineEvents[], memoryFragments[], novelTitle, checkedAt
 */
router.post('/consistency/check/:novelId', wrap(async (req, res) => {
  const { novelId } = req.params;
  const novel = stateStore.getNovel(novelId);
  if (!novel) {
    return fail(res, ErrorCodes.NOT_FOUND, `小说不存在: ${novelId}`, 404);
  }

  try {
    const report = await memoryService.check(novelId);

    // 适配映射: DriftReport → 前端期望结构
    const conflicts = (report.conflicts || []).map((c, i) => ({
      id: `conflict_${i}`,
      type: c.kind,
      severity: c.severity,
      description: c.description,
      chapter: c.evidence?.[0]?.snippetId || '',
      timestamp: report.generatedAt,
    }));

    const characterScores = (report.oocScores || []).map((s) => ({
      name: s.characterName,
      score: s.score,
      issues: [s.reason],
    }));

    // 从 conflicts 中提取时间线相关事件
    const timelineEvents = (report.conflicts || [])
      .filter((c) => c.kind === 'timeline')
      .map((c, i) => ({
        id: `tl_${i}`,
        label: c.description,
        time: c.evidence?.[0]?.snippetId || '',
        consistent: false,
      }));

    const memoryFragments = (report.evidence || []).map((m) => ({
      content: m.text,
      source: m.source,
      similarity: 0.85, // MemorySnippet 不含 similarity，使用默认值
      quality: m.entityType === 'character' ? 'high' : 'medium',
    }));

    ok(res, {
      healthScore: report.healthScore,
      conflicts,
      characterScores,
      timelineEvents,
      memoryFragments,
      novelTitle: novel.title,
      checkedAt: report.generatedAt,
    });
  } catch (err) {
    log.error('consistency check failed', { novelId, err: (err as Error).message });
    fail(res, ErrorCodes.INTERNAL, `一致性检测失败: ${(err as Error).message}`, 500);
  }
}));


// ============== Auth 端点 ==============

// POST /api/v1/auth/register
router.post('/auth/register', wrap(async (req, res) => {
  const { username, email, password } = req.body ?? {};
  if (!username || !email || !password) {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'username, email, password 必填');
  }
  // 检查 email 是否已注册
  for (const u of userStore.values()) {
    if (u.email === email) {
      return fail(res, ErrorCodes.CONFLICT, '该邮箱已注册', 409);
    }
  }
  const user: UserRecord = {
    id: `usr_${randomUUID().slice(0, 12)}`,
    username,
    email,
    passwordHash: hashPassword(password),
    plan: 'free',
    role: 'user',
    createdAt: nowTs(),
  };
  userStore.set(user.id, user);
  const token = genToken();
  tokenStore.set(token, user.id);
  ok(res, { user: sanitizeUser(user), token }, 201);
}));

// POST /api/v1/auth/login
router.post('/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'email, password 必填');
  }
  let found: UserRecord | null = null;
  for (const u of userStore.values()) {
    if (u.email === email) { found = u; break; }
  }
  if (!found || found.passwordHash !== hashPassword(password)) {
    return fail(res, ErrorCodes.UNAUTHORIZED, '邮箱或密码错误', 401);
  }
  const token = genToken();
  tokenStore.set(token, found.id);
  ok(res, { user: sanitizeUser(found), token });
}));

// GET /api/v1/auth/me
router.get('/auth/me', wrap((req, res) => {
  const user = getUserByToken(req.headers.authorization);
  if (!user) {
    return fail(res, ErrorCodes.UNAUTHORIZED, '未登录或 token 无效', 401);
  }
  ok(res, { user: sanitizeUser(user) });
}));

// PATCH /api/v1/user/plan
router.patch('/user/plan', wrap((req, res) => {
  const user = getUserByToken(req.headers.authorization);
  if (!user) {
    return fail(res, ErrorCodes.UNAUTHORIZED, '未登录或 token 无效', 401);
  }
  const { plan } = req.body ?? {};
  if (!['free', 'pro', 'enterprise'].includes(plan)) {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'plan 必须为 free/pro/enterprise');
  }
  user.plan = plan;
  userStore.set(user.id, user);
  ok(res, { user: sanitizeUser(user) });
}));

// ============== SSE 流式生成 ==============
// ============== 用户设置 ==============

// GET /api/v1/user/settings
router.get('/user/settings', wrap((req, res) => {
  const user = getUserByToken(req.headers.authorization);
  if (!user) {
    return fail(res, ErrorCodes.UNAUTHORIZED, '未登录或 token 无效', 401);
  }
  ok(res, getUserSettings(user.id));
}));

// PATCH /api/v1/user/settings
router.patch('/user/settings', wrap((req, res) => {
  const user = getUserByToken(req.headers.authorization);
  if (!user) {
    return fail(res, ErrorCodes.UNAUTHORIZED, '未登录或 token 无效', 401);
  }
  const current = getUserSettings(user.id);
  const body = req.body ?? {};
  // 合并部分字段更新
  const updated: UserSettings = {
    model: typeof body.model === 'string' ? body.model : current.model,
    creativity: typeof body.creativity === 'number' ? body.creativity : current.creativity,
    maxTokens: typeof body.maxTokens === 'number' ? body.maxTokens : current.maxTokens,
    autoSave: typeof body.autoSave === 'boolean' ? body.autoSave : current.autoSave,
    inkDensity: typeof body.inkDensity === 'number' ? body.inkDensity : current.inkDensity,
    fontScale: typeof body.fontScale === 'number' ? body.fontScale : current.fontScale,
    animations: typeof body.animations === 'boolean' ? body.animations : current.animations,
    emailNotify: typeof body.emailNotify === 'boolean' ? body.emailNotify : current.emailNotify,
    chapterReady: typeof body.chapterReady === 'boolean' ? body.chapterReady : current.chapterReady,
    consistencyAlert: typeof body.consistencyAlert === 'boolean' ? body.consistencyAlert : current.consistencyAlert,
    marketing: typeof body.marketing === 'boolean' ? body.marketing : current.marketing,
    llmBaseUrl: typeof body.llmBaseUrl === 'string' ? body.llmBaseUrl : current.llmBaseUrl,
    llmApiKey: typeof body.llmApiKey === 'string' ? body.llmApiKey : current.llmApiKey,
    llmModel: typeof body.llmModel === 'string' ? body.llmModel : current.llmModel,
    llmProxy: typeof body.llmProxy === 'string' ? body.llmProxy : current.llmProxy,
    temperature: typeof body.temperature === 'number' ? body.temperature : current.temperature,
    topP: typeof body.topP === 'number' ? body.topP : current.topP,
    frequencyPenalty: typeof body.frequencyPenalty === 'number' ? body.frequencyPenalty : current.frequencyPenalty,
    presencePenalty: typeof body.presencePenalty === 'number' ? body.presencePenalty : current.presencePenalty,
    systemPrompt: typeof body.systemPrompt === 'string' ? body.systemPrompt : current.systemPrompt,
  };
  userSettingsStore.set(user.id, updated);
  ok(res, updated);
}));

// ============== LLM 模型列表 ==============
// POST /api/v1/llm/models — 获取可用模型列表（支持请求体传入自定义配置实时拉取）
router.post('/llm/models', wrap(async (req, res) => {
  const user = getUserByToken(req.headers.authorization);
  if (!user) {
    return fail(res, ErrorCodes.UNAUTHORIZED, '未登录或 token 无效', 401);
  }
  const body = req.body ?? {};
  const settings = getUserSettings(user.id);
  // 优先用请求体传入的配置，其次用已保存的设置，最后用系统默认
  const baseUrl = (body.baseUrl as string) || settings.llmBaseUrl || config.llm.openaiUrl;
  const apiKey = (body.apiKey as string) || settings.llmApiKey || config.llm.apiKey;
  const proxyUrl = (body.proxy as string) || settings.llmProxy || '';

  // 构建 fetch 选项（支持代理）
  const fetchOpts: any = {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${apiKey}` },
  };
  if (proxyUrl) {
    try {
      const { ProxyAgent } = await import('undici');
      fetchOpts.dispatcher = new ProxyAgent(proxyUrl);
    } catch {
      log.warn('undici ProxyAgent import failed, fetch without proxy');
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    fetchOpts.signal = controller.signal;
    const resp = await fetch(`${baseUrl.replace(/\/+$/, '')}/models`, fetchOpts);
    clearTimeout(timer);
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      log.warn('llm/models upstream error', { status: resp.status, text: text.slice(0, 200) });
      ok(res, {
        models: [],
        source: 'preset',
        status: 'upstream_error',
        error: `上游返回 ${resp.status}: ${text.slice(0, 100)}`,
        baseUrl: baseUrl.slice(0, 50),
      });
      return;
    }
    const json = await resp.json() as { data?: Array<{ id: string }> };
    const models = (json.data || []).map(m => ({ id: m.id, name: m.id }));
    ok(res, { models, source: 'live', status: 'connected', count: models.length, baseUrl: baseUrl.slice(0, 50) });
  } catch (err) {
    const msg = (err as Error).name === 'AbortError' ? '请求超时 (8s)' : (err as Error).message;
    log.warn('llm/models failed', { error: msg, baseUrl: baseUrl.slice(0, 50) });
    ok(res, {
      models: [],
      source: 'preset',
      status: 'disconnected',
      error: msg,
      baseUrl: baseUrl.slice(0, 50),
    });
  }
}));

// GET /api/v1/llm/models — 获取已保存配置的模型列表（兼容旧调用）
router.get('/llm/models', wrap(async (req, res) => {
  const user = getUserByToken(req.headers.authorization);
  if (!user) {
    return fail(res, ErrorCodes.UNAUTHORIZED, '未登录或 token 无效', 401);
  }
  const settings = getUserSettings(user.id);
  const baseUrl = settings.llmBaseUrl || config.llm.openaiUrl;
  const apiKey = settings.llmApiKey || config.llm.apiKey;
  const proxyUrl = settings.llmProxy || '';
  const fetchOpts: any = {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${apiKey}` },
  };
  if (proxyUrl) {
    try {
      const { ProxyAgent } = await import('undici');
      fetchOpts.dispatcher = new ProxyAgent(proxyUrl);
    } catch { /* ignore */ }
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    fetchOpts.signal = controller.signal;
    const resp = await fetch(`${baseUrl.replace(/\/+$/, '')}/models`, fetchOpts);
    clearTimeout(timer);
    if (!resp.ok) {
      ok(res, { models: [], source: 'preset', status: 'upstream_error', error: `上游返回 ${resp.status}` });
      return;
    }
    const json = await resp.json() as { data?: Array<{ id: string }> };
    const models = (json.data || []).map(m => ({ id: m.id, name: m.id }));
    ok(res, { models, source: 'live', status: 'connected', count: models.length });
  } catch (err) {
    const msg = (err as Error).name === 'AbortError' ? '请求超时 (8s)' : (err as Error).message;
    ok(res, { models: [], source: 'preset', status: 'disconnected', error: msg });
  }
}));

// POST /api/v1/llm/test — 测试用户自定义 LLM 配置连通性（支持代理）
router.post('/llm/test', wrap(async (req, res) => {
  const user = getUserByToken(req.headers.authorization);
  if (!user) {
    return fail(res, ErrorCodes.UNAUTHORIZED, '未登录或 token 无效', 401);
  }
  const body = req.body ?? {};
  const settings = getUserSettings(user.id);
  const baseUrl = (body.baseUrl as string) || settings.llmBaseUrl || config.llm.openaiUrl;
  const apiKey = (body.apiKey as string) || settings.llmApiKey || config.llm.apiKey;
  const model = (body.model as string) || settings.llmModel || config.llm.model;
  const proxyUrl = (body.proxy as string) || settings.llmProxy || '';

  const fetchOpts: any = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: '请回复"连接成功"四个字' }],
      max_tokens: 20,
      temperature: 0.1,
    }),
  };
  let useUndici = false;
  if (proxyUrl) {
    try {
      const { ProxyAgent } = await import('undici');
      fetchOpts.dispatcher = new ProxyAgent(proxyUrl);
      useUndici = true;
      log.info('llm/test using proxy', { proxy: proxyUrl });
    } catch {
      log.warn('undici ProxyAgent import failed');
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    fetchOpts.signal = controller.signal;
    // 有代理时必须用 undici fetch（原生 fetch 不支持 dispatcher）
    const fetchFn = useUndici ? (await import('undici')).fetch : globalThis.fetch;
    const resp = await fetchFn(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, fetchOpts);
    clearTimeout(timer);
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      return ok(res, { success: false, status: 'error', error: `HTTP ${resp.status}: ${text.slice(0, 200)}` });
    }
    const json = await resp.json() as any;
    const reply = json.choices?.[0]?.message?.content ?? '';
    ok(res, { success: true, status: 'connected', model, reply: reply.slice(0, 100) });
  } catch (err) {
    const msg = (err as Error).name === 'AbortError' ? '请求超时 (15s)' : (err as Error).message;
    ok(res, { success: false, status: 'disconnected', error: msg });
  }
}));

// ============== 管理员后台 API ==============

// GET /api/v1/admin/users
router.get('/admin/users', wrap((req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const users = Array.from(userStore.values()).map(sanitizeUser);
  ok(res, { items: users, total: users.length });
}));

// GET /api/v1/admin/novels
router.get('/admin/novels', wrap((req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const novels = stateStore.listNovels();
  const items = novels.map(n => {
    const chapters = stateStore.listChapters(n.id);
    const characters = stateStore.listCharacters(n.id);
    return {
      id: n.id,
      title: n.title,
      genre: n.genre,
      synopsis: n.synopsis,
      chapterCount: chapters.length,
      characterCount: characters.length,
      wordCount: chapters.reduce((sum, c) => sum + (c.wordCount || 0), 0),
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    };
  });
  ok(res, { items, total: items.length });
}));

// GET /api/v1/admin/stats
router.get('/admin/stats', wrap((req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const novels = stateStore.listNovels();
  const allChapters = novels.flatMap(n => stateStore.listChapters(n.id));
  const allCharacters = novels.flatMap(n => stateStore.listCharacters(n.id));
  const tasks = stateStore.listTasks();
  const agents = agentService.list();
  const totalTokens = agents.reduce((sum, a) => sum + (a.tokensConsumed || 0), 0);
  const users = Array.from(userStore.values());
  ok(res, {
    users: users.length,
    novels: novels.length,
    chapters: allChapters.length,
    characters: allCharacters.length,
    tasks: tasks.length,
    totalTokens,
    agents: agents.length,
    byPlan: {
      free: users.filter(u => u.plan === 'free').length,
      pro: users.filter(u => u.plan === 'pro').length,
      enterprise: users.filter(u => u.plan === 'enterprise').length,
    },
  });
}));

// PATCH /api/v1/admin/users/:id/plan
router.patch('/admin/users/:id/plan', wrap((req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const { id } = req.params;
  const { plan } = req.body ?? {};
  if (!['free', 'pro', 'enterprise'].includes(plan)) {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'plan 必须为 free/pro/enterprise');
  }
  const user = userStore.get(id);
  if (!user) {
    return fail(res, ErrorCodes.NOT_FOUND, `用户不存在: ${id}`, 404);
  }
  user.plan = plan;
  userStore.set(user.id, user);
  ok(res, { user: sanitizeUser(user) });
}));

// DELETE /api/v1/admin/novels/:id
router.delete('/admin/novels/:id', wrap((req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const { id } = req.params;
  const novel = stateStore.getNovel(id);
  if (!novel) {
    return fail(res, ErrorCodes.NOT_FOUND, `小说不存在: ${id}`, 404);
  }
  // 删除小说关联的章节和角色
  const chapters = stateStore.listChapters(id);
  for (const ch of chapters) {
    stateStore.deleteChapter(ch.id);
  }
  const characters = stateStore.listCharacters(id);
  for (const ch of characters) {
    stateStore.deleteCharacter(ch.id);
  }
  // 删除小说本身
  stateStore.deleteNovel(id);
  log.info('admin deleted novel', { novelId: id, admin: admin.id });
  ok(res, { deleted: true, id });
}));


// ============== 小说文档 Documents ==============

// GET /api/v1/novels/:novelId/documents
router.get('/novels/:novelId/documents', wrap((req, res) => {
  const novel = projectService.get(req.params.novelId);
  if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
  const items = projectService.listDocuments(req.params.novelId);
  ok(res, { items });
}));

// POST /api/v1/novels/:novelId/documents
router.post('/novels/:novelId/documents', wrap((req, res) => {
  const novel = projectService.get(req.params.novelId);
  if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
  const body = req.body ?? {};
  if (!body.title || typeof body.title !== 'string') {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'title 必填');
  }
  if (!body.type || !['worldview', 'outline', 'architecture', 'character', 'timeline', 'note'].includes(body.type)) {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'type 必须为 worldview/outline/architecture/character/timeline/note');
  }
  const doc = projectService.createDocument({
    novelId: req.params.novelId,
    type: body.type,
    title: body.title,
    content: body.content || '',
    meta: body.meta,
  });
  ok(res, doc, 201);
}));

// GET /api/v1/documents/:docId
router.get('/documents/:docId', wrap((req, res) => {
  const doc = projectService.getDocument(req.params.docId);
  if (!doc) return fail(res, ErrorCodes.NOT_FOUND, '文档不存在', 404);
  ok(res, doc);
}));

// PATCH /api/v1/documents/:docId
router.patch('/documents/:docId', wrap((req, res) => {
  const doc = projectService.updateDocument(req.params.docId, req.body ?? {});
  if (!doc) return fail(res, ErrorCodes.NOT_FOUND, '文档不存在', 404);
  ok(res, doc);
}));

// DELETE /api/v1/documents/:docId
router.delete('/documents/:docId', wrap((req, res) => {
  const okFlag = projectService.deleteDocument(req.params.docId);
  if (!okFlag) return fail(res, ErrorCodes.NOT_FOUND, '文档不存在', 404);
  ok(res, { id: req.params.docId, deleted: true });
}));

// POST /api/v1/novels/:novelId/documents/reorder
router.post('/novels/:novelId/documents/reorder', wrap((req, res) => {
  const novel = projectService.get(req.params.novelId);
  if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);
  const body = req.body ?? {};
  if (!Array.isArray(body.documentIds)) {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'documentIds 必填数组');
  }
  const items = stateStore.reorderDocuments(req.params.novelId, body.documentIds);
  ok(res, { items });
}));

// GET /api/v1/novels/:novelId/documents/generate/stream?type=worldview&prompt=xxx
router.get('/novels/:novelId/documents/generate/stream', wrap(async (req, res) => {
  const novel = projectService.get(req.params.novelId);
  if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);

  const novelId = req.params.novelId;
  const docType = (req.query.type as string) || 'worldview';
  const userPrompt = (req.query.prompt as string) || '';
  const temperature = req.query.temperature ? Number(req.query.temperature) : 0.8;
  const maxTokens = req.query.maxTokens ? Number(req.query.maxTokens) : 2048;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  // 构造文档生成的 system prompt
  const typeMap: Record<string, string> = {
    worldview: '你是一位世界观设定专家。请根据小说信息，构建一个完整的世界观设定文档，包括：世界背景、地理环境、力量体系、社会结构、历史脉络、文化风俗等。输出格式为 Markdown。',
    outline: '你是一位小说大纲规划师。请根据小说信息，设计一个完整的分卷分章大纲，包括：卷名、章节标题、每章梗概、主线推进节奏、伏笔埋设与回收。输出格式为 Markdown。',
    architecture: '你是一位故事架构师。请根据小说信息，设计故事架构文档，包括：三幕式/多线结构分析、核心冲突链、转折点设计、高潮布局、结局走向。输出格式为 Markdown。',
    character: '你是一位角色设计专家。请根据小说信息，设计主要角色的详细设定，包括：外貌描写、性格特征、背景故事、能力体系、人物弧光、关系网络。输出格式为 Markdown。',
    timeline: '你是一位时间线规划师。请根据小说信息，梳理故事时间线，包括：事件发生顺序、因果关系、平行线交汇点、时间跨度计算。输出格式为 Markdown。',
    note: '你是一位创作助手。请根据用户指令生成创作笔记或设定文档。输出格式为 Markdown。',
  };

  const characters = projectService.listCharacters(novelId);
  const chapters = projectService.listChapters(novelId);
  const allDocs = projectService.listDocuments(novelId);
  const charSummary = characters.slice(0, 8).map(c => `- ${c.name}：${c.description || c.role || ''}`).join('\n');
  const chapterList = chapters.slice(0, 10).map(c => `- ${c.title}（${c.wordCount}字）`).join('\n');

  // 联动：交叉引用已有设定文档
  const docByType = (type: string) => allDocs.find(d => d.type === type);
  const refParts: string[] = [];
  if (docType !== 'worldview' && docByType('worldview')) refParts.push(`【世界观设定参考】\n${docByType('worldview')!.content.slice(0, 1200)}`);
  if (docType !== 'outline' && docByType('outline')) refParts.push(`【分章大纲参考】\n${docByType('outline')!.content.slice(0, 1200)}`);
  if (docType !== 'architecture' && docByType('architecture')) refParts.push(`【故事架构参考】\n${docByType('architecture')!.content.slice(0, 800)}`);
  if (docType !== 'character' && docByType('character')) refParts.push(`【角色设定参考】\n${docByType('character')!.content.slice(0, 800)}`);
  if (docType !== 'timeline' && docByType('timeline')) refParts.push(`【时间线参考】\n${docByType('timeline')!.content.slice(0, 600)}`);
  const refSection = refParts.length > 0 ? refParts.join('\n\n') : '（暂无其他设定文档，请自由发挥）';

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: `${typeMap[docType] || typeMap.note}\n\n小说标题：${novel.title}\n小说类型：${novel.genre}\n小说简介：${novel.synopsis || '（暂无）'}\n已有角色：\n${charSummary || '（暂无）'}\n已有章节：\n${chapterList || '（暂无）'}\n\n${refSection}`,
    },
    {
      role: 'user',
      content: userPrompt || `请为《${novel.title}》生成${docType === 'worldview' ? '世界观设定' : docType === 'outline' ? '分章大纲' : docType === 'architecture' ? '故事架构' : docType === 'character' ? '角色设定' : docType === 'timeline' ? '时间线' : '创作笔记'}文档。`,
    },
  ];

  const sseTaskId = `doc_sse_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let totalTokens = 0;

  try {
    const result = await llmClient.stream(
      messages,
      (event) => {
        if (event.delta) {
          totalTokens = event.tokens ?? totalTokens;
          res.write(`event: chunk\ndata: ${JSON.stringify({ delta: event.delta, taskId: sseTaskId })}\n\n`);
          eventBus.emit('generation:chunk', {
            novelId, delta: event.delta, tokens: event.tokens, taskId: sseTaskId, ts: nowTs(),
          });
        }
      },
      { temperature, maxTokens },
    );

    res.write(`event: done\ndata: ${JSON.stringify({ content: result.content, tokens: result.tokensEstimated, taskId: sseTaskId })}\n\n`);
    res.end();
  } catch (err) {
    log.error('document SSE stream failed', { novelId, err: (err as Error).message });
    res.write(`event: error\ndata: ${JSON.stringify({ error: (err as Error).message })}\n\n`);
    res.end();
  }
}));

// GET /api/v1/novels/:novelId/generate/stream?type=chapter.generate&chapterId=xxx&prompt=xxx
router.get('/novels/:novelId/generate/stream', wrap(async (req, res) => {
  const novel = projectService.get(req.params.novelId);
  if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '小说不存在', 404);

  const novelId = req.params.novelId;
  const chapterId = (req.query.chapterId as string) || undefined;
  const userPrompt = (req.query.prompt as string) || '请续写下一章内容，约1000字。';
  const temperature = req.query.temperature ? Number(req.query.temperature) : 0.8;
  const maxTokens = req.query.maxTokens ? Number(req.query.maxTokens) : 2048;
  const mode = (req.query.mode as string) || 'generate'; // 'generate' | 'continue'

  // 设置 SSE 头
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  // 构造 LLM prompt — 联动：包含设定文档 + 前文内容
  const chapters = projectService.listChapters(novelId);
  const characters = projectService.listCharacters(novelId);
  const allDocs = projectService.listDocuments(novelId);
  const chapter = chapterId ? projectService.getChapter(chapterId) : undefined;
  const charSummary = characters.slice(0, 8).map(c => `- ${c.name}：${c.description || c.role || ''}`).join('\n');

  // 联动：提取设定文档内容
  const docByType = (type: string) => allDocs.find(d => d.type === type);
  const worldviewDoc = docByType('worldview');
  const outlineDoc = docByType('outline');
  const archDoc = docByType('architecture');
  const charDoc = docByType('character');
  const timelineDoc = docByType('timeline');

  // 联动：前文内容（最近2章，各取前800字）
  const sortedChapters = [...chapters].sort((a, b) => a.order - b.order);
  const prevChapters = sortedChapters.slice(-2).map(c =>
    `【${c.title}】\n${(c.content || '').slice(0, 800)}`
  ).join('\n\n---\n\n');

  const isContinue = mode === 'continue' && chapter && chapter.content && chapter.content.length > 0;
  const chapterContext = chapter ? `当前章节：${chapter.title}\n已有内容：${(chapter.content || '').slice(0, 500)}` : '';
  const continueContext = isContinue
    ? `\n\n【当前章节已有内容（请从此处续写，不要重复已有内容）】\n${(chapter.content!).slice(-2000)}`
    : '';

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: `你是一位优秀的网络小说创作助手。请根据以下完整设定信息创作内容，确保与已有设定保持一致。\n\n小说标题：${novel.title}\n小说简介：${novel.synopsis || ''}\n\n【世界观设定】\n${worldviewDoc ? worldviewDoc.content.slice(0, 1500) : '（暂无，请自由发挥）'}\n\n【分章大纲】\n${outlineDoc ? outlineDoc.content.slice(0, 1500) : '（暂无）'}\n\n【故事架构】\n${archDoc ? archDoc.content.slice(0, 1000) : '（暂无）'}\n\n【角色设定】\n${charDoc ? charDoc.content.slice(0, 1000) : charSummary || '（暂无）'}\n\n【时间线】\n${timelineDoc ? timelineDoc.content.slice(0, 800) : '（暂无）'}\n\n【前文摘要】\n${prevChapters || '（这是第一章）'}\n\n${chapterContext}${continueContext}`,
    },
    { role: 'user', content: isContinue ? `请续写以下内容，保持风格一致，自然衔接已有文字。${userPrompt !== '请续写下一章内容，约1000字。' ? '附加要求：' + userPrompt : ''}` : userPrompt },
  ];

  const sseTaskId = `sse_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let totalTokens = 0;

  try {
    const result = await llmClient.stream(
      messages,
      (event) => {
        if (event.delta) {
          totalTokens = event.tokens ?? totalTokens;
          res.write(`event: chunk\ndata: ${JSON.stringify({ delta: event.delta, taskId: sseTaskId })}\n\n`);
          // 同时通过 wsBroadcaster 推送
          eventBus.emit('generation:chunk', {
            novelId, chapterId, delta: event.delta, tokens: event.tokens, taskId: sseTaskId, ts: nowTs(),
          });
        }
      },
      { temperature, maxTokens },
    );

    // 写入章节 content — continue 模式追加，generate 模式替换
    if (chapterId) {
      const existingChapter = projectService.getChapter(chapterId);
      const finalContent = isContinue && existingChapter && existingChapter.content
        ? existingChapter.content + '\n\n' + result.content
        : result.content;
      projectService.updateChapter(chapterId, {
        content: finalContent,
        wordCount: finalContent.length,
        status: 'finalized',
      });
      // done 事件返回合并后的完整内容
      res.write(`event: done\ndata: ${JSON.stringify({ content: finalContent, tokens: result.tokensEstimated, taskId: sseTaskId, mode: isContinue ? 'continue' : 'generate' })}\n\n`);
    } else {
      res.write(`event: done\ndata: ${JSON.stringify({ content: result.content, tokens: result.tokensEstimated, taskId: sseTaskId, mode: 'generate' })}\n\n`);
    }
    res.end();
  } catch (err) {
    log.error('SSE stream failed', { novelId, err: (err as Error).message });
    res.write(`event: error\ndata: ${JSON.stringify({ error: (err as Error).message })}\n\n`);
    res.end();
  }
}));

// ============== Stats Trend / Tokens ==============

// GET /api/v1/stats/trend
router.get('/stats/trend', wrap((_req, res) => {
  const novels = stateStore.listNovels();
  const allChapters = novels.flatMap(n => stateStore.listChapters(n.id));
  const now = new Date();
  const months: Array<{ month: string; words: number; chapters: number }> = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const monthChapters = allChapters.filter(c => {
      const cd = new Date(c.createdAt);
      return cd.getFullYear() === d.getFullYear() && cd.getMonth() === d.getMonth();
    });
    const words = monthChapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);
    months.push({ month: monthKey, words, chapters: monthChapters.length });
  }

  ok(res, { months });
}));

// GET /api/v1/stats/tokens
router.get('/stats/tokens', wrap((_req, res) => {
  const agents = agentService.list();
  const breakdown = agents.map(a => ({
    type: a.id,
    tokens: a.tokensConsumed || 0,
  }));
  const total = breakdown.reduce((sum, b) => sum + b.tokens, 0);
  ok(res, { breakdown, total });
}));

// ============== Logs ==============

// GET /api/v1/logs?limit=50
router.get('/logs', wrap((req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const items = wsBroadcaster.getRecentLogs(limit);
  ok(res, { items });
}));

// 错误处理（必须在所有路由之后）
router.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  log.error('v1 route error', { err: err?.message, stack: err?.stack });
  if (res.headersSent) return;
  const status = err?.status ?? 500;
  fail(res, err?.code ?? ErrorCodes.INTERNAL, err?.message ?? 'Internal Server Error', status);
});

export { router as v1CompatRouter };
