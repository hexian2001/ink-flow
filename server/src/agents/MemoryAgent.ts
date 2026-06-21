/**
 * MemoryAgent - 记忆一致性校验 + RAG 索引
 *
 * - 维护 RAG 索引（基于 TF-IDF + 余弦相似度 + 关键词命中加权）
 * - 检测设定漂移（名字/事实/时间线/关系/OOC）
 * - 接收新章节后增量索引
 * - 提供 query 接口供其他 Agent 检索
 */
import { BaseAgent } from './BaseAgent.js';
import { MEMORY_PROMPT, SYSTEM_PREFIX } from '../prompts/index.js';
import { Topics } from '../types/events.js';
import { eventBus } from '../core/EventBus.js';
import { stateStore } from '../core/StateStore.js';
import { id as makeId, now as nowTs } from '../utils/id.js';
import { tokenize, termFreq, cosineSim, extractEntities, countWords } from '../utils/text.js';
import type { Chapter, Character, ChatMessage, DriftReport, MemorySnippet } from '../types/index.js';

export interface IndexInput {
  novelId: string;
  chapterId?: string;
  content: string;
  source: 'outline' | 'character' | 'chapter' | 'note';
  /** 显式指定实体（可选） */
  entities?: Array<{ type: MemorySnippet['entityType']; name: string }>;
}

export class MemoryAgent extends BaseAgent {
  constructor() {
    super({
      id: 'memory',
      name: 'MemoryAgent',
      nameZh: '记忆一致性',
      role: 'RAG 记忆索引与设定漂移检测',
      capabilities: ['memory.index', 'memory.search', 'memory.drift.check', 'memory.ooc.score'],
    });
  }

  protected getSystemPrompt(ctx: Record<string, unknown>): string {
    const ctxStr = JSON.stringify({
      novelId: ctx.novelId,
      snippetCount: ctx.snippetCount,
      query: ctx.query,
    }, null, 2);
    return `${SYSTEM_PREFIX.replace('{context}', ctxStr)}\n\n${MEMORY_PROMPT}`;
  }

  /** 注册时索引已有数据 */
  async handle(input: IndexInput, _ctx: Record<string, unknown>, signal: AbortSignal): Promise<{ indexed: number }> {
    this.setStatus('busy', _ctx.taskId as string);
    const snippets = this.buildSnippets(input);
    for (const s of snippets) {
      stateStore.addMemory(s);
    }
    eventBus.emit(Topics.MEMORY_INDEXED, { novelId: input.novelId, count: snippets.length });
    this.broadcast('memory:indexed', { novelId: input.novelId, count: snippets.length });
    this.onTaskCompleted(_ctx.task as any, true);
    return { indexed: snippets.length };
  }

  /** 索引章节 - 公开方法 */
  indexChapter(chapter: Chapter): MemorySnippet[] {
    const snippets = this.buildSnippets({
      novelId: chapter.novelId,
      chapterId: chapter.id,
      content: chapter.content,
      source: 'chapter',
    });
    for (const s of snippets) stateStore.addMemory(s);
    return snippets;
  }

  /** 索引大纲 */
  indexOutline(novelId: string, outline: any): MemorySnippet[] {
    const text = JSON.stringify(outline, null, 2);
    const snippets = this.buildSnippets({
      novelId,
      content: text,
      source: 'outline',
    });
    for (const s of snippets) stateStore.addMemory(s);
    return snippets;
  }

  /** 索引角色 */
  indexCharacters(novelId: string, characters: Character[]): MemorySnippet[] {
    const snippets: MemorySnippet[] = [];
    for (const c of characters) {
      const text = `角色 ${c.name}（${c.role}）: ${c.description}\n性格: ${c.personality}\n弧光: 起始 ${c.arc?.start || '?'} → 终态 ${c.arc?.end || '?'}`;
      const s = this.makeSnippet(novelId, 'character', 'character', c.name, text, undefined);
      snippets.push(s);
    }
    for (const s of snippets) stateStore.addMemory(s);
    return snippets;
  }

