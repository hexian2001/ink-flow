/**
 * AgentService - Agent 列表/状态/任务查询
 */
import {
  outlineAgent,
  characterAgent,
  chapterAgent,
  memoryAgent,
  orchestratorAgent,
} from '../agents/index.js';
import { taskQueue } from '../core/TaskQueue.js';
import type { AgentId, AgentMeta, TaskRecord } from '../types/index.js';

const ALL = [outlineAgent, characterAgent, chapterAgent, memoryAgent, orchestratorAgent];

export class AgentService {
  list(): AgentMeta[] {
    return ALL.map((a) => a.meta());
  }

  get(id: AgentId): AgentMeta | undefined {
    return ALL.find((a) => a.id === id)?.meta();
  }

  getTasks(filter?: { agentId?: AgentId; novelId?: string; status?: string }): TaskRecord[] {
    return taskQueue.list(filter as any);
  }

  getTask(id: string): TaskRecord | undefined {
    return taskQueue.get(id);
  }

  cancelTask(id: string): boolean {
    return taskQueue.cancel(id);
  }

  queueStats() {
    return {
      active: taskQueue.activeCount(),
      waiting: taskQueue.waitingCount(),
      total: taskQueue.size(),
    };
  }
}

export const agentService = new AgentService();
