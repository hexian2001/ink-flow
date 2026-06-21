/**
 * MemoryService - 记忆检索 / 一致性校验业务层
 */
import { memoryAgent } from '../agents/MemoryAgent.js';
import { stateStore } from '../core/StateStore.js';
import { eventBus } from '../core/EventBus.js';
import { Topics } from '../types/events.js';
import type { MemorySnippet, DriftReport } from '../types/index.js';

export class MemoryService {
  search(novelId: string, query: string, topK = 5): MemorySnippet[] {
    return memoryAgent.search(novelId, query, topK);
  }

  list(novelId: string): MemorySnippet[] {
    return stateStore.listMemory(novelId);
  }

  async check(novelId: string): Promise<DriftReport> {
    return memoryAgent.checkConsistency(novelId);
  }

  indexContent(input: { novelId: string; chapterId?: string; content: string; source: 'outline' | 'character' | 'chapter' | 'note' }) {
    return memoryAgent.handle(input, { task: { id: 'inline' } } as any, new AbortController().signal);
  }

  clear(novelId: string) {
    stateStore.clearMemory(novelId);
    eventBus.emit(Topics.MEMORY_INDEXED, { novelId, cleared: true });
  }
}

export const memoryService = new MemoryService();
