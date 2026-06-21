/**
 * WSBroadcaster - WebSocket 推送层
 *
 * 监听 EventBus 所有事件，将变更实时推送给所有 WS 客户端。
 * 客户端可订阅特定 topic。
 */
import { WebSocket, WebSocketServer } from 'ws';
import type { Server as HttpServer } from 'node:http';
import { eventBus } from './EventBus.js';
import type { WSPushMessage } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('WSBroadcaster');

interface WSClient {
  ws: WebSocket;
  topics: Set<string>;
  id: string;
  alive: boolean;
}

export interface LogEntry {
  timestamp: string;
  agentName: string;
  action: string;
  detail: string;
}

export class WSBroadcaster {
  private wss?: WebSocketServer;
  private clients = new Map<string, WSClient>();
  private unsubscribe?: () => void;
  private logBuffer: LogEntry[] = [];
  private readonly logBufferMax = 200;

  attach(server: HttpServer, path: string | string[] = '/ws') {
    const paths = Array.isArray(path) ? path : [path];
    if (this.wss) {
      for (const p of paths) log.info('ws path ignored (already attached)', { p });
      return;
    }
    // 使用 noServer 模式，自己接管 upgrade 事件，支持多路径
    this.wss = new WebSocketServer({ noServer: true });
    this.wss.on('connection', (ws, req) => this.handleConnection(ws, req.url || ''));
    this.wss.on('error', (err) => log.error('wss error', { err: err.message }));
    server.on('upgrade', (req, socket, head) => {
      try {
        const url = new URL(req.url || '/', 'http://localhost');
        if (!paths.includes(url.pathname)) {
          // 不是我们的路径，忽略，让其他 handler 处理
          return;
        }
        this.wss!.handleUpgrade(req, socket, head, (ws) => {
          this.wss!.emit('connection', ws, req);
        });
      } catch (e) {
        try { socket.destroy(); } catch {}
      }
    });
    this.listenBus();
    for (const p of paths) log.info('ws server attached', { path: p });
  }

  private listenBus() {
    this.unsubscribe = eventBus.on<any>('*', (entry: { topic: string; payload: unknown; ts: number }) => {
      this.broadcast(entry.topic, entry.payload, entry.ts);
      this.captureLog(entry.topic, entry.payload, entry.ts);
    });
  }

  /** 将事件转换为日志条目并存入环形缓冲区 */
  private captureLog(topic: string, payload: any, ts: number) {
    const agentName = payload?.agentId || payload?.agent?.id || 'system';
    const action = topic;
    let detail = '';
    if (typeof payload === 'object' && payload !== null) {
      const { agentId, novelId, taskId, status, error, delta, ...rest } = payload;
      detail = JSON.stringify({ novelId, taskId, status, error: error?.slice?.(0, 100), ...rest }).slice(0, 300);
    }
    this.logBuffer.push({ timestamp: new Date(ts).toISOString(), agentName, action, detail });
    if (this.logBuffer.length > this.logBufferMax) this.logBuffer.shift();
  }

  /** 获取最近 N 条日志 */
  getRecentLogs(limit = 50): LogEntry[] {
    return this.logBuffer.slice(-limit).reverse();
  }

  private handleConnection(ws: WebSocket, url: string) {
    const id = `ws_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const client: WSClient = { ws, topics: new Set(['*']), id, alive: true };
    this.clients.set(id, client);

    // 解析 query 中的 topics
    try {
      const u = new URL(url, 'http://localhost');
      const t = u.searchParams.get('topics');
      if (t) {
        client.topics = new Set(t.split(',').map((s) => s.trim()).filter(Boolean));
      }
    } catch {
      // ignore
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'subscribe' && Array.isArray(msg.topics)) {
          for (const t of msg.topics) client.topics.add(t);
          ws.send(JSON.stringify({ topic: 'system:ack', ts: Date.now(), data: { topics: [...client.topics] } }));
        } else if (msg.type === 'unsubscribe' && Array.isArray(msg.topics)) {
          for (const t of msg.topics) client.topics.delete(t);
        } else if (msg.type === 'ping') {
          ws.send(JSON.stringify({ topic: 'system:pong', ts: Date.now(), data: {} }));
        }
      } catch {
        // ignore bad message
      }
    });

    ws.on('pong', () => (client.alive = true));
    ws.on('close', () => this.clients.delete(id));
    ws.on('error', () => this.clients.delete(id));

    // 初始 hello
    ws.send(JSON.stringify({
      topic: 'system:hello',
      ts: Date.now(),
      data: { id, topics: [...client.topics] },
    } satisfies WSPushMessage));

    log.info('ws connected', { id, topics: [...client.topics] });
  }

  private broadcast(topic: string, payload: unknown, ts: number) {
    const msg: WSPushMessage = { topic, ts, data: payload };
    const text = JSON.stringify(msg);
    for (const c of this.clients.values()) {
      if (c.ws.readyState !== WebSocket.OPEN) continue;
      if (!c.topics.has('*') && !c.topics.has(topic)) continue;
      try {
        c.ws.send(text);
      } catch {
        // drop
      }
    }
  }

  /** 心跳检测 */
  startHeartbeat(intervalMs = 30_000) {
    setInterval(() => {
      for (const c of this.clients.values()) {
        if (!c.alive) {
          try { c.ws.terminate(); } catch { /* ignore */ }
          this.clients.delete(c.id);
          continue;
        }
        c.alive = false;
        try { c.ws.ping(); } catch { /* ignore */ }
      }
    }, intervalMs);
  }

  clientsCount(): number {
    return this.clients.size;
  }

  close() {
    this.unsubscribe?.();
    this.wss?.close();
    this.clients.clear();
  }
}

export const wsBroadcaster = new WSBroadcaster();
