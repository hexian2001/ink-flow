/**
 * 章节版本存储
 *
 * 章节每次重要更新（创建/重写/回滚）时，保存一份快照，便于版本回溯
 * 独立的轻量 Map 存储，不侵入 StateStore 的字段结构
 *
 * 关键能力：
 *  - 每次写入触发 snapshotVersion（按章节 ID + 版本号）
 *  - listVersions 返回该章节的所有历史版本（按版本号倒序）
 *  - getVersion 返回具体版本的快照
 *  - restoreVersion 复制历史版本到当前 chapter 字段，并 bump version
 */

import type { Chapter } from '../types/domain.js';

const nowTs = (): string => new Date().toISOString();

export interface ChapterVersionSnapshot {
  chapterId: string;
  version: number;
  title: string;
  content: string;
  status: Chapter['status'];
  wordCount: number;
  createdAt: string;
  /** 触发本次快照的原因：created/updated/restored/manual/seed */
  reason: string;
}

interface VersionStoreImpl {
  versions: Map<string, ChapterVersionSnapshot>;
  nextVersion: Map<string, number>;
  getOrInitNext(chapterId: string, currentVersion?: number): number;
  snapshot(chapter: Chapter, reason: string): ChapterVersionSnapshot;
  seedVersion(
    chapterId: string,
    version: number,
    partial: Pick<ChapterVersionSnapshot, 'title' | 'content' | 'status' | 'wordCount'> & { reason?: string },
  ): void;
  list(chapterId: string): ChapterVersionSnapshot[];
  get(chapterId: string, version: number): ChapterVersionSnapshot | undefined;
  latest(chapterId: string): ChapterVersionSnapshot | undefined;
  purge(chapterId: string): number;
  stats(): { total: number; chapters: number };
  keyOf(chapterId: string, version: number): string;
}

const store: VersionStoreImpl = {
  versions: new Map(),
  nextVersion: new Map(),

  getOrInitNext(chapterId, currentVersion) {
    if (store.nextVersion.has(chapterId)) {
      return store.nextVersion.get(chapterId)!;
    }
    const v = Math.max(1, currentVersion ?? 1);
    store.nextVersion.set(chapterId, v);
    return v;
  },

  snapshot(chapter, reason) {
    const next = store.getOrInitNext(chapter.id, chapter.version);
    const snap: ChapterVersionSnapshot = {
      chapterId: chapter.id,
      version: next,
      title: chapter.title,
      content: chapter.content,
      status: chapter.status,
      wordCount: chapter.wordCount,
      createdAt: nowTs(),
      reason,
    };
    store.versions.set(store.keyOf(chapter.id, next), snap);
    store.nextVersion.set(chapter.id, next + 1);
    return snap;
  },

  seedVersion(chapterId, version, partial) {
    const key = store.keyOf(chapterId, version);
    if (store.versions.has(key)) return;
    store.versions.set(key, {
      chapterId,
      version,
      title: partial.title,
      content: partial.content,
      status: partial.status,
      wordCount: partial.wordCount,
      createdAt: nowTs(),
      reason: partial.reason ?? 'seed',
    });
    const cur = store.nextVersion.get(chapterId) ?? version;
    if (cur <= version) store.nextVersion.set(chapterId, version + 1);
  },

  list(chapterId) {
    const out: ChapterVersionSnapshot[] = [];
    for (const v of store.versions.values()) {
      if (v.chapterId === chapterId) out.push(v);
    }
    return out.sort((a, b) => b.version - a.version);
  },

  get(chapterId, version) {
    return store.versions.get(store.keyOf(chapterId, version));
  },

  latest(chapterId) {
    const list = store.list(chapterId);
    return list[0];
  },

  purge(chapterId) {
    let n = 0;
    for (const k of Array.from(store.versions.keys())) {
      if (k.startsWith(`${chapterId}@v`)) {
        store.versions.delete(k);
        n += 1;
      }
    }
    store.nextVersion.delete(chapterId);
    return n;
  },

  stats() {
    const set = new Set<string>();
    for (const v of store.versions.values()) set.add(v.chapterId);
    return { total: store.versions.size, chapters: set.size };
  },

  keyOf(chapterId, version) {
    return `${chapterId}@v${version}`;
  },
};

export const chapterVersionStore = store;
export type { VersionStoreImpl };
