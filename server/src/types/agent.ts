/**
 * Agent 相关类型 - 多 Agent 编排引擎的核心类型
 */

/** Agent 唯一标识 */
export type AgentId =
  | 'outline'
  | 'character'
  | 'chapter'
  | 'memory'
  | 'orchestrator';

/** Agent 实时状态 */
export type AgentRuntimeStatus = 'idle' | 'busy' | 'paused' | 'error' | 'offline';

/** Agent 注册元信息 */
export interface AgentMeta {
  id: AgentId;
  name: string;
  nameZh: string;
  role: string;
  /** Agent 可处理的任务类型 */
  capabilities: string[];
  /** 状态 */
  status: AgentRuntimeStatus;
  /** 当前任务 */
  currentTaskId?: string;
  /** 累计完成任务数 */
  tasksCompleted: number;
  /** 累计失败任务数 */
  tasksFailed: number;
  /** 累计消耗 token 估算 */
  tokensConsumed: number;
  /** 累计耗时 ms */
  totalDurationMs: number;
  /** 最后心跳 */
  lastHeartbeat: string;
}

/** Agent 消息 - 通信总线载荷 */
export interface AgentMessage<T = unknown> {
  id: string;
  from: AgentId | 'system' | 'user';
  to: AgentId | 'broadcast' | 'system';
  topic: string;
  payload: T;
  timestamp: string;
  /** 关联任务 */
  taskId?: string;
  /** 关联小说 */
  novelId?: string;
}

/** 任务状态 */
export type TaskStatus =
  | 'queued'
  | 'running'
  | 'streaming'
  | 'succeeded'
  | 'failed'
  | 'cancelled';

/** 任务记录 */
export interface TaskRecord {
  id: string;
  type: string;
  agentId: AgentId;
  novelId?: string;
  chapterId?: string;
  status: TaskStatus;
  progress: number;
  input?: Record<string, unknown>;
  result?: unknown;
  error?: string;
  /** 流式累积内容 */
  streamedContent?: string;
  tokensEstimated: number;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
}

/** Agent 内部上下文 - LLM 调用携带 */
export interface AgentContext {
  novel?: import('./domain.js').Novel;
  characters?: import('./domain.js').Character[];
  chapters?: import('./domain.js').Chapter[];
  memorySnippets?: MemorySnippet[];
  /** 上游 Agent 输出的中间结论 */
  intermediate?: Record<string, unknown>;
  [key: string]: unknown;
}

/** 记忆检索片段 - Memory Agent 维护的 RAG 索引条目 */
export interface MemorySnippet {
  id: string;
  novelId: string;
  /** 来源: outline/character/chapter/external */
  source: 'outline' | 'character' | 'chapter' | 'note';
  /** 引用类型: character/location/item/event/fact */
  entityType: 'character' | 'location' | 'item' | 'event' | 'fact' | 'other';
  /** 实体名 */
  entityName: string;
  /** 摘要文本 */
  text: string;
  /** 关联章节 */
  chapterId?: string;
  /** 词频向量 (TF-IDF 简化为词频统计) */
  tokens: Record<string, number>;
  createdAt: string;
}

/** 设定漂移报告 */
export interface DriftReport {
  id: string;
  novelId: string;
  /** 整体健康度 0-100 */
  healthScore: number;
  /** 冲突项 */
  conflicts: DriftConflict[];
  /** OOC 评分 */
  oocScores: OOCScore[];
  /** 检索证据 */
  evidence: MemorySnippet[];
  generatedAt: string;
}

export interface DriftConflict {
  /** 冲突类型 */
  kind: 'name' | 'fact' | 'timeline' | 'relation' | 'tone';
  severity: 'low' | 'medium' | 'high';
  description: string;
  /** 涉及实体 */
  entities: string[];
  /** 建议 */
  suggestion?: string;
  evidence: Array<{ snippetId: string; quote: string }>;
}

export interface OOCScore {
  characterId: string;
  characterName: string;
  /** 0-100，越高越偏离设定 */
  score: number;
  /** 评估理由 */
  reason: string;
}

/** LLM 调用配置 */
export interface LLMCallOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

/** LLM 聊天消息 */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
}

/** LLM 流式事件 - 重新导出便于在 Agent 中使用 */
export type { LLMStreamEvent } from '../core/LLMClient.js';
