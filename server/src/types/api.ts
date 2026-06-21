/**
 * API 请求/响应包装与错误码定义
 */

/** 统一 API 响应 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  requestId?: string;
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

/** API 错误码 */
export const ErrorCodes = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  INVALID_STATE: 'INVALID_STATE',
  INTERNAL: 'INTERNAL_ERROR',
  UPSTREAM_ERROR: 'UPSTREAM_ERROR',
} as const;

export type ErrorCode = typeof ErrorCodes[keyof typeof ErrorCodes];

/** 分页参数 */
export interface PaginationParams {
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 章节重排请求 */
export interface ChapterReorderRequest {
  /** 完整顺序的章节 ID 列表 */
  chapterIds: string[];
}

/** 触发生成请求 */
export interface TriggerGenerationRequest {
  novelId: string;
  chapterId?: string;
  type: 'outline' | 'character' | 'chapter' | 'rewrite' | 'consistency';
  input?: Record<string, unknown>;
}

/** 章节版本切换请求 */
export interface ChapterVersionRequest {
  /** 目标版本号 */
  version: number;
}
