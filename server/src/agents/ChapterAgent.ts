/**
 * ChapterAgent - 章节生成 Agent
 *
 * 根据大纲的章节梗概与已有角色设定，生成章节正文。
 * 支持流式输出与 OOC 自检。
 */
import { BaseAgent } from './BaseAgent.js';
import { CHAPTER_PROMPT, SYSTEM_PREFIX } from '../prompts/index.js';
import { Topics } from '../types/events.js';
import { eventBus } from '../core/EventBus.js';
import { stateStore } from '../core/StateStore.js';
import { id as makeId, now as nowTs } from '../utils/id.js';
import { memoryAgent } from './MemoryAgent.js';
import { countWords } from '../utils/text.js';
import type { Chapter, ChatMessage, LLMStreamEvent, MemorySnippet } from '../types/index.js';

export interface ChapterInput {
  novelId: string;
  /** 大纲里的章节元信息 */
  outline: {
    title: string;
    synopsis: string;
    pov?: string;
    /** 所属卷 */
    volume?: string;
  };
  /** 目标字数（默认 2500） */
  targetWords?: number;
  /** 是否流式 */
  stream?: boolean;
  /** 历史章节摘要，用于上下文 */
  history?: Array<{ order: number; title: string; summary?: string }>;
}

export interface ChapterOutput {
  title: string;
  content: string;
  summary: string;
  keyEvents: string[];
  wordCount: number;
  oocWarnings?: string[];
}

export class ChapterAgent extends BaseAgent {
  constructor() {
    super({
      id: 'chapter',
      name: 'ChapterAgent',
      nameZh: '章节生成',
      role: '根据大纲与角色设定创作章节正文',
      capabilities: ['chapter.generate', 'chapter.rewrite', 'chapter.expand'],
    });
  }

  protected getSystemPrompt(ctx: Record<string, unknown>): string {
    const ctxStr = JSON.stringify({
      title: ctx.title,
      genre: ctx.genre,
      pov: ctx.pov,
      targetWords: ctx.targetWords,
      characters: ctx.characters,
      outline: ctx.outline,
    }, null, 2);
    return `${SYSTEM_PREFIX.replace('{context}', ctxStr)}\n\n${CHAPTER_PROMPT}`;
  }

