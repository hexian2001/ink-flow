/**
 * 事件总线 / WebSocket 推送的事件类型
 */

/** 事件 topic 约定 */
export const Topics = {
  AGENT_REGISTERED: 'agent:registered',
  AGENT_STATUS: 'agent:status',
  AGENT_MESSAGE: 'agent:message',
  AGENT_LOG: 'agent:log',

  TASK_CREATED: 'task:created',
  TASK_PROGRESS: 'task:progress',
  TASK_STREAM: 'task:stream',
  TASK_STATUS: 'task:status',

  NOVEL_UPDATED: 'novel:updated',
  NOVEL_OUTLINE: 'novel:outline',
  NOVEL_CHARACTERS: 'novel:characters',
  NOVEL_CHAPTER: 'novel:chapter',

  MEMORY_INDEXED: 'memory:indexed',
  MEMORY_DRIFT: 'memory:drift',

  SYSTEM_LOG: 'system:log',
  SYSTEM_ERROR: 'system:error',
} as const;

export type Topic = (typeof Topics)[keyof typeof Topics];

/** WebSocket 推送给前端的消息结构 */
export interface WSPushMessage<T = unknown> {
  topic: Topic | string;
  ts: number;
  data: T;
}

/** SSE 推送给前端的事件结构 */
export interface SSEEvent<T = unknown> {
  id?: string;
  event?: string;
  data: T;
}