  /** 检索 - RAG 简单实现 */
  search(novelId: string, query: string, topK = 5): MemorySnippet[] {
    const all = stateStore.listMemory(novelId);
    if (!all.length) return [];
    const qTokens = tokenize(query);
    const qTf = termFreq(qTokens);
    const scored = all.map((s) => {
      const sim = cosineSim(qTf, s.tokens);
      // 关键词命中加权
      let bonus = 0;
      for (const t of qTokens) if (s.tokens[t] !== undefined) bonus += 0.05;
      return { snippet: s, score: sim + bonus };
    });
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .filter((s) => s.score > 0.01)
      .map((s) => s.snippet);
  }

  /** 一致性校验 - 检测设定漂移 */
  async checkConsistency(novelId: string, signal?: AbortSignal): Promise<DriftReport> {
    this.setStatus('busy');
    this.broadcast('memory:check:start', { novelId });

    const chapters = stateStore.listChapters(novelId);
    const characters = stateStore.listCharacters(novelId);
    const memory = stateStore.listMemory(novelId);
    const conflicts: DriftReport['conflicts'] = [];
    const oocScores: DriftReport['oocScores'] = [];

    if (!chapters.length) {
      const report: DriftReport = {
        id: makeId('drift'),
        novelId,
        healthScore: 100,
        conflicts: [],
        oocScores: [],
        evidence: [],
        generatedAt: nowTs(),
      };
      eventBus.emit(Topics.MEMORY_DRIFT, { novelId, report });
      return report;
    }

    // 1) 名字漂移：同一含义的不同写法
    const charNameSet = new Set(characters.map((c) => c.name));
    const nameAliases = new Map<string, Set<string>>();
    for (const c of chapters) {
      // 提取可能的别名
      for (const m of c.content.matchAll(/[「『"]([\u4e00-\u9fa5]{2,4})[」』"]/g)) {
        const name = m[1];
        if (charNameSet.has(name)) continue;
        // 模糊匹配主名
        for (const main of charNameSet) {
          if (main === name) continue;
          if (name.includes(main) || main.includes(name)) {
            if (!nameAliases.has(main)) nameAliases.set(main, new Set());
            nameAliases.get(main)!.add(name);
          }
        }
      }
    }
    for (const [main, aliases] of nameAliases) {
      if (aliases.size > 0) {
        conflicts.push({
          kind: 'name',
          severity: 'medium',
          description: `角色「${main}」在文中出现别名: ${[...aliases].join('、')}`,
          entities: [main, ...aliases],
          suggestion: `统一使用「${main}」`,
          evidence: [],
        });
      }
    }

    // 2) 事实矛盾：基于记忆检索
    const recentContent = chapters.slice(-3).map((c) => c.content).join('\n');
    const evidenceSnippets = this.search(novelId, recentContent.slice(0, 500), 10);

    // 3) OOC 评分：检测近期章节是否包含违反角色性格的剧情
    for (const ch of characters) {
      let score = 0;
      const reasons: string[] = [];
      // 简单启发: 该角色出现的章节数 / 总章节数 比例太低/太高
      const charChapters = chapters.filter((c) => c.content.includes(ch.name));
      if (chapters.length >= 3 && charChapters.length === 0) {
        score += 20;
        reasons.push('主角色在近期章节完全缺席');
      }
      if (chapters.length > 5 && charChapters.length / chapters.length < 0.1) {
        score += 15;
        reasons.push('角色出场频率过低');
      }
      // 检测 OOC 标志词
      const oocMarkers = ['突然暴怒', '性情大变', '背叛所有人', '毫无理由'];
      let markerCount = 0;
      for (const marker of oocMarkers) {
        if (recentContent.includes(ch.name) && recentContent.includes(marker)) markerCount++;
      }
      if (markerCount > 0) {
        score += markerCount * 10;
        reasons.push(`出现 ${markerCount} 处可能的 OOC 标志`);
      }
      oocScores.push({
        characterId: ch.id,
        characterName: ch.name,
        score: Math.min(100, score),
        reason: reasons.join('；') || '未见明显 OOC 风险',
      });
    }

    // 4) 时间线冲突：检测已发生事件再次出现
    if (chapters.length >= 2) {
      const last = chapters[chapters.length - 1];
      const prev = chapters[chapters.length - 2];
      const lastEvents = last.content.match(/[「『"][^」』"]+[」』"]/g) || [];
      for (const ev of lastEvents) {
        if (ev.length > 6 && prev.content.includes(ev) && last.content.indexOf(ev) > prev.content.indexOf(ev)) {
          conflicts.push({
            kind: 'timeline',
            severity: 'low',
            description: `事件「${ev}」在前后章节中以相似形态出现，可能为时间线回响`,
            entities: [ev],
            evidence: [],
          });
        }
      }
    }

    // 计算整体健康度
    const severityWeight = { low: 5, medium: 15, high: 30 } as const;
    let penalty = 0;
    for (const c of conflicts) penalty += severityWeight[c.severity];
    for (const o of oocScores) penalty += Math.floor(o.score * 0.2);
    const healthScore = Math.max(0, 100 - penalty);

    const report: DriftReport = {
      id: makeId('drift'),
      novelId,
      healthScore,
      conflicts: conflicts.slice(0, 20),
      oocScores,
      evidence: evidenceSnippets.slice(0, 8),
      generatedAt: nowTs(),
    };

    this.broadcast('memory:check:done', { novelId, report });
    eventBus.emit(Topics.MEMORY_DRIFT, { novelId, report });
    this.onTaskCompleted({ id: 'inline' } as any, true);
    return report;
  }

  // ---------- 内部工具 ----------

  private buildSnippets(input: IndexInput): MemorySnippet[] {
    const out: MemorySnippet[] = [];
    const text = input.content || '';
    if (!text.trim()) return out;

    // 按段落/章节切片（每 600 字一段）
    const chunks = this.chunkText(text, 600);
    for (const chunk of chunks) {
      const entities = input.entities && input.entities.length > 0
        ? input.entities
        : this.inferEntities(chunk);
      for (const ent of entities) {
        const snippet = this.makeSnippet(
          input.novelId,
          input.source,
          ent.type,
          ent.name,
          chunk,
          input.chapterId,
        );
        out.push(snippet);
      }
    }
    return out;
  }

  private chunkText(text: string, maxLen: number): string[] {
    const chunks: string[] = [];
    let buf = '';
    for (const para of text.split(/\n\n+/)) {
      if ((buf + '\n\n' + para).length > maxLen && buf) {
        chunks.push(buf);
        buf = para;
      } else {
        buf = buf ? buf + '\n\n' + para : para;
      }
    }
    if (buf) chunks.push(buf);
    return chunks;
  }

  private inferEntities(chunk: string): Array<{ type: MemorySnippet['entityType']; name: string }> {
    const out: Array<{ type: MemorySnippet['entityType']; name: string }> = [];
    // 引号内 2-4 字
    for (const m of chunk.matchAll(/[「『"]([\u4e00-\u9fa5]{2,4})[」』"]/g)) {
      out.push({ type: 'character', name: m[1] });
    }
    // 地名/物品简单模式: "...山"/"...城"/"...剑"
    for (const m of chunk.matchAll(/[\u4e00-\u9fa5]{2,3}(山|城|门|派|谷|宫|寺|剑|刀|录|图|珠|玉|鼎|炉)/g)) {
      out.push({ type: /[山城门派谷宫寺]/.test(m[0].slice(-1)) ? 'location' : 'item', name: m[0] });
    }
    // 去重
    const seen = new Set<string>();
    return out.filter((e) => {
      const k = `${e.type}:${e.name}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 8);
  }

  private makeSnippet(
    novelId: string,
    source: MemorySnippet['source'],
    entityType: MemorySnippet['entityType'],
    entityName: string,
    text: string,
    chapterId?: string,
  ): MemorySnippet {
    return {
      id: makeId('mem'),
      novelId,
      source,
      entityType,
      entityName,
      text: text.slice(0, 600),
      chapterId,
      tokens: termFreq(tokenize(text)),
      createdAt: nowTs(),
    };
  }
}

export const memoryAgent = new MemoryAgent();
