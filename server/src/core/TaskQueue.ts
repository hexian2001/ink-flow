/**
 * TaskQueue - 并发受限的任务队列
 *
 * 特点:
 *  - 控制同时执行的任务数
 *  - 支持取消（通过 AbortSignal）
 *  - 任务状态变更自动发往 EventBus
 *  - 失败/完成均可重试（可选）
 */
import { eventBus } from './EventBus.js';
import { id as makeId, now as nowTs } from '../utils/id.js';
import { Topics } from '../types/events.js';
import type { AgentId, TaskRecord, TaskStatus } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('TaskQueue');

export interface TaskSpec {
  type: string;
  agentId: AgentId;
  novelId?: string;
  chapterId?: string;
  input?: Record<string, unknown>;
  /** 任务主体，接收 abortSignal 和 taskId */
  run: (ctx: { task: TaskRecord; signal: AbortSignal; update: (p: Partial<TaskRecord>) => void }) => Promise<unknown>;
}

export class TaskQueue {
  private concurrency: number;
  private active = 0;
  private waiting: Array<{ spec: TaskSpec; task: TaskRecord; signal: AbortSignal }> = [];
  private records = new Map<string, TaskRecord>();
  private abortControllers = new Map<string, AbortController>();
  private onChange?: (task: TaskRecord) => void;

  constructor(concurrency = 2) {
    this.concurrency = Math.max(1, concurrency);
  }

  setOnChange(fn: (task: TaskRecord) => void) {
    this.onChange = fn;
  }

  size(): number {
    return this.records.size;
  }

  activeCount(): number {
    return this.active;
  }

  waitingCount(): number {
    return this.waiting.length;
  }

  list(filter?: { agentId?: AgentId; novelId?: string; status?: TaskStatus }): TaskRecord[] {
    const all = [...this.records.values()];
    return all.filter((t) => {
      if (filter?.agentId && t.agentId !== filter.agentId) return false;
      if (filter?.novelId && t.novelId !== filter.novelId) return false;
      if (filter?.status && t.status !== filter.status) return false;
      return true;
    });
  }

  get(taskId: string): TaskRecord | undefined {
    return this.records.get(taskId);
  }

  cancel(taskId: string): boolean {
    const ac = this.abortControllers.get(taskId);
    if (!ac) return false;
    ac.abort('cancelled');
    this.updateStatus(taskId, 'cancelled', { error: 'cancelled by user' });
    return true;
  }

  enqueue(spec: TaskSpec): TaskRecord {
    const task: TaskRecord = {
      id: makeId('task'),
      type: spec.type,
      agentId: spec.agentId,
      novelId: spec.novelId,
      chapterId: spec.chapterId,
      status: 'queued',
      progress: 0,
      input: spec.input,
      tokensEstimated: 0,
      createdAt: nowTs(),
    };
    this.records.set(task.id, task);
    this.publish(task);
    const ac = new AbortController();
    this.abortControllers.set(task.id, ac);
    this.waiting.push({ spec, task, signal: ac.signal });
    this.emit(Topics.TASK_CREATED, { task });
    log.info('enqueue', { id: task.id, type: task.type, agent: task.agentId });
    this.drain();
    return task;
  }

  private drain() {
    while (this.active < this.concurrency && this.waiting.length > 0) {
      const next = this.waiting.shift()!;
      this.run(next);
    }
  }

  private async run(entry: { spec: TaskSpec; task: TaskRecord; signal: AbortSignal }) {
    this.active += 1;
    const { task, spec, signal } = entry;
    this.updateStatus(task.id, 'running', { startedAt: nowTs() });
    try {
      const result = await spec.run({
        task,
        signal,
        update: (p) => this.patch(task.id, p),
      });
      if (signal.aborted) {
        this.updateStatus(task.id, 'cancelled', { error: 'cancelled' });
      } else {
        this.updateStatus(task.id, 'succeeded', {
          result,
          progress: 100,
          finishedAt: nowTs(),
        });
      }
    } catch (err: any) {
      const status: TaskStatus = signal.aborted ? 'cancelled' : 'failed';
      this.updateStatus(task.id, status, {
        error: err?.message || String(err),
        finishedAt: nowTs(),
      });
      log.error('task failed', { id: task.id, error: err?.message });
    } finally {
      this.active -= 1;
      this.abortControllers.delete(task.id);
      this.drain();
    }
  }

  private patch(taskId: string, p: Partial<TaskRecord>) {
    const cur = this.records.get(taskId);
    if (!cur) return;
    const next = { ...cur, ...p, updatedAt: nowTs() };
    this.records.set(taskId, next);
    this.publish(next);
    if (p.progress !== undefined) {
      this.emit(Topics.TASK_PROGRESS, { task: next });
    }
  }

  private updateStatus(taskId: string, status: TaskStatus, extra: Partial<TaskRecord> = {}) {
    this.patch(taskId, { status, ...extra });
    this.emit(Topics.TASK_STATUS, { task: this.records.get(taskId) });
  }

  private publish(task: TaskRecord) {
    this.onChange?.(task);
  }

  private emit(topic: string, payload: unknown) {
    eventBus.emit(topic, payload);
  }
}

export const taskQueue = new TaskQueue(2);
