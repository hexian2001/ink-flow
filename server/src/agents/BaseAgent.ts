/**
 * BaseAgent - 所有 Agent 的基类
 *
 * 提供:
 *   - 元信息 (id/name/role/capabilities)
 *   - 状态维护 (idle/busy/error)
 *   - 通信总线接入 (sendMessage)
 *   - LLM 调用封装 (chat / streamChat)
 *   - 任务执行 (handle)
 *   - 指标统计 (token/duration)
 *
 * 子类需要实现:
 *   - getSystemPrompt(ctx): 返回 system prompt
 *   - handle(ctx, signal): 处理任务，返回结果
 *   - 可选: 监听其他 Agent 消息做反应
 */
import { eventBus } from '../core/EventBus.js';
import { llmClient, LLMClient, LLMStreamEvent } from '../core/LLMClient.js';
import { now as nowTs } from '../utils/id.js';
import { Topics } from '../types/events.js';
import { createLogger } from '../utils/logger.js';
import type {
  AgentId,
  AgentMeta,
  AgentMessage,
  AgentRuntimeStatus,
  ChatMessage,
  TaskRecord,
} from '../types/index.js';

const log = createLogger('BaseAgent');

export interface BaseAgentInit {
  id: AgentId;
  name: string;
  nameZh: string;
  role: string;
  capabilities: string[];
}

export abstract class BaseAgent {
  readonly id: AgentId;
  readonly name: string;
  readonly nameZh: string;
  readonly role: string;
  readonly capabilities: string[];

  protected status: AgentRuntimeStatus = 'idle';
  protected currentTaskId?: string;
  protected tasksCompleted = 0;
  protected tasksFailed = 0;
  protected tokensConsumed = 0;
  protected totalDurationMs = 0;
  protected lastHeartbeat: string = nowTs();
  protected listeners: Array<() => void> = [];
  protected llm: LLMClient;
  protected log: ReturnType<typeof createLogger>;

  constructor(init: BaseAgentInit, llmInstance?: LLMClient) {
    this.id = init.id;
    this.name = init.name;
    this.nameZh = init.nameZh;
    this.role = init.role;
    this.capabilities = init.capabilities;
    this.llm = llmInstance || llmClient;
    this.log = createLogger(`agent:${this.id}`);
  }

  /** 子类返回 system prompt */
  protected abstract getSystemPrompt(ctx: Record<string, unknown>): string;

  /** 子类实现：处理任务，返回结果 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  abstract handle(input: any, ctx: Record<string, unknown>, signal: AbortSignal): Promise<any>;

  /** 获取元信息快照 */
  meta(): AgentMeta {
    return {
      id: this.id,
      name: this.name,
      nameZh: this.nameZh,
      role: this.role,
      capabilities: [...this.capabilities],
      status: this.status,
      currentTaskId: this.currentTaskId,
      tasksCompleted: this.tasksCompleted,
      tasksFailed: this.tasksFailed,
      tokensConsumed: this.tokensConsumed,
      totalDurationMs: this.totalDurationMs,
      lastHeartbeat: this.lastHeartbeat,
    };
  }

  /** 注册到 EventBus */
  register(): void {
    this.publishStatus('idle');
    eventBus.emit(Topics.AGENT_REGISTERED, { agent: this.meta() });
    this.log.info('registered', { id: this.id, role: this.role });
  }

  /** 启动消息订阅（默认监听 broadcast，可被 override） */
  protected subscribeBus(): void {
    const off = eventBus.on<AgentMessage>('agent:broadcast', (msg) => {
      if (msg.from === this.id) return;
      this.onMessage(msg).catch((err) => {
        this.log.error('onMessage failed', { err: (err as Error).message });
      });
    });
    this.listeners.push(off);
  }

  /** 子类可 override：处理其他 Agent 的消息 */
  protected async onMessage(_msg: AgentMessage): Promise<void> {
    /* default noop */
  }

