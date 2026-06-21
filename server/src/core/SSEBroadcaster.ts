/**
 * SSEBroadcaster - SSE 通道管理
 *
 * 维护多个 SSE 客户端连接，将事件总线上的事件按 topic 过滤后推送
 * 同时支持每个任务专属的 SSE 流（按 taskId 过滤）
 */
import { Response } from 'express';
import { eventBus } from './EventBus.js';
import type { SSEEvent } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('SSEBroadcaster');

export interface SSEClient {
  id: string;
  res: Response;
  /** 订阅的 topic 列表；空数组 = 全部 */
  topics: string[];
  /** 任务专属过滤 */
  taskId?: string;
  /** 关联小说 */
  novelId?: string;
  createdAt: number;
  heartbeatTimer: NodeJS.Timeout;
}

export class SSEBroadcaster {
  private clients = new Map<string, SSEClient>();
  private unsubscribe?: () => void;

  attach() {
    if (this.unsubscribe) return;
    this.unsubscribe = eventBus.on<any>('*', (entry: { topic: string; payload: unknown; ts: number }) => {
      this.broadcast(entry.topic, entry.payload, entry.ts);
    });
    log.info('attached to event bus');
  }

  detach() {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
  }

  add(client: Omit<SSEClient, 'id' | 'createdAt' | 'heartbeatTimer'>): SSEClient {
    const id = `sse_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const c: SSEClient = {
      ...client,
      id,
      createdAt: Date.now(),
      heartbeatTimer: setInterval(() => {
        try {
          client.res.write(`: keep-alive ${Date.now()}\n\n`);
        } catch {
          this.remove(id);
        }
      }, 20_000),
    };
    this.clients.set(id, c);
    c.res.on('close', () => this.remove(id));
    // 初始消息
    this.send(c, { event: 'connected', data: { id, ts: Date.now() } });
    log.info('client connected', { id, topics: c.topics, taskId: c.taskId });
    return c;
  }

  remove(id: string) {
    const c = this.clients.get(id);
    if (!c) return;
    clearInterval(c.heartbeatTimer);
    this.clients.delete(id);
    try {
      c.res.end();
    } catch {
      // ignore
    }
    log.info('client removed', { id });
  }

  list(): SSEClient[] {
    return [...this.clients.values()];
  }

  /** 推送事件到匹配的客户端 */
  private broadcast(topic: string, payload: unknown, ts: number) {
    for (const c of this.clients.values()) {
      if (c.topics.length > 0 && !c.topics.includes(topic) && !c.topics.includes('*')) continue;
      if (c.taskId) {
        // 任务专属流: 只发匹配 taskId
        const p = payload as { task?: { id?: string } };
        if (p?.task?.id !== c.taskId) continue;
      }
      if (c.novelId) {
        const p = payload as { task?: { novelId?: string }; novel?: { id?: string } };
        const ownerId = p?.task?.novelId || p?.novel?.id;
        if (ownerId && ownerId !== c.novelId) continue;
      }
      this.send(c, { event: topic, data: { topic, payload, ts } });
    }
  }

  private send(c: SSEClient, evt: SSEEvent) {
    try {
      const lines: string[] = [];
      if (evt.id) lines.push(`id: ${evt.id}`);
      if (evt.event) lines.push(`event: ${evt.event}`);
      lines.push(`data: ${JSON.stringify(evt.data)}`);
      c.res.write(lines.join('\n') + '\n\n');
    } catch (err) {
      log.warn('send failed', { id: c.id, err: (err as Error).message });
      this.remove(c.id);
    }
  }
}

export const sseBroadcaster = new SSEBroadcaster();
