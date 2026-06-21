/**
 * ProjectService - 小说项目业务层
 */
import { stateStore } from '../core/StateStore.js';
import { eventBus } from '../core/EventBus.js';
import { Topics } from '../types/events.js';
import { id as makeId, now as nowTs } from '../utils/id.js';
import type { Novel, Chapter, Character, NovelDocument } from '../types/index.js';
import { memoryAgent } from '../agents/MemoryAgent.js';

export class ProjectService {
  list() {
    return stateStore.listNovels();
  }

  get(id: string) {
    return stateStore.getNovel(id);
  }

  getDetail(id: string) {
    const novel = stateStore.getNovel(id);
    if (!novel) return undefined;
    return {
      ...novel,
      chapters: stateStore.listChapters(id),
      characters: stateStore.listCharacters(id),
      memoryCount: stateStore.listMemory(id).length,
    };
  }

  create(input: Partial<Novel> & { title: string }) {
    const novel = stateStore.createNovel(input);
    eventBus.emit(Topics.NOVEL_UPDATED, { novel, type: 'created' });
    return novel;
  }

  update(id: string, patch: Partial<Novel>) {
    const novel = stateStore.updateNovel(id, patch);
    if (novel) eventBus.emit(Topics.NOVEL_UPDATED, { novel, type: 'updated' });
    return novel;
  }

  delete(id: string) {
    const ok = stateStore.deleteNovel(id);
    if (ok) eventBus.emit(Topics.NOVEL_UPDATED, { novelId: id, type: 'deleted' });
    return ok;
  }

  // -------- Chapters --------
  listChapters(novelId: string) {
    return stateStore.listChapters(novelId);
  }

  getChapter(id: string) {
    return stateStore.getChapter(id);
  }

  createChapter(input: Partial<Chapter> & { novelId: string; title: string }) {
    const chapter = stateStore.createChapter(input);
    eventBus.emit(Topics.NOVEL_CHAPTER, { novelId: chapter.novelId, chapter, type: 'created' });
    return chapter;
  }

  updateChapter(id: string, patch: Partial<Chapter>) {
    const chapter = stateStore.updateChapter(id, patch);
    if (chapter) {
      eventBus.emit(Topics.NOVEL_CHAPTER, { novelId: chapter.novelId, chapter, type: 'updated' });
      memoryAgent.indexChapter(chapter);
    }
    return chapter;
  }

  deleteChapter(id: string) {
    const ch = stateStore.getChapter(id);
    const ok = stateStore.deleteChapter(id);
    if (ok && ch) eventBus.emit(Topics.NOVEL_CHAPTER, { novelId: ch.novelId, chapterId: id, type: 'deleted' });
    return ok;
  }

  reorderChapters(novelId: string, chapterIds: string[]) {
    return stateStore.reorderChapters(novelId, chapterIds);
  }

  // -------- Characters --------
  listCharacters(novelId: string) {
    return stateStore.listCharacters(novelId);
  }

  getCharacter(id: string) {
    return stateStore.getCharacter(id);
  }

  upsertCharacter(input: Character) {
    const ch = stateStore.upsertCharacter(input);
    if (ch) {
      memoryAgent.indexCharacters(ch.novelId, [ch]);
      eventBus.emit(Topics.NOVEL_CHARACTERS, { novelId: ch.novelId, characters: [ch], type: 'upserted' });
    }
    return ch;
  }

  deleteCharacter(id: string) {
    return stateStore.deleteCharacter(id);
  }

  // -------- Documents --------
  listDocuments(novelId: string) {
    return stateStore.listDocuments(novelId);
  }
  getDocument(id: string) {
    return stateStore.getDocument(id);
  }
  createDocument(input: Partial<NovelDocument> & { novelId: string; type: NovelDocument['type']; title: string }) {
    const doc = stateStore.createDocument(input);
    eventBus.emit(Topics.NOVEL_UPDATED, { novelId: input.novelId, type: 'document_created' });
    return doc;
  }
  updateDocument(id: string, patch: Partial<NovelDocument>) {
    const doc = stateStore.updateDocument(id, patch);
    if (doc) eventBus.emit(Topics.NOVEL_UPDATED, { novelId: doc.novelId, type: 'document_updated' });
    return doc;
  }
  deleteDocument(id: string) {
    const doc = stateStore.getDocument(id);
    const ok = stateStore.deleteDocument(id);
    if (ok && doc) eventBus.emit(Topics.NOVEL_UPDATED, { novelId: doc.novelId, type: 'document_deleted' });
    return ok;
  }
}

export const projectService = new ProjectService();