  async handle(input: ChapterInput, _ctx: Record<string, unknown>, signal: AbortSignal): Promise<ChapterOutput> {
    this.setStatus('busy', _ctx.taskId as string);
    this.broadcast('chapter:start', { novelId: input.novelId, title: input.outline.title });

    const novel = stateStore.getNovel(input.novelId);
    const characters = stateStore.listCharacters(input.novelId);
    const chapters = stateStore.listChapters(input.novelId);

    // 检索相关记忆片段
    const query = `${input.outline.title} ${input.outline.synopsis}`;
    const memorySnippets: MemorySnippet[] = memoryAgent.search(input.novelId, query, 5);

    // 历史摘要（取最近 3 章）
    const history = (input.history || chapters.slice(-3).map((c) => ({
      order: c.order,
      title: c.title,
      summary: c.content.slice(0, 200),
    })));

    const messages: ChatMessage[] = [
      {
        role: 'user',
        content: this.buildPrompt(input, novel, characters, history, memorySnippets),
      },
    ];

    const target = input.targetWords || 1500;
    const maxTokens = Math.max(1500, Math.min(3000, Math.ceil(target * 2)));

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
        { title: novel?.title, genre: novel?.genre, pov: input.outline.pov, targetWords: target, characters, outline: input.outline },
        { temperature: 0.9, maxTokens, signal },
      );
      fullContent = result.content;
    } else {
      const result = await this.chat(messages, input, { temperature: 0.9, maxTokens, signal });
      fullContent = result.content;
    }

    const parsed = this.parseChapter(fullContent, input.outline.title);
    const oocWarnings = this.basicOOCCheck(parsed.content, characters.map((c) => c.name));

    // 写入 StateStore（创建或更新章节）
    const existing = chapters.find((c) => c.title === input.outline.title);
    let chapter: Chapter;
    if (existing) {
      chapter = stateStore.updateChapter(existing.id, {
        content: parsed.content,
        status: 'reviewing',
      })!;
    } else {
      chapter = stateStore.createChapter({
        novelId: input.novelId,
        title: parsed.title,
        content: parsed.content,
        status: 'reviewing',
        wordCount: parsed.wordCount,
      });
    }

    // 索引到记忆
    memoryAgent.indexChapter(chapter);

    eventBus.emit(Topics.NOVEL_CHAPTER, { novelId: input.novelId, chapter });
    this.broadcast('chapter:done', { novelId: input.novelId, chapterId: chapter.id, oocWarnings });
    this.onTaskCompleted(_ctx.task as any, true, this.tokensConsumed);
    return { ...parsed, oocWarnings };
  }

  private buildPrompt(
    input: ChapterInput,
    novel: any,
    characters: any[],
    history: any[],
    memory: MemorySnippet[],
  ): string {
    const historyText = history.length
      ? history.map((h) => `第 ${h.order} 章《${h.title}》: ${h.summary || ''}`).join('\n')
      : '（这是开篇章节）';
    const charText = characters.length
      ? characters.map((c) => `- ${c.name}（${c.role}）: ${c.personality} | 弧光: 起始 ${c.arc?.start || '?'} → 终态 ${c.arc?.end || '?'}`).join('\n')
      : '（暂无角色）';
    const memoryText = memory.length
      ? memory.map((m) => `- [${m.entityType}:${m.entityName}] ${m.text}`).join('\n')
      : '（无相关记忆）';

    return `请创作以下章节：
- 小说: ${novel?.title || ''}（${novel?.genre || ''}）
- 章名: ${input.outline.title}
- 梗概: ${input.outline.synopsis}
- POV: ${input.outline.pov || '未指定，可自由选择'}
- 目标字数: ${input.targetWords || 2500}

# 角色一览
${charText}

# 记忆片段（请保持一致）
${memoryText}

# 前序章节
${historyText}

# 要求
1. 字数 ${input.targetWords || 2500} 上下
2. 严格使用上述角色名/地名
3. 文风匹配 "${novel?.genre || '古典'}" 流派
4. 输出 \`\`\`json 格式: { "title", "content", "summary", "keyEvents" }
5. 章节结尾留悬念/转折
`;
  }

  parseChapter(text: string, defaultTitle: string): ChapterOutput {
    const match = text.match(/```json\s*([\s\S]+?)\s*```/) || text.match(/```\s*([\s\S]+?)\s*```/);
    const jsonStr = match ? match[1] : text;
    let parsed: any;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      // 兜底: 把整段当作正文
      parsed = { title: defaultTitle, content: text.trim(), summary: '', keyEvents: [] };
    }
    return {
      title: parsed.title || defaultTitle,
      content: parsed.content || '',
      summary: parsed.summary || '',
      keyEvents: Array.isArray(parsed.keyEvents) ? parsed.keyEvents : [],
      wordCount: countWords(parsed.content || ''),
    };
  }

  /** 基础 OOC 检查：检测是否使用了大纲外的角色名 */
  basicOOCCheck(content: string, knownNames: string[]): string[] {
    const warnings: string[] = [];
    // 简单的全角/半角中文字符名抽取
    const candidateNames = new Set<string>();
    for (const m of content.matchAll(/[「『"]([\u4e00-\u9fa5]{2,4})[」』"]/g)) candidateNames.add(m[1]);
    for (const m of content.matchAll(/(^|[^A-Za-z\u4e00-\u9fa5])([\u4e00-\u9fa5]{2,3})(?=[，。！？\s])/g)) candidateNames.add(m[2]);
    for (const n of candidateNames) {
      if (!knownNames.includes(n) && knownNames.length > 0) {
        // 忽略一些常见词
        if (!['掌门', '师父', '师妹', '师兄', '弟子', '大人', '公子', '姑娘', '老者', '青年', '中年人', '少年', '少女'].includes(n)) {
          warnings.push(`可能引入新角色: ${n}`);
        }
      }
    }
    return warnings.slice(0, 5);
  }
}

export const chapterAgent = new ChapterAgent();
