import type { AgentInfo, ApiEnvelope, Chapter, ChapterVersion, Character, Novel, NovelDocument, DocumentType, VersionDetail } from './types';
const BASE = 'http://127.0.0.1:4101/api/v1';
async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE}${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  const json: ApiEnvelope<T> = await resp.json();
  if (!json.success) throw new Error(json.error?.message || `API error: ${resp.status}`);
  return json.data as T;
}
export async function fetchNovels(): Promise<Novel[]> { const d = await request<{ items: Novel[] }>('/novels'); return d.items; }
export async function fetchNovelDetail(id: string): Promise<Novel & { chapters: Chapter[] }> { return request<Novel & { chapters: Chapter[] }>(`/novels/${id}`); }
export async function createNovel(body: { title: string; genre?: string; synopsis?: string }): Promise<Novel> { return request<Novel>('/novels', { method: 'POST', body: JSON.stringify(body) }); }
export async function fetchChapters(novelId: string): Promise<Chapter[]> { const d = await request<{ items: Chapter[] }>(`/novels/${novelId}/chapters`); return d.items; }
export async function updateChapter(chapterId: string, body: Partial<Pick<Chapter, 'title' | 'content' | 'status'>>): Promise<Chapter> { return request<Chapter>(`/chapters/${chapterId}`, { method: 'PATCH', body: JSON.stringify(body) }); }
export async function createChapter(novelId: string, body: { title: string; content?: string }): Promise<Chapter> { return request<Chapter>(`/novels/${novelId}/chapters`, { method: 'POST', body: JSON.stringify(body) }); }
export async function deleteChapter(chapterId: string): Promise<void> { await request<{ id: string; deleted: boolean }>(`/chapters/${chapterId}`, { method: 'DELETE' }); }
export async function reorderChapters(novelId: string, chapterIds: string[]): Promise<Chapter[]> { const d = await request<{ items: Chapter[] }>(`/novels/${novelId}/chapters/reorder`, { method: 'POST', body: JSON.stringify({ chapterIds }) }); return d.items; }
export async function fetchCharacters(novelId: string): Promise<Character[]> { const d = await request<{ items: Character[] }>(`/novels/${novelId}/characters`); return d.items; }
export async function createCharacter(novelId: string, body: { name: string; description?: string; personality?: string }): Promise<Character> { return request<Character>(`/novels/${novelId}/characters`, { method: 'POST', body: JSON.stringify(body) }); }
export async function updateCharacter(characterId: string, body: Partial<Pick<Character, 'name' | 'description' | 'personality'>>): Promise<Character> { return request<Character>(`/characters/${characterId}`, { method: 'PATCH', body: JSON.stringify(body) }); }
export async function deleteCharacter(characterId: string): Promise<void> { await request<{ id: string; deleted: boolean }>(`/characters/${characterId}`, { method: 'DELETE' }); }
export async function fetchAgents(): Promise<AgentInfo[]> { const d = await request<{ items: AgentInfo[] }>('/agents'); return d.items; }
export async function fetchVersions(chapterId: string): Promise<{ chapterId: string; currentVersion: number; total: number; versions: ChapterVersion[] }> { return request(`/chapters/${chapterId}/versions`); }
export async function fetchVersionDetail(chapterId: string, version: number): Promise<VersionDetail> { return request(`/chapters/${chapterId}/versions/${version}`); }
export async function restoreVersion(chapterId: string, version: number): Promise<Chapter> { return request(`/chapters/${chapterId}/versions/${version}/restore`, { method: 'POST' }); }
export async function triggerGenerate(novelId: string, body: { type: string; chapterId?: string; input?: Record<string, unknown> }): Promise<{ taskId: string; status: string; type: string }> { return request(`/novels/${novelId}/generate`, { method: 'POST', body: JSON.stringify(body) }); }
export async function triggerOrchestrate(novelId: string, body: { mode: string; stream?: boolean; chapterIndex?: number }): Promise<unknown> { return request(`/novels/${novelId}/orchestrate`, { method: 'POST', body: JSON.stringify(body) }); }

// ===== Documents =====
export async function fetchDocuments(novelId: string): Promise<NovelDocument[]> { const d = await request<{ items: NovelDocument[] }>(`/novels/${novelId}/documents`); return d.items; }
export async function createDocument(novelId: string, body: { type: DocumentType; title: string; content?: string }): Promise<NovelDocument> { return request<NovelDocument>(`/novels/${novelId}/documents`, { method: 'POST', body: JSON.stringify(body) }); }
export async function updateDocument(docId: string, body: Partial<Pick<NovelDocument, 'title' | 'content'>>): Promise<NovelDocument> { return request<NovelDocument>(`/documents/${docId}`, { method: 'PATCH', body: JSON.stringify(body) }); }
export async function deleteDocument(docId: string): Promise<void> { await request<{ id: string; deleted: boolean }>(`/documents/${docId}`, { method: 'DELETE' }); }
export function documentStreamURL(novelId: string, params: { type: string; prompt: string; temperature?: number; maxTokens?: number }): string { const q = new URLSearchParams({ type: params.type, prompt: params.prompt, temperature: String(params.temperature ?? 0.8), maxTokens: String(params.maxTokens ?? 2048) }); return `${BASE}/novels/${novelId}/documents/generate/stream?${q.toString()}`; }
