/**
 * 初始种子数据
 *
 * 启动时如果 store 为空则注入 Demo 数据；提供首屏可见内容
 * 适配 T-2 的 StateStore 字段结构（id 用 makeId('nov/char/chap/task')）
 * 章节版本通过 chapterVersionStore 单独维护
 *
 * 触发方式：被 src/index.ts 在 bootstrap() 早期 import 一次（副作用注入）
 */

import { stateStore } from '../core/StateStore.js';
import { chapterVersionStore } from './versionStore.js';
import type { AgentTask, Chapter, Character, Novel } from '../types/domain.js';
import { Topics } from '../types/events.js';
import { eventBus } from '../core/EventBus.js';

const DEMO_NOVEL_ID = 'nov_demo_jiuzhou';
const DEMO_TITLE = '九州仙侠录·青锋试炼';
const DEMO_SYNOPSIS =
  '少年林青锋自云州边陲走出，身负残缺剑骨，在修仙与王朝的夹缝中步步为营，' +
  '与同道者共赴上古剑墟，寻找师门被灭的真相。';

const DEMO_SETTINGS: Novel['settings'] = {
  style: '古典',
  perspective: '第三人称',
  targetWordCount: 1_200_000,
  extra: { world: '九州大陆', era: '末法时代', toneKeywords: ['克制', '宿命', '道义'] },
};

const DEMO_CHARACTERS: Array<Omit<Character, 'createdAt' | 'updatedAt'>> = [
  {
    id: 'char_lin',
    novelId: DEMO_NOVEL_ID,
    name: '林青锋',
    description: '云州边陲散修，身负残缺剑骨，性格沉静克制。',
    personality: '坚韧、内敛、对弱者有怜悯，对强者有傲骨。',
    relationships: [
      { targetId: 'char_su', type: '师徒', description: '幼时被苏长庚收留，授以入门剑法。' },
      { targetId: 'char_yu', type: '暧昧', description: '与余晚棠在云州相识，互有好感。' },
    ],
    arc: { start: '边陲散修，初出茅庐', middle: '接触上古剑墟，真相渐显', end: '道心自洽，开宗立派' },
  },
  {
    id: 'char_su',
    novelId: DEMO_NOVEL_ID,
    name: '苏长庚',
    description: '青云剑宗外门长老，林青锋的启蒙师父，因调查宗门秘事失踪。',
    personality: '温润如玉、思虑深远，关键时刻决断果决。',
    relationships: [{ targetId: 'char_lin', type: '师徒', description: '林青锋的师父。' }],
    arc: { start: '青云长老', middle: '失踪入魔', end: '以身殉道' },
  },
  {
    id: 'char_yu',
    novelId: DEMO_NOVEL_ID,
    name: '余晚棠',
    description: '药宗嫡传弟子，心思细腻，擅以丹道化解剑骨反噬。',
    personality: '温柔而坚韧，行事有主见。',
    relationships: [{ targetId: 'char_lin', type: '暧昧', description: '与林青锋彼此牵绊。' }],
    arc: { start: '药宗嫡传', middle: '卷入剑墟风波', end: '自立丹道' },
  },
  {
    id: 'char_zhou',
    novelId: DEMO_NOVEL_ID,
    name: '周野',
    description: '北境刀狂传人，性情豪放，与林青锋有生死之交。',
    personality: '豪爽直接，嫉恶如仇。',
    relationships: [{ targetId: 'char_lin', type: '同盟', description: '并肩作战的生死之交。' }],
    arc: { start: '北境刀客', middle: '为友断刀', end: '重铸刀道' },
  },
];

const DEMO_CHAPTERS: Array<Omit<Chapter, 'createdAt' | 'updatedAt' | 'wordCount' | 'version'> & { version: number }> = [
  {
    id: 'chap_demo_1',
    novelId: DEMO_NOVEL_ID,
    title: '第一章 云州少年',
    content:
      '云州的天，雾多。\n\n' +
      '林青锋十六岁那年的冬天格外漫长。他站在破旧的山门之前，看着最后一片枯叶被风卷进崖底。' +
      '师父苏长庚三日前下山，至今未归。' +
      '他说要去查一件事，让林青锋守山。\n\n' +
      '林青锋不太会守山。他只会练剑。',
    order: 1,
    status: 'finalized',
    version: 1,
  },
  {
    id: 'chap_demo_2',
    novelId: DEMO_NOVEL_ID,
    title: '第二章 残骨',
    content:
      '剑骨的真相，是从那一夜开始的。\n\n' +
      '苏长庚带回来半卷残简，上面的字迹已经模糊。' +
      '"你身上的剑骨，不是天生的，是被人移植进去的。" 苏长庚说。',
    order: 2,
    status: 'finalized',
    version: 1,
  },
  {
    id: 'chap_demo_3',
    novelId: DEMO_NOVEL_ID,
    title: '第三章 余晚棠',
    content: '草稿中。',
    order: 3,
    status: 'draft',
    version: 1,
  },
];

function countWords(text: string): number {
  if (!text) return 0;
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const en = (text.replace(/[\u4e00-\u9fff]/g, ' ').trim().match(/\S+/g) || []).length;
  return cjk + en;
}

