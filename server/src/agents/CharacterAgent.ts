/**
 * CharacterAgent - 角色关系 Agent
 *
 * 根据大纲生成主要角色与关系网，输出可用于 G6 关系图谱的数据。
 */
import { BaseAgent } from './BaseAgent.js';
import { CHARACTER_PROMPT, SYSTEM_PREFIX } from '../prompts/index.js';
import { Topics } from '../types/events.js';
import { eventBus } from '../core/EventBus.js';
import { stateStore } from '../core/StateStore.js';
import { id as makeId, now as nowTs } from '../utils/id.js';
import type { Character, ChatMessage, LLMStreamEvent } from '../types/index.js';

export interface CharacterInput {
  novelId: string;
  title: string;
  genre: string;
  synopsis: string;
  outline?: any;
  stream?: boolean;
}

export interface CharacterOutput {
  characters: Array<{
    name: string;
    role: string;
    description: string;
    personality: string;
    traits: string[];
    arc: { start: string; middle: string; end: string };
  }>;
  relations: Array<{ from: string; to: string; type: string; description: string }>;
}

const RELATION_TYPES = new Set(['情感', '敌对', '同盟', '师徒']);

export class CharacterAgent extends BaseAgent {
  constructor() {
    super({
      id: 'character',
      name: 'CharacterAgent',
      nameZh: '角色关系',
      role: '主要角色设计与人物关系网构建',
      capabilities: ['character.generate', 'relation.build', 'arc.design'],
    });
  }

  protected getSystemPrompt(ctx: Record<string, unknown>): string {
    const ctxStr = JSON.stringify({
      title: ctx.title,
      genre: ctx.genre,
      synopsis: ctx.synopsis,
      outline: ctx.outline,
    }, null, 2);
    return `${SYSTEM_PREFIX.replace('{context}', ctxStr)}\n\n${CHARACTER_PROMPT}`;
  }

  async handle(input: CharacterInput, _ctx: Record<string, unknown>, signal: AbortSignal): Promise<CharacterOutput> {
    this.setStatus('busy', _ctx.taskId as string);
    this.broadcast('character:start', { novelId: input.novelId });

    const outlineText = input.outline ? JSON.stringify(input.outline, null, 2).slice(0, 2000) : '（无大纲）';
    const messages: ChatMessage[] = [
      {
        role: 'user',
        content: `请根据以下信息生成角色与关系网：
- 小说名: ${input.title}
- 流派: ${input.genre}
- 故事梗概: ${input.synopsis}
- 大纲要点: ${outlineText}

要求：
1. 设计 4-8 个主要角色
2. 角色名一旦确定，后续章节必须保持一致
3. 关系类型限定: 情感/敌对/同盟/师徒
4. 输出严格 JSON，包裹在 \`\`\`json 代码块内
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
        input,
        { temperature: 0.8, maxTokens: 1500, signal },
      );
      fullContent = result.content;
    } else {
      const result = await this.chat(messages, input, { temperature: 0.8, maxTokens: 1500, signal });
      fullContent = result.content;
    }

    const parsed = this.parseCharacters(fullContent);

    // 写入 StateStore
    const idMap = new Map<string, string>();
    for (const c of parsed.characters) {
      const char: Character = {
        id: makeId('char'),
        novelId: input.novelId,
        name: c.name,
        description: c.description,
        personality: c.personality,
        relationships: [],
        arc: c.arc,
        createdAt: nowTs(),
        updatedAt: nowTs(),
      };
      stateStore.upsertCharacter(char);
      idMap.set(c.name, char.id);
    }
    // 关系写入对应角色
    for (const rel of parsed.relations) {
      const fromId = idMap.get(rel.from);
      const toId = idMap.get(rel.to);
      if (!fromId || !toId) continue;
      const c = stateStore.getCharacter(fromId);
      if (c) {
        c.relationships.push({
          targetId: toId,
          type: RELATION_TYPES.has(rel.type) ? rel.type : '同盟',
          description: rel.description,
        });
        stateStore.upsertCharacter(c);
      }
    }

    eventBus.emit(Topics.NOVEL_CHARACTERS, { novelId: input.novelId, characters: parsed });
    this.onTaskCompleted(_ctx.task as any, true, this.tokensConsumed);
    return parsed;
  }

  parseCharacters(text: string): CharacterOutput {
    const match = text.match(/```json\s*([\s\S]+?)\s*```/);
    const jsonStr = match ? match[1] : text;
    try {
      const parsed = JSON.parse(jsonStr) as CharacterOutput;
      if (!Array.isArray(parsed.characters)) parsed.characters = [];
      if (!Array.isArray(parsed.relations)) parsed.relations = [];
      return parsed;
    } catch {
      return { characters: [], relations: [] };
    }
  }
}

export const characterAgent = new CharacterAgent();
