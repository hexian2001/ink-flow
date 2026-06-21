/**
 * 墨澜 Ink-Flow 协同创作后端 - 主入口
 *
 * 启动：
 *  - Express HTTP 服务（REST API + SSE）
 *  - WebSocket 服务（/ws 实时推送）
 *  - 5 个 Agent 注册到 EventBus
 *  - 启动 SSE / WS 监听
 */
import express from 'express';
import cors from 'cors';
import * as http from 'node:http';
import { config } from './core/config.js';
import { sseBroadcaster } from './core/SSEBroadcaster.js';
import { wsBroadcaster } from './core/WSBroadcaster.js';
import { apiRouter } from './routes/index.js';
import { v1CompatRouter } from './routes/v1Compat.js';
import { seedIfEmpty } from './store/seed.js';
import {
  outlineAgent,
  characterAgent,
  chapterAgent,
  memoryAgent,
  orchestratorAgent,
} from './agents/index.js';
import { rootLogger } from './utils/logger.js';

const log = rootLogger.child('main');

async function bootstrap() {
  // 0) 注入初始种子数据
  try {
    const seedResult = seedIfEmpty();
    log.info('seed applied', { seeded: seedResult.seeded, counts: seedResult.counts });
  } catch (err) {
    log.error('seed failed', { err: (err as Error).message });
  }

  // 1) 注册 Agent 到 EventBus
  for (const a of [outlineAgent, characterAgent, chapterAgent, memoryAgent, orchestratorAgent]) {
    a.register();
  }
  log.info('5 agents registered', { ids: ['outline', 'character', 'chapter', 'memory', 'orchestrator'] });

  // 2) 启动 SSE 监听
  sseBroadcaster.attach();

  // 3) Express 应用
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));
  app.use(cors({
    origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(','),
    credentials: true,
  }));

  // 请求日志
  app.use((req, _res, next) => {
    log.info(`${req.method} ${req.path}`, { ip: req.ip, ua: req.headers['user-agent'] });
    next();
  });

  // 根
  app.get('/', (_req, res) => {
    res.json({
      name: '墨澜 Ink-Flow Server',
      version: '0.1.0',
      description: '多 Agent 协同长篇小说创作后端',
      agents: ['outline', 'character', 'chapter', 'memory', 'orchestrator'],
      llm: { model: config.llm.model, baseUrl: config.llm.openaiUrl },
      endpoints: [
        'GET  /health',
        'GET  /api/llm/test',
        'GET  /api/agents',
        'GET  /api/projects',
        'POST /api/projects',
        'GET  /api/projects/:id',
        'POST /api/projects/:id/orchestrate',
        'GET  /api/projects/:id/orchestrate/stream (SSE)',
        'GET  /api/projects/:id/memory',
        'POST /api/projects/:id/memory/check',
        'GET  /api/events (SSE)',
        'WS   /ws',
      ],
    });
  });

  // API 路由
  app.use('/api/v1', v1CompatRouter); // T-3 提供的 /api/v1/ 兼容层
  app.use('/api', apiRouter);

  // 404
  app.use((req, res) => {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } });
  });

  // 4) HTTP + WS Server
  const server = http.createServer(app);
  // 注册 WebSocket 推送：主路径 /ws + 前端契约兼容路径 /api/v1/ws
  wsBroadcaster.attach(server, ['/ws', '/api/v1/ws']);
  wsBroadcaster.startHeartbeat(30_000);

  server.listen(config.port, config.host, () => {
    log.info(`墨澜 Ink-Flow Server listening on http://${config.host}:${config.port}`);
    log.info(`   LLM gateway: ${config.llm.openaiUrl} (model: ${config.llm.model})`);
    log.info(`   WebSocket:   ws://${config.host}:${config.port}/ws (compat: /api/v1/ws)`);
    log.info(`   SSE events:  http://${config.host}:${config.port}/api/events`);
  });

  // 优雅关闭
  const shutdown = (signal: string) => {
    log.info(`收到 ${signal}，开始关闭...`);
    server.close(() => {
      wsBroadcaster.close();
      sseBroadcaster.detach();
      log.info('已关闭');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('uncaughtException', (err) => log.error('uncaughtException', { err: err.message, stack: err.stack }));
  process.on('unhandledRejection', (reason) => log.error('unhandledRejection', { reason: String(reason) }));
}

bootstrap().catch((err) => {
  log.error('bootstrap failed', { err: err.message, stack: err.stack });
  process.exit(1);
});
