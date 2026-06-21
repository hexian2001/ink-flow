export interface Novel { id: string; title: string; genre?: string; synopsis?: string; settings?: { style?: string; perspective?: string; targetWordCount?: number; extra?: Record<string, unknown> }; coverColor?: string; createdAt: string; updatedAt: string; }
export interface Chapter { id: string; novelId: string; title: string; content: string; order: number; status: 'draft' | 'generating' | 'finalized'; version: number; wordCount: number; createdAt: string; updatedAt: string; }
export interface CharacterRelation { targetId: string; type: string; description?: string; }
export interface CharacterArc { start?: string; middle?: string; end?: string; }
export interface Character { id: string; novelId: string; name: string; description: string; personality: string; relationships: CharacterRelation[]; arc?: CharacterArc; createdAt: string; updatedAt: string; }
export interface AgentInfo { id: string; name: string; nameZh: string; role: string; capabilities: string[]; status: 'idle' | 'running' | 'error' | 'offline'; tasksCompleted: number; tasksFailed: number; tokensConsumed: number; totalDurationMs: number; lastHeartbeat: string; }
export interface ChapterVersion { version: number; title: string; status: string; wordCount: number; reason: string; createdAt: string; }
export interface VersionDetail { id: string; chapterId: string; version: number; title: string; content: string; status: string; wordCount: number; reason: string; createdAt: string; }
export interface ApiEnvelope<T> { success: boolean; data?: T; error?: { code: string; message: string }; requestId?: string; }
export type Page = 'novel-list' | 'workspace';

export type DocumentType = 'worldview' | 'outline' | 'architecture' | 'character' | 'timeline' | 'note';

export interface NovelDocument {
  id: string;
  novelId: string;
  type: DocumentType;
  title: string;
  content: string;
  order: number;
  version: number;
  meta?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
