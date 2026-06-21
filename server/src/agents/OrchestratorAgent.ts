/**
 * OrchestratorAgent - 调度编排 Agent
 *
 * 负责：
 *  - 接收前端的"开始创作"指令
 *  - 编排任务执行顺序：Outline → Character → Chapter → Memory check
 *  - 串行/并行子任务调度
 *  - 全局状态汇总
 *
 * 这是唯一"主动"调度的 Agent，其他 Agent 都是被动执行。
 */
import { BaseAgent } from './BaseAgent.js';
import { ORCHESTRATOR_PROMPT, SYSTEM_PREFIX } from '../prompts/index.js';
import { Topics } from '../types/events.js';
import { eventBus } from '../core/EventBus.js';
import { taskQueue } from '../core/TaskQueue.js';
import { stateStore } from '../core/StateStore.js';
import { outlineAgent, OutlineInput, OutlineOutput } from './OutlineAgent.js';
import { characterAgent, CharacterInput, CharacterOutput } from './CharacterAgent.js';
import { chapterAgent, ChapterInput, ChapterOutput } from './ChapterAgent.js';
import { memoryAgent, IndexInput } from './MemoryAgent.js';
import { id as makeId, now as nowTs } from '../utils/id.js';
import type { AgentId, ChatMessage } from '../types/index.js';

export interface OrchestrationRequest {
  novelId: string;
  /** 编排模式: full=大纲→角色→章节, partial=只跑指定步骤 */
  mode: 'full' | 'outline' | 'character' | 'chapter' | 'check';
  /** 章节目标索引（仅 chapter 模式） */
  chapterIndex?: number;
  /** 是否流式 */
  stream?: boolean;
}

export interface OrchestrationResult {
  novelId: string;
  mode: OrchestrationRequest['mode'];
  outline?: OutlineOutput;
  characters?: CharacterOutput;
  chapter?: ChapterOutput;
  driftHealth?: number;
  taskIds: string[];
  startedAt: string;
  finishedAt: string;
}

export class OrchestratorAgent extends BaseAgent {
  constructor() {
    super({
      id: 'orchestrator',
      name: 'OrchestratorAgent',
      nameZh: '调度编排',
      role: '协调其他 Agent 完成多阶段创作',
      capabilities: ['orchestrate.full', 'orchestrate.partial', 'flow.control'],
    });
  }

  protected getSystemPrompt(ctx: Record<string, unknown>): string {
    const ctxStr = JSON.stringify({
      novelId: ctx.novelId,
      mode: ctx.mode,
      chapterIndex: ctx.chapterIndex,
    }, null, 2);
    return `${SYSTEM_PREFIX.replace('{context}', ctxStr)}\n\n${ORCHESTRATOR_PROMPT}`;
  }

  async handle(
    input: OrchestrationRequest,
    _ctx: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<OrchestrationResult> {
    this.setStatus('busy', _ctx.taskId as string);
    const startedAt = nowTs();
    const taskIds: string[] = [];
    const novel = stateStore.getNovel(input.novelId);
    if (!novel) throw new Error(`Novel not found: ${input.novelId}`);

    this.broadcast('orchestrator:start', { novelId: input.novelId, mode: input.mode });

    let outline: OutlineOutput | undefined;
    let characters: CharacterOutput | undefined;
    let chapter: ChapterOutput | undefined;
    let driftHealth: number | undefined;

    const enqueue = <T>(
      agentId: AgentId,
      type: string,
      payload: any,
    ): Promise<T> => {
      return new Promise<T>((resolve, reject) => {
        const task = taskQueue.enqueue({
          type,
          agentId,
          novelId: input.novelId,
          input: payload,
          run: async ({ task: t, signal: s, update }) => {
            try {
              const agent = this.getAgent(agentId);
              (agent as any).setStatus('busy', t.id);
              update({ status: 'running', progress: 10 });
              const result = await (agent as any).handle(payload, { task: t, signal: s }, s);
              update({ status: 'succeeded', progress: 100, result });
              resolve(result);
            } catch (err) {
              update({ status: 'failed', error: (err as Error).message });
              reject(err);
            }
          },
        });
        taskIds.push(task.id);
      });
    };

    if (signal.aborted) throw new Error('aborted');

    if (input.mode === 'full' || input.mode === 'outline') {
      const outlineInput: OutlineInput = {
        title: novel.title,
        genre: novel.genre,
        synopsis: novel.synopsis,
        targetWordCount: novel.settings.targetWordCount,
        stream: input.stream,
      };
      outline = await enqueue<OutlineOutput>('outline', 'outline', outlineInput);
      // 索引到 memory
      memoryAgent.indexOutline(input.novelId, outline);
      // 通知 character agent 大纲已就绪
      this.sendMessage('character', 'outline:ready', { novelId: input.novelId, outline });
    }

    if (signal.aborted) throw new Error('aborted');

    if (input.mode === 'full' || input.mode === 'character') {
      const charInput: CharacterInput = {
        novelId: input.novelId,
        title: novel.title,
        genre: novel.genre,
        synopsis: novel.synopsis,
        outline,
        stream: input.stream,
      };
      characters = await enqueue<CharacterOutput>('character', 'character', charInput);
      const charRecords = stateStore.listCharacters(input.novelId);
      memoryAgent.indexCharacters(input.novelId, charRecords);
    }

    if (input.mode === 'full' || input.mode === 'chapter') {
      // 找到目标章节的大纲
      if (!outline) {
        // 尝试用现有大纲
        const outlineSnippets = stateStore.listMemory(input.novelId).filter((m) => m.source === 'outline');
        if (!outlineSnippets.length) {
          throw new Error('Outline required before generating chapter');
        }
      }
      const allChapters = outline?.volumes?.flatMap((v) => v.chapters.map((c) => ({ ...c, volume: v.title }))) || [];
      const idx = input.chapterIndex ?? 0;
      const target = allChapters[idx];
      if (!target) {
        throw new Error(`Chapter outline not found at index ${idx}`);
      }
      const chapterInput: ChapterInput = {
        novelId: input.novelId,
        outline: {
          title: target.title,
          synopsis: target.synopsis,
          pov: target.pov,
          volume: target.volume,
        },
        stream: input.stream,
        targetWords: 1200,
      };
      chapter = await enqueue<ChapterOutput>('chapter', 'chapter', chapterInput);
    }

    if (input.mode === 'full' || input.mode === 'check') {
      const drift = await memoryAgent.checkConsistency(input.novelId, signal);
      driftHealth = drift.healthScore;
    }

    const finishedAt = nowTs();
    const result: OrchestrationResult = {
      novelId: input.novelId,
      mode: input.mode,
      outline,
      characters,
      chapter,
      driftHealth,
      taskIds,
      startedAt,
      finishedAt,
    };

    this.broadcast('orchestrator:done', result);
    this.onTaskCompleted(_ctx.task as any, true);
    return result;
  }

  /** 单独调用 - 用于事件总线驱动 */
  async runOrchestration(novelId: string, mode: OrchestrationRequest['mode'] = 'full'): Promise<OrchestrationResult> {
    return this.handle({ novelId, mode, stream: true }, { task: { id: 'inline' } } as any, new AbortController().signal);
  }

  /** 内部: 通过 agentId 拿 agent 实例 */
  private getAgent(id: AgentId): BaseAgent {
    switch (id) {
      case 'outline': return outlineAgent;
      case 'character': return characterAgent;
      case 'chapter': return chapterAgent;
      case 'memory': return memoryAgent;
      default: throw new Error(`Unknown agent: ${id}`);
    }
  }
}

export const orchestratorAgent = new OrchestratorAgent();
