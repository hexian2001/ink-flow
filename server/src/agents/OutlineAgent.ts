/**
 * OutlineAgent - 大纲世界观 Agent
 *
 * 根据用户的题材/流派/目标字数，生成完整的世界观和分卷大纲。
 * 输出结构化 JSON，供下游 CharacterAgent / ChapterAgent 使用。
 */
import { BaseAgent } from './BaseAgent.js';
import { ORCHESTRATOR_PROMPT, OUTLINE_PROMPT, SYSTEM_PREFIX } from '../prompts/index.js';
import { Topics } from '../types/events.js';
import { taskQueue } from '../core/TaskQueue.js';
import { stateStore } from '../core/StateStore.js';
import { llmClient } from '../core/LLMClient.js';
import { eventBus } from '../core/EventBus.js';
import { id as makeId } from '../utils/id.js';
import type { ChatMessage, LLMStreamEvent } from '../types/index.js';

export interface OutlineInput {
  title: string;
  genre: string;
  synopsis: string;
  targetWordCount: number;
  /** 是否流式 */
  stream?: boolean;
}

export interface VolumeOutline {
  title: string;
  summary: string;
  keyBeats: string[];
  chapters: Array<{
    order: number;
    title: string;
    synopsis: string;
    pov?: string;
  }>;
}

export interface OutlineOutput {
  premise: string;
  world: {
    era: string;
    location: string;
    rules: string[];
    tone: string;
  };
  volumes: VolumeOutline[];
}

export class OutlineAgent extends BaseAgent {
  constructor() {
    super({
      id: 'outline',
      name: 'OutlineAgent',
      nameZh: '大纲世界观',
      role: '世界观构建与分卷大纲设计',
      capabilities: ['outline.generate', 'world.build', 'volume.decompose'],
    });
  }

  protected getSystemPrompt(ctx: Record<string, unknown>): string {
    const ctxStr = JSON.stringify({
      title: ctx.title,
      genre: ctx.genre,
      synopsis: ctx.synopsis,
      targetWordCount: ctx.targetWordCount,
    }, null, 2);
    return `${SYSTEM_PREFIX.replace('{context}', ctxStr)}\n\n${OUTLINE_PROMPT}`;
  }

  async handle(input: OutlineInput, _ctx: Record<string, unknown>, signal: AbortSignal): Promise<OutlineOutput> {
    this.setStatus('busy', _ctx.taskId as string);
    this.broadcast('outline:start', { title: input.title, genre: input.genre });
    eventBus.emit(Topics.AGENT_LOG, { agent: this.id, kind: 'start', ts: Date.now(), meta: { title: input.title } });

    const messages: ChatMessage[] = [
      {
        role: 'user',
        content: `请根据以下信息生成完整的世界观与分卷大纲：
- 小说名: ${input.title}
- 流派: ${input.genre}
- 故事梗概: ${input.synopsis}
- 目标字数: ${input.targetWordCount}

要求：
1. 输出 3-5 卷结构，每卷 8-12 章
2. 关键节点明确
3. 输出严格 JSON 格式，包裹在 \`\`\`json 代码块内
`,
      },
    ];

    let fullContent = '';
    if (input.stream) {
      const result = await this.streamChat(
        messages,
        (e: LLMStreamEvent) => {
          if (!e.done && e.delta) {
            fullContent += e.delta;
            eventBus.emit(Topics.TASK_STREAM, { task: _ctx.task, delta: e.delta, tokens: e.tokens });
          }
        },
        { title: input.title, genre: input.genre, synopsis: input.synopsis, targetWordCount: input.targetWordCount },
        { temperature: 0.85, maxTokens: 2000, signal },
      );
      fullContent = result.content;
    } else {
      const result = await this.chat(messages, input, { temperature: 0.85, maxTokens: 2000, signal });
      fullContent = result.content;
    }

    const outline = this.parseOutline(fullContent);
    this.broadcast('outline:done', { outline });
    eventBus.emit(Topics.NOVEL_OUTLINE, { novelId: input.title, outline });
    this.onTaskCompleted(_ctx.task as any, true, this.tokensConsumed);
    return outline;
  }

  /** 解析 LLM 输出中的 JSON 代码块 */
  parseOutline(text: string): OutlineOutput {
    // 尝试提取 ```json ... ``` 块
    const match = text.match(/```json\s*([\s\S]+?)\s*```/);
    const jsonStr = match ? match[1] : text;
    try {
      const parsed = JSON.parse(jsonStr) as OutlineOutput;
      // 兜底
      if (!parsed.premise) parsed.premise = '';
      if (!parsed.world) parsed.world = { era: '', location: '', rules: [], tone: '' };
      if (!Array.isArray(parsed.volumes)) parsed.volumes = [];
      return parsed;
    } catch (err) {
      // 容错: 用一个简单结构返回
      return {
        premise: text.slice(0, 200),
        world: { era: '', location: '', rules: [], tone: '' },
        volumes: [],
      };
    }
  }
}

export const outlineAgent = new OutlineAgent();