function injectSeed(): void {
  const ts = new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString();
  const now = new Date().toISOString();

  // 1. 小说
  const novel: Novel = {
    id: DEMO_NOVEL_ID,
    title: DEMO_TITLE,
    genre: '仙侠',
    synopsis: DEMO_SYNOPSIS,
    settings: DEMO_SETTINGS,
    coverColor: '#C9A86A',
    createdAt: ts,
    updatedAt: now,
  };
  // 通过反射设置私有 novels Map（StateStore 没暴露 upsertNovel）
  (stateStore as any).novels.set(novel.id, novel);

  // 2. 角色
  for (const c of DEMO_CHARACTERS) {
    const ch: Character = { ...c, createdAt: ts, updatedAt: ts };
    (stateStore as any).characters.set(ch.id, ch);
  }

  // 3. 章节
  for (const c of DEMO_CHAPTERS) {
    const ch: Chapter = {
      ...c,
      wordCount: countWords(c.content),
      createdAt: ts,
      updatedAt: ts,
    };
    (stateStore as any).chapters.set(ch.id, ch);
    // 初始化版本快照
    chapterVersionStore.seedVersion(ch.id, ch.version, {
      title: ch.title,
      content: ch.content,
      status: ch.status,
      wordCount: ch.wordCount,
      reason: 'seed',
    });
  }

  // 4. Agent 任务
  const earlier = new Date(Date.now() - 1000 * 60 * 30).toISOString();
  const recent = new Date(Date.now() - 1000 * 60).toISOString();
  const tasks: AgentTask[] = [
    {
      id: 'task_seed_outline',
      type: 'outline',
      status: 'completed',
      agentId: 'outline',
      novelId: DEMO_NOVEL_ID,
      progress: 100,
      result: { summary: '已生成 24 章大纲骨架' },
      createdAt: earlier,
      updatedAt: earlier,
      finishedAt: earlier,
    },
    {
      id: 'task_seed_character',
      type: 'character',
      status: 'completed',
      agentId: 'character',
      novelId: DEMO_NOVEL_ID,
      progress: 100,
      result: { summary: '已生成 4 个核心角色卡' },
      createdAt: earlier,
      updatedAt: earlier,
      finishedAt: earlier,
    },
    {
      id: 'task_seed_chapter',
      type: 'chapter',
      status: 'running',
      agentId: 'chapter',
      novelId: DEMO_NOVEL_ID,
      chapterId: 'chap_demo_3',
      progress: 42,
      createdAt: earlier,
      updatedAt: recent,
    },
    {
      id: 'task_seed_memory',
      type: 'memory',
      status: 'pending',
      agentId: 'memory',
      novelId: DEMO_NOVEL_ID,
      progress: 0,
      createdAt: earlier,
      updatedAt: earlier,
    },
  ];
  for (const t of tasks) (stateStore as any).tasks.set(t.id, t);

  // 5. 广播一次 NOVEL_UPDATED，让前端订阅者拿到首屏数据
  eventBus.emit(Topics.NOVEL_UPDATED, { novel, type: 'seeded' });
  eventBus.emit(Topics.NOVEL_CHARACTERS, { novelId: novel.id, characters: DEMO_CHARACTERS, type: 'seeded' });
  eventBus.emit(Topics.NOVEL_CHAPTER, { novelId: novel.id, type: 'seeded' });
}

/** 模块加载即执行一次幂等注入 */
let _seeded = false;
export function seedIfEmpty(): { seeded: boolean; counts: { novels: number; chapters: number; characters: number; tasks: number; versions: number } } {
  if (_seeded) {
    return {
      seeded: false,
      counts: collectCounts(),
    };
  }
  const beforeNovels = (stateStore as any).novels.size as number;
  if (beforeNovels > 0) {
    _seeded = true;
    return { seeded: false, counts: collectCounts() };
  }
  injectSeed();
  _seeded = true;
  return { seeded: true, counts: collectCounts() };
}

function collectCounts() {
  return {
    novels: (stateStore as any).novels.size as number,
    chapters: (stateStore as any).chapters.size as number,
    characters: (stateStore as any).characters.size as number,
    tasks: (stateStore as any).tasks.size as number,
    versions: chapterVersionStore.stats().total,
  };
}

/** 测试/开发用：清空并重注 */
export function reseed(): { seeded: boolean; counts: ReturnType<typeof collectCounts> } {
  (stateStore as any).novels.clear();
  (stateStore as any).chapters.clear();
  (stateStore as any).characters.clear();
  (stateStore as any).tasks.clear();
  // versionStore 单独清空
  for (const id of Array.from((chapterVersionStore as any).versions.keys())) {
    (chapterVersionStore as any).versions.delete(id);
  }
  (chapterVersionStore as any).nextVersion.clear();
  _seeded = false;
  return seedIfEmpty();
}

// 跰发式调用点：
//   T-2 的 src/index.ts 在 bootstrap 启动时主动调用 seedIfEmpty()。
//   如果未调用，模块加载本身不会自动注入，避免与 T-2 初始化逻辑产生竟态。
export { seedIfEmpty as default, chapterVersionStore, stateStore };

