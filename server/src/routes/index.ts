/**
 * REST API 路由聚合
 */
import { Router, Request, Response, NextFunction } from 'express';
import { projectService } from '../services/ProjectService.js';
import { memoryService } from '../services/MemoryService.js';
import { agentService } from '../services/AgentService.js';
import { orchestratorAgent } from '../agents/index.js';
import { taskQueue } from '../core/TaskQueue.js';
import { llmClient } from '../core/LLMClient.js';
import { eventBus } from '../core/EventBus.js';
import { Topics } from '../types/events.js';
import { sseBroadcaster } from '../core/SSEBroadcaster.js';
import { config } from '../core/config.js';
import type { ApiError, ApiResponse } from '../types/index.js';
import { ErrorCodes } from '../types/index.js';
import { rootLogger } from '../utils/logger.js';
import { now as nowTs } from '../utils/id.js';

const log = rootLogger.child('http');

const router = Router();

// 统一响应包装
function ok<T>(res: Response, data: T, requestId?: string): void {
  const body: ApiResponse<T> = { success: true, data, requestId: requestId || (res.req as any).requestId };
  res.json(body);
}

function fail(res: Response, code: string, message: string, status = 400, details?: unknown): void {
  const error: ApiError = { code, message, details };
  res.status(status).json({ success: false, error, requestId: (res.req as any).requestId });
}

function wrap(fn: (req: Request, res: Response, next: NextFunction) => Promise<any> | any) {
  return (req: Request, res: Response, next: NextFunction) => {
    (req as any).requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// ====== Health ======
router.get('/health', wrap((_req, res) => {
  ok(res, {
    status: 'ok',
    uptime: process.uptime(),
    now: nowTs(),
    config: {
      port: config.port,
      llmModel: config.llm.model,
    },
    agents: agentService.list().length,
  });
}));

// ====== LLM 网关连通测试 ======
router.get('/llm/test', wrap(async (_req, res) => {
  try {
    // 给 listModels 5s 超时，避免长时间卡住
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const models = await Promise.race([
      llmClient.listModels(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('LLM gateway timeout (5s)')), 5000)),
    ]);
    clearTimeout(timer);
    ok(res, { models, default: config.llm.model, status: 'connected' });
  } catch (err) {
    const msg = (err as Error).message;
    // 降级返回：网关不可用时仍返回 200 但标记 disconnected
    ok(res, { models: [], default: config.llm.model, status: 'disconnected', error: msg });
  }
}));

// ====== Projects ======
router.get('/projects', wrap((_req, res) => {
  ok(res, { items: projectService.list() });
}));

router.post('/projects', wrap((req, res) => {
  const body = req.body || {};
  if (!body.title || typeof body.title !== 'string') {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'title 必填');
  }
  const novel = projectService.create(body);
  ok(res, novel);
}));

router.get('/projects/:id', wrap((req, res) => {
  const detail = projectService.getDetail(req.params.id);
  if (!detail) return fail(res, ErrorCodes.NOT_FOUND, '项目不存在', 404);
  ok(res, detail);
}));

router.patch('/projects/:id', wrap((req, res) => {
  const novel = projectService.update(req.params.id, req.body || {});
  if (!novel) return fail(res, ErrorCodes.NOT_FOUND, '项目不存在', 404);
  ok(res, novel);
}));

router.delete('/projects/:id', wrap((req, res) => {
  const ok2 = projectService.delete(req.params.id);
  if (!ok2) return fail(res, ErrorCodes.NOT_FOUND, '项目不存在', 404);
  ok(res, { id: req.params.id, deleted: true });
}));

// ====== Chapters ======
router.get('/projects/:id/chapters', wrap((req, res) => {
  ok(res, { items: projectService.listChapters(req.params.id) });
}));

