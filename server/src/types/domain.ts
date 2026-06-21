/**
 * 领域类型定义
 * 集中维护 API 数据契约类型，避免循环依赖
 */

/** 小说 */
export interface Novel {
  id: string;
  title: string;
  genre: string;
  synopsis: string;
  settings: NovelSettings;
  coverColor?: string;
  createdAt: string;
  updatedAt: string;
}

/** 小说设定（流派/风格/笔法等可扩展键值） */
export interface NovelSettings {
  /** 写作风格：古典/现代/轻小说/史诗 */
  style: string;
  /** 视角：第一人称/第三人称/全知 */
  perspective: string;
  /** 目标字数 */
  targetWordCount: number;
  /** 任意扩展字段 */
  extra?: Record<string, unknown>;
}

/** 章节 */
export interface Chapter {
  id: string;
  novelId: string;
  title: string;
  content: string;
  /** 章节排序，从 1 开始 */
  order: number;
  /** 版本号，每次重写递增 */
  version: number;
  status: ChapterStatus;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}

export type ChapterStatus = 'draft' | 'generating' | 'reviewing' | 'finalized';

/** 角色 */
export interface Character {
  id: string;
  novelId: string;
  name: string;
  /** 角色类型: protagonist/antagonist/mentor/sidekick/foil */
  role?: string;
  description: string;
  personality: string;
  /** 关系网 */
  relationships: CharacterRelation[];
  /** 角色在故事中的弧光：起始/中间/终态 */
  arc?: {
    start?: string;
    middle?: string;
    end?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CharacterRelation {
  /** 关系对方角色 ID */
  targetId: string;
  /** 关系类型：师徒/敌对/亲缘/暧昧等 */
  type: string;
  /** 关系描述 */
  description: string;
}

/** 小说文档（世界观/大纲/架构/角色文档等） */
export type DocumentType = 'worldview' | 'outline' | 'architecture' | 'character' | 'timeline' | 'note';

export interface NovelDocument {
  id: string;
  novelId: string;
  type: DocumentType;
  title: string;
  content: string;
  /** 排序权重 */
  order: number;
  /** 版本号 */
  version: number;
  /** 元数据：如世界观包含哪些子项 */
  meta?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/** Agent 任务 */
export interface AgentTask {
  id: string;
  type: AgentTaskType;
  status: AgentTaskStatus;
  /** 执行该任务的 Agent 标识 */
  agentId: string;
  /** 所属小说 */
  novelId?: string;
  /** 关联章节（可选） */
  chapterId?: string;
  /** 输入参数 */
  input?: Record<string, unknown>;
  /** 任务结果 */
  result?: unknown;
  /** 进度 0-100 */
  progress: number;
  /** 错误信息 */
  error?: string;
  createdAt: string;
  updatedAt: string;
  finishedAt?: string;
}

export type AgentTaskType =
  | 'outline'
  | 'character'
  | 'chapter'
  | 'memory'
  | 'consistency'
  | 'rewrite';

export type AgentTaskStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

/** Agent 实时状态（WebSocket 推送） */
export interface AgentStatus {
  agentId: string;
  status: 'idle' | 'busy' | 'offline' | 'error';
  currentTaskId?: string;
  /** 最近一次心跳 */
  lastHeartbeat: string;
  metrics?: {
    tasksCompleted: number;
    avgDurationMs: number;
  };
}

/** 生成片段（流式） */
export interface GenerationChunk {
  taskId: string;
  chapterId?: string;
  /** 增量文本片段 */
  delta: string;
  /** 累计 token 估算 */
  tokenCount: number;
  done: boolean;
}
