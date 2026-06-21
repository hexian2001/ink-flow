/**
 * StateStore - 内存状态仓库
 *
 * 存储所有项目数据：小说 / 章节 / 角色 / 任务 / 记忆
 * 提供简单的 CRUD + 内存持久化
 * 实际项目可以替换为 SQLite，但骨架阶段内存版即可
 */
import type { Novel, Chapter, Character, AgentTask, NovelDocument } from '../types/domain.js';
import type { MemorySnippet } from '../types/agent.js';
import { id as makeId, now as nowTs } from '../utils/id.js';

export class StateStore {
  private novels = new Map<string, Novel>();
  private chapters = new Map<string, Chapter>();
  private characters = new Map<string, Character>();
  private tasks = new Map<string, AgentTask>();
  private documents = new Map<string, NovelDocument>();
  private memory: MemorySnippet[] = [];

  // ---------- Novel ----------
  listNovels(): Novel[] {
    return [...this.novels.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  getNovel(id: string): Novel | undefined {
    return this.novels.get(id);
  }
  createNovel(input: Partial<Novel> & { title: string }): Novel {
    const now = nowTs();
    const novel: Novel = {
      id: makeId('nov'),
      title: input.title,
      genre: input.genre || '未分类',
      synopsis: input.synopsis || '',
      settings: input.settings || {
        style: '古典',
        perspective: '第三人称',
        targetWordCount: 100000,
      },
      coverColor: input.coverColor,
      createdAt: now,
      updatedAt: now,
    };
    this.novels.set(novel.id, novel);
    return novel;
  }
  updateNovel(id: string, patch: Partial<Novel>): Novel | undefined {
    const cur = this.novels.get(id);
    if (!cur) return undefined;
    const next = { ...cur, ...patch, id, updatedAt: nowTs() };
    this.novels.set(id, next);
    return next;
  }
  deleteNovel(id: string): boolean {
    // 同时清理关联章节和角色
    for (const c of [...this.chapters.values()]) if (c.novelId === id) this.chapters.delete(c.id);
    for (const c of [...this.characters.values()]) if (c.novelId === id) this.characters.delete(c.id);
    this.memory = this.memory.filter((m) => m.novelId !== id);
    return this.novels.delete(id);
  }

  // ---------- Chapter ----------
  listChapters(novelId: string): Chapter[] {
    return [...this.chapters.values()]
      .filter((c) => c.novelId === novelId)
      .sort((a, b) => a.order - b.order);
  }
  getChapter(id: string): Chapter | undefined {
    return this.chapters.get(id);
  }
  createChapter(input: Partial<Chapter> & { novelId: string; title: string }): Chapter {
    const now = nowTs();
    const order = input.order ?? this.nextChapterOrder(input.novelId);
    const chapter: Chapter = {
      id: makeId('chap'),
      novelId: input.novelId,
      title: input.title,
      content: input.content || '',
      order,
      version: 1,
      status: input.status || 'draft',
      wordCount: input.content?.length || 0,
      createdAt: now,
      updatedAt: now,
    };
    this.chapters.set(chapter.id, chapter);
    return chapter;
  }
  updateChapter(id: string, patch: Partial<Chapter>): Chapter | undefined {
    const cur = this.chapters.get(id);
    if (!cur) return undefined;
    const next: Chapter = { ...cur, ...patch, id, updatedAt: nowTs() };
    if (patch.content !== undefined) {
      next.wordCount = patch.content.length;
      if (patch.content !== cur.content) {
        next.version = (cur.version || 1) + 1;
      }
    }
    this.chapters.set(id, next);
    return next;
  }
  deleteChapter(id: string): boolean {
    return this.chapters.delete(id);
  }
  reorderChapters(novelId: string, ids: string[]): Chapter[] {
    ids.forEach((id, idx) => {
      const c = this.chapters.get(id);
      if (c && c.novelId === novelId) {
        this.chapters.set(id, { ...c, order: idx + 1, updatedAt: nowTs() });
      }
    });
    return this.listChapters(novelId);
  }
  private nextChapterOrder(novelId: string): number {
    return this.listChapters(novelId).length + 1;
  }

  // ---------- Character ----------
  listCharacters(novelId: string): Character[] {
    return [...this.characters.values()].filter((c) => c.novelId === novelId);
  }
  getCharacter(id: string): Character | undefined {
    return this.characters.get(id);
  }
  upsertCharacter(input: Character): Character {
    this.characters.set(input.id, { ...input, updatedAt: nowTs() });
    return this.characters.get(input.id)!;
  }
  deleteCharacter(id: string): boolean {
    return this.characters.delete(id);
  }

  // ---------- Document ----------
  listDocuments(novelId: string): NovelDocument[] {
    return [...this.documents.values()]
      .filter((d) => d.novelId === novelId)
      .sort((a, b) => a.order - b.order);
  }
  getDocument(id: string): NovelDocument | undefined {
    return this.documents.get(id);
  }
  createDocument(input: Partial<NovelDocument> & { novelId: string; type: NovelDocument['type']; title: string }): NovelDocument {
    const now = nowTs();
    const order = input.order ?? this.listDocuments(input.novelId).length + 1;
    const doc: NovelDocument = {
      id: makeId('doc'),
      novelId: input.novelId,
      type: input.type,
      title: input.title,
      content: input.content || '',
      order,
      version: 1,
      meta: input.meta,
      createdAt: now,
      updatedAt: now,
    };
    this.documents.set(doc.id, doc);
    return doc;
  }
  updateDocument(id: string, patch: Partial<NovelDocument>): NovelDocument | undefined {
    const cur = this.documents.get(id);
    if (!cur) return undefined;
    const next: NovelDocument = { ...cur, ...patch, id, updatedAt: nowTs() };
    if (patch.content !== undefined && patch.content !== cur.content) {
      next.version = (cur.version || 1) + 1;
    }
    this.documents.set(id, next);
    return next;
  }
  deleteDocument(id: string): boolean {
    return this.documents.delete(id);
  }
  reorderDocuments(novelId: string, ids: string[]): NovelDocument[] {
    ids.forEach((id, idx) => {
      const d = this.documents.get(id);
      if (d && d.novelId === novelId) {
        this.documents.set(id, { ...d, order: idx + 1, updatedAt: nowTs() });
      }
    });
    return this.listDocuments(novelId);
  }

  // ---------- Task ----------
  upsertTask(t: AgentTask): void {
    this.tasks.set(t.id, t);
  }
  getTask(id: string): AgentTask | undefined {
    return this.tasks.get(id);
  }
  listTasks(novelId?: string): AgentTask[] {
    const all = [...this.tasks.values()];
    return novelId ? all.filter((t) => t.novelId === novelId) : all;
  }

  // ---------- Memory ----------
  addMemory(snippet: MemorySnippet): void {
    this.memory.push(snippet);
    // 简单防膨胀: 单小说最多 5000 条
    const perNovel = this.memory.filter((m) => m.novelId === snippet.novelId);
    if (perNovel.length > 5000) {
      const overflow = perNovel.length - 5000;
      this.memory = this.memory.filter((m) => m.novelId !== snippet.novelId).concat(
        this.memory.filter((m) => m.novelId === snippet.novelId).slice(overflow),
      );
    }
  }
  listMemory(novelId: string): MemorySnippet[] {
    return this.memory.filter((m) => m.novelId === novelId);
  }
  clearMemory(novelId: string): void {
    this.memory = this.memory.filter((m) => m.novelId !== novelId);
  }
}

export const stateStore = new StateStore();