router.post('/projects/:id/chapters', wrap((req, res) => {
  const body = req.body || {};
  if (!body.title) return fail(res, ErrorCodes.VALIDATION_FAILED, 'title 必填');
  const ch = projectService.createChapter({ ...body, novelId: req.params.id });
  ok(res, ch);
}));

router.get('/chapters/:chapterId', wrap((req, res) => {
  const ch = projectService.getChapter(req.params.chapterId);
  if (!ch) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
  ok(res, ch);
}));

router.patch('/chapters/:chapterId', wrap((req, res) => {
  const ch = projectService.updateChapter(req.params.chapterId, req.body || {});
  if (!ch) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
  ok(res, ch);
}));

router.delete('/chapters/:chapterId', wrap((req, res) => {
  const ok2 = projectService.deleteChapter(req.params.chapterId);
  if (!ok2) return fail(res, ErrorCodes.NOT_FOUND, '章节不存在', 404);
  ok(res, { id: req.params.chapterId, deleted: true });
}));

router.post('/projects/:id/chapters/reorder', wrap((req, res) => {
  const { chapterIds } = req.body || {};
  if (!Array.isArray(chapterIds)) {
    return fail(res, ErrorCodes.VALIDATION_FAILED, 'chapterIds 必填数组');
  }
  const list = projectService.reorderChapters(req.params.id, chapterIds);
  ok(res, { items: list });
}));

// ====== Characters ======
router.get('/projects/:id/characters', wrap((req, res) => {
  ok(res, { items: projectService.listCharacters(req.params.id) });
}));

router.post('/projects/:id/characters', wrap((req, res) => {
  const body = req.body || {};
  if (!body.name) return fail(res, ErrorCodes.VALIDATION_FAILED, 'name 必填');
  const ch = projectService.upsertCharacter({
    id: body.id || `char_${Date.now()}`,
    novelId: req.params.id,
    name: body.name,
    description: body.description || '',
    personality: body.personality || '',
    relationships: body.relationships || [],
    arc: body.arc,
    createdAt: nowTs(),
    updatedAt: nowTs(),
  });
  ok(res, ch);
}));

router.delete('/characters/:charId', wrap((req, res) => {
  const ok2 = projectService.deleteCharacter(req.params.charId);
  if (!ok2) return fail(res, ErrorCodes.NOT_FOUND, '角色不存在', 404);
  ok(res, { id: req.params.charId, deleted: true });
}));

// ====== Orchestration: outline / character / chapter / check ======

// 触发编排（异步任务模式）
router.post('/projects/:id/orchestrate', wrap((req, res) => {
  const body = req.body || {};
  const mode = body.mode || 'full';
  const stream = !!body.stream;
  const task = taskQueue.enqueue({
    type: 'orchestrate',
    agentId: 'orchestrator',
    novelId: req.params.id,
    input: { mode, stream, chapterIndex: body.chapterIndex },
    run: async ({ task: t, signal, update }) => {
      try {
        const result = await orchestratorAgent.handle(
          { novelId: req.params.id, mode, stream, chapterIndex: body.chapterIndex },
          { task: t, signal },
          signal,
        );
        update({ result, progress: 100 });
        return result;
      } catch (err) {
        update({ error: (err as Error).message });
        throw err;
      }
    },
  });
  ok(res, { taskId: task.id, status: task.status });
}));

// SSE: 编排流式进度
router.get('/projects/:id/orchestrate/stream', wrap((req, res) => {
  const mode = (req.query.mode as string) || 'full';
  const chapterIndex = req.query.chapterIndex ? Number(req.query.chapterIndex) : undefined;

  // 设置 SSE 头
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const ac = new AbortController();

  // 注册到 SSE
  const client = sseBroadcaster.add({
    res,
    topics: ['task:*', 'agent:*', 'novel:*', 'memory:*', 'orchestrator:*'],
    novelId: req.params.id,
  });

  req.on('close', () => {
    ac.abort();
    sseBroadcaster.remove(client.id);
  });

  // 立即触发编排
  const task = taskQueue.enqueue({
    type: 'orchestrate-stream',
    agentId: 'orchestrator',
    novelId: req.params.id,
    input: { mode, stream: true, chapterIndex },
    run: async ({ task: t, signal, update }) => {
      try {
        const result = await orchestratorAgent.handle(
          { novelId: req.params.id, mode: mode as any, stream: true, chapterIndex },
          { task: t, signal },
          signal,
        );
        update({ result, progress: 100 });
        return result;
      } catch (err) {
        update({ error: (err as Error).message });
        throw err;
      }
    },
  });
  res.write(`event: task:start\ndata: ${JSON.stringify({ taskId: task.id, mode })}\n\n`);
}));