  /** 向指定 Agent 发送消息 */
  sendMessage(to: AgentId | 'broadcast' | 'system', topic: string, payload: unknown, extra?: { taskId?: string; novelId?: string }): void {
    const msg: AgentMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from: this.id,
      to,
      topic,
      payload,
      timestamp: nowTs(),
      taskId: extra?.taskId,
      novelId: extra?.novelId,
    };
    eventBus.send(msg);
  }

  /** 广播消息 */
  broadcast(topic: string, payload: unknown): void {
    eventBus.broadcast(this.id, topic, payload);
  }

  /** LLM 非流式调用（带 agent 风格 system prompt） */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async chat(messages: ChatMessage[], ctx: any = {}, opts: { temperature?: number; maxTokens?: number; signal?: AbortSignal } = {}): Promise<{ content: string; tokens: number }> {
    const allMessages = this.assembleMessages(messages, ctx);
    this.lastHeartbeat = nowTs();
    const t0 = Date.now();
    try {
      const result = await this.llm.chat(allMessages, {
        temperature: opts.temperature ?? 0.8,
        maxTokens: opts.maxTokens ?? 2048,
        signal: opts.signal,
      });
      this.tokensConsumed += result.tokensEstimated;
      this.totalDurationMs += Date.now() - t0;
      this.publishLog('chat', { tokens: result.tokensEstimated, durationMs: Date.now() - t0 });
      return { content: result.content, tokens: result.tokensEstimated };
    } catch (err) {
      this.tasksFailed += 1;
      this.publishStatus('error');
      throw err;
    }
  }

  /** LLM 流式调用 */
  async streamChat(
    messages: ChatMessage[],
    onEvent: (e: LLMStreamEvent) => void,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ctx: any = {},
    opts: { temperature?: number; maxTokens?: number; signal?: AbortSignal } = {},
  ): Promise<{ content: string; tokens: number }> {
    const allMessages = this.assembleMessages(messages, ctx);
    this.lastHeartbeat = nowTs();
    const t0 = Date.now();
    const result = await this.llm.stream(allMessages, (e) => {
      onEvent(e);
    }, {
      temperature: opts.temperature ?? 0.8,
      maxTokens: opts.maxTokens ?? 2048,
      signal: opts.signal,
    });
    this.tokensConsumed += result.tokensEstimated;
    this.totalDurationMs += Date.now() - t0;
    this.publishLog('stream', { tokens: result.tokensEstimated, durationMs: Date.now() - t0 });
    return { content: result.content, tokens: result.tokensEstimated };
  }

  private assembleMessages(messages: ChatMessage[], ctx: Record<string, unknown>): ChatMessage[] {
    const system = this.getSystemPrompt(ctx);
    return [{ role: 'system', content: system }, ...messages];
  }

  /** 状态变更 */
  protected setStatus(s: AgentRuntimeStatus, taskId?: string): void {
    this.status = s;
    if (s === 'idle' || s === 'offline') this.currentTaskId = undefined;
    else if (taskId) this.currentTaskId = taskId;
    this.lastHeartbeat = nowTs();
    this.publishStatus(s, taskId);
  }

  protected publishStatus(status: AgentRuntimeStatus, taskId?: string): void {
    eventBus.emit(Topics.AGENT_STATUS, { agent: this.meta() });
  }

  protected publishLog(kind: string, meta: Record<string, unknown>): void {
    eventBus.emit(Topics.AGENT_LOG, { agent: this.id, kind, ts: Date.now(), meta });
  }

  /** 任务完成的统计 */
  protected onTaskCompleted(task: TaskRecord, ok: boolean, tokens = 0): void {
    if (ok) this.tasksCompleted += 1;
    else this.tasksFailed += 1;
    if (tokens) this.tokensConsumed += tokens;
    this.setStatus('idle');
  }

  /** 卸载 */
  dispose(): void {
    for (const off of this.listeners) off();
    this.listeners = [];
    this.setStatus('offline');
  }
}
