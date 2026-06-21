/**
 * EventBus - Agent 通信总线
 *
 * 集中式事件分发器，所有 Agent 通过它进行协作通信。
 * 主题（topic）采用冒号分隔命名空间，例如 "agent:status", "task:progress"。
 * 支持：
 *   - 事件发布（emit）
 *   - 事件订阅（on / once）
 *   - 历史回放（新订阅者可获取最近 N 条事件）
 *   - 状态变更通知
 */
import { EventEmitter } from 'node:events';
import type { AgentMessage, Topic } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('EventBus');

export interface EventBusOptions {
  historySize?: number;
}

export class EventBus {
  private emitter = new EventEmitter();
  private history: Array<{ topic: string; payload: unknown; ts: number }> = [];
  private historySize: number;

  constructor(opts: EventBusOptions = {}) {
    this.historySize = opts.historySize ?? 200;
    this.emitter.setMaxListeners(100);
  }

  on<T = unknown>(topic: string | Topic, handler: (payload: T) => void): () => void {
    this.emitter.on(topic, handler);
    return () => this.emitter.off(topic, handler);
  }

  once<T = unknown>(topic: string | Topic, handler: (payload: T) => void): void {
    this.emitter.once(topic, handler);
  }

  off<T = unknown>(topic: string | Topic, handler: (payload: T) => void): void {
    this.emitter.off(topic, handler);
  }

  emit<T = unknown>(topic: string | Topic, payload: T): void {
    const entry = { topic, payload, ts: Date.now() };
    this.history.push(entry);
    if (this.history.length > this.historySize) {
      this.history.splice(0, this.history.length - this.historySize);
    }
    this.emitter.emit(topic, payload);
    this.emitter.emit('*', entry);
  }

  /** 向特定 Agent 投递消息 */
  send(msg: AgentMessage): void {
    this.emit(`agent:${msg.to}:message`, msg);
    this.emit('agent:message', msg);
    log.debug('send', { from: msg.from, to: msg.to, topic: msg.topic });
  }

  /** 广播消息 */
  broadcast(from: AgentMessage['from'], topic: string, payload: unknown): void {
    this.emit('agent:broadcast', { from, topic, payload, timestamp: new Date().toISOString() });
  }

  getHistory(limit = 50): Array<{ topic: string; payload: unknown; ts: number }> {
    return this.history.slice(-limit);
  }

  listenerCount(topic?: string): number {
    return topic ? this.emitter.listenerCount(topic) : this.emitter.listenerCount('*');
  }

  removeAll(): void {
    this.emitter.removeAllListeners();
  }
}

/** 全局单例 */
export const eventBus = new EventBus({ historySize: 500 });