// ====== Memory ======
router.get('/projects/:id/memory', wrap((req, res) => {
  const q = (req.query.q as string) || '';
  const topK = Number(req.query.topK) || 10;
  if (q) {
    ok(res, { items: memoryService.search(req.params.id, q, topK) });
  } else {
    ok(res, { items: memoryService.list(req.params.id) });
  }
}));

router.post('/projects/:id/memory/check', wrap(async (req, res) => {
  const report = await memoryService.check(req.params.id);
  ok(res, report);
}));

router.post('/projects/:id/memory/index', wrap(async (req, res) => {
  const body = req.body || {};
  if (!body.content) return fail(res, ErrorCodes.VALIDATION_FAILED, 'content 必填');
  const result = await memoryService.indexContent({
    novelId: req.params.id,
    chapterId: body.chapterId,
    content: body.content,
    source: body.source || 'note',
  });
  ok(res, result);
}));

router.delete('/projects/:id/memory', wrap((req, res) => {
  memoryService.clear(req.params.id);
  ok(res, { cleared: true });
}));

// ====== Agents ======
router.get('/agents', wrap((_req, res) => {
  ok(res, { items: agentService.list(), queue: agentService.queueStats() });
}));

router.get('/agents/:id', wrap((req, res) => {
  const a = agentService.get(req.params.id as any);
  if (!a) return fail(res, ErrorCodes.NOT_FOUND, 'agent 不存在', 404);
  ok(res, a);
}));

// ====== Tasks ======
router.get('/tasks', wrap((req, res) => {
  const filter: any = {};
  if (req.query.agentId) filter.agentId = req.query.agentId;
  if (req.query.novelId) filter.novelId = req.query.novelId;
  if (req.query.status) filter.status = req.query.status;
  ok(res, { items: agentService.getTasks(filter) });
}));

router.get('/tasks/:id', wrap((req, res) => {
  const t = agentService.getTask(req.params.id);
  if (!t) return fail(res, ErrorCodes.NOT_FOUND, '任务不存在', 404);
  ok(res, t);
}));

router.post('/tasks/:id/cancel', wrap((req, res) => {
  const ok2 = agentService.cancelTask(req.params.id);
  if (!ok2) return fail(res, ErrorCodes.NOT_FOUND, '任务不存在或已结束', 404);
  ok(res, { id: req.params.id, cancelled: true });
}));

// ====== SSE 事件流（全局） ======
router.get('/events', wrap((req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const topics = ((req.query.topics as string) || '*').split(',').map((s) => s.trim()).filter(Boolean);
  const novelId = (req.query.novelId as string) || undefined;
  const client = sseBroadcaster.add({ res, topics, novelId });
  req.on('close', () => sseBroadcaster.remove(client.id));
}));

// ====== Bus 历史 ======
router.get('/bus/history', wrap((req, res) => {
  const limit = Number(req.query.limit) || 50;
  ok(res, { items: eventBus.getHistory(limit) });
}));

// 错误处理
router.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  log.error('route error', { err: err?.message, stack: err?.stack });
  if (res.headersSent) return;
  fail(res, err?.code || ErrorCodes.INTERNAL, err?.message || 'Internal Server Error', 500);
});

export { router as apiRouter };
