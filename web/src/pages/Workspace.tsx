/**
 * T-4 · 小说创作工作台（重构版）
 * 三栏布局：左侧 [章节/文档/角色] 三标签 + 中间编辑器 + 右侧AI面板
 * 支持文档CRUD、流式生成、章节管理、角色管理
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { cn } from "@design";
import { SealBadge } from "@ui";
import { OutlineTree } from "../components/workspace/OutlineTree";
import { ChapterEditor } from "../components/workspace/ChapterEditor";
import { AIPanel } from "../components/workspace/AIPanel";
import { CharacterPanel } from "../components/workspace/CharacterPanel";
import { DocumentTree } from "../components/workspace/DocumentTree";
import { DocumentEditor } from "../components/workspace/DocumentEditor";
import {
  fetchNovels,
  fetchNovelDetail,
  fetchCharacters,
  fetchAgents,
  fetchVersions,
  updateChapter,
  createChapter,
  reorderChapters,
  createCharacter,
  updateCharacter,
  deleteCharacter,
  triggerGenerate,
  restoreVersion,
  fetchDocuments,
  createDocument,
  updateDocument,
  deleteDocument,
  documentStreamURL,
} from "../features/novel/api";
import { api } from "@/lib/api";
import { useWebSocket, type WsMessage } from "../features/novel/useWebSocket";
import type {
  AgentInfo,
  Chapter,
  Character,
  ChapterVersion,
  Novel,
  NovelDocument,
  DocumentType,
} from "../features/novel/types";

type LeftTab = "chapters" | "documents" | "characters";
type RightPanel = "ai" | "character";
type EditorMode = "chapter" | "document";

export default function Workspace() {
  const [novels, setNovels] = useState<Novel[]>([]);
  const [activeNovel, setActiveNovel] = useState<Novel | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [documents, setDocuments] = useState<NovelDocument[]>([]);
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null);
  const [activeDoc, setActiveDoc] = useState<NovelDocument | null>(null);
  const [versions, setVersions] = useState<ChapterVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [agentStatusMap, setAgentStatusMap] = useState<Record<string, string>>({});
  const [leftTab, setLeftTab] = useState<LeftTab>("chapters");
  const [rightPanel, setRightPanel] = useState<RightPanel>("ai");
  const [editorMode, setEditorMode] = useState<EditorMode>("chapter");

  const eventSourceRef = useRef<EventSource | null>(null);
  const generatingRef = useRef(false);
  const streamTextRef = useRef("");
  streamTextRef.current = streamText;

  const activeChapterRef = useRef<Chapter | null>(null);
  activeChapterRef.current = activeChapter;
  const activeNovelRef = useRef<Novel | null>(null);
  activeNovelRef.current = activeNovel;
  const activeDocRef = useRef<NovelDocument | null>(null);
  activeDocRef.current = activeDoc;

  const onWsMessage = useCallback((msg: WsMessage) => {
    const t = msg.type;
    if (t === "agent_status" || t === "agent:status") {
      const d = msg.data;
      const agentId = (d.agentId || d.id) as string;
      const status = d.status as string;
      if (agentId && status) {
        setAgentStatusMap((prev) => ({ ...prev, [agentId]: status }));
      }
    } else if (t === "generation_chunk" || t === "generation:chunk") {
      const chunk = (msg.data.chunk || msg.data.text || msg.data.delta || "") as string;
      if (chunk) {
        setStreamText((prev) => prev + chunk);
      }
    } else if (t === "task_update" || t === "task:update") {
      const status = msg.data.status as string;
      if (status === "completed" || status === "succeeded" || status === "failed" || status === "done") {
        setGenerating(false);
        generatingRef.current = false;
        const ch = activeChapterRef.current;
        if (ch) refreshChapter(ch.id);
      }
    }
  }, []);

  const { connected } = useWebSocket({ onMessage: onWsMessage });

  const refreshChapter = useCallback(async (chapterId: string) => {
    const nv = activeNovelRef.current;
    if (!nv) return;
    try {
      const detail = await fetchNovelDetail(nv.id);
      const chs = (detail as any).chapters || [];
      setChapters(chs);
      const updated = chs.find((c: Chapter) => c.id === chapterId);
      if (updated) setActiveChapter(updated);
    } catch { /* ignore */ }
  }, []);

  // 初始加载小说列表
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const list = await fetchNovels();
        setNovels(list);
        if (list.length > 0) setActiveNovel(list[0]);
      } catch { /* ignore */ }
      finally { setLoading(false); }
    })();
  }, []);

  // 加载小说详情
  useEffect(() => {
    if (!activeNovel) return;
    (async () => {
      try {
        const [detail, charList, agentList, docList] = await Promise.all([
          fetchNovelDetail(activeNovel.id),
          fetchCharacters(activeNovel.id),
          fetchAgents(),
          fetchDocuments(activeNovel.id),
        ]);
        const chs = (detail as any).chapters || [];
        setChapters(chs);
        setCharacters(charList);
        setAgents(agentList);
        setDocuments(docList);
        if (chs.length > 0) {
          const first = [...chs].sort((a: Chapter, b: Chapter) => a.order - b.order)[0];
          setActiveChapter(first);
        }
      } catch { /* ignore */ }
    })();
  }, [activeNovel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!activeChapter) { setVersions([]); return; }
    fetchVersions(activeChapter.id)
      .then((data) => setVersions(data.versions))
      .catch(() => setVersions([]));
  }, [activeChapter?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== Chapter handlers =====
  function handleSelectChapter(ch: Chapter) {
    setActiveChapter(ch);
    setEditorMode("chapter");
    setStreamText("");
  }

  async function handleSaveChapter(chapterId: string, body: { title: string; content: string }) {
    try {
      const updated = await updateChapter(chapterId, body);
      setChapters((prev) => prev.map((c) => (c.id === chapterId ? updated : c)));
      if (activeChapter?.id === chapterId) setActiveChapter(updated);
    } catch { /* ignore */ }
  }

  async function handleAddChapter() {
    if (!activeNovel) return;
    try {
      const order = chapters.length + 1;
      const ch = await createChapter(activeNovel.id, { title: `第${order}章 新章节`, content: "" });
      setChapters((prev) => [...prev, ch]);
      setActiveChapter(ch);
      setEditorMode("chapter");
    } catch { /* ignore */ }
  }

  async function handleReorder(chapterIds: string[]) {
    if (!activeNovel) return;
    try {
      const items = await reorderChapters(activeNovel.id, chapterIds);
      setChapters(items);
    } catch { /* ignore */ }
  }

  async function handleRestoreVersion(chapterId: string, version: number) {
    try {
      const restored = await restoreVersion(chapterId, version);
      setChapters((prev) => prev.map((c) => (c.id === chapterId ? restored : c)));
      setActiveChapter(restored);
      const vData = await fetchVersions(chapterId);
      setVersions(vData.versions);
    } catch { /* ignore */ }
  }

  // ===== Character handlers =====
  async function handleAddCharacter(body: { name: string; description?: string; personality?: string }) {
    if (!activeNovel) return;
    try {
      const ch = await createCharacter(activeNovel.id, body);
      setCharacters((prev) => [...prev, ch]);
    } catch { /* ignore */ }
  }

  async function handleUpdateCharacter(characterId: string, body: { name?: string; description?: string; personality?: string }) {
    const updated = await updateCharacter(characterId, body);
    setCharacters((prev) => prev.map((c) => (c.id === characterId ? updated : c)));
  }

  async function handleDeleteCharacter(characterId: string) {
    await deleteCharacter(characterId);
    setCharacters((prev) => prev.filter((c) => c.id !== characterId));
  }

  // ===== Document handlers =====
  function handleSelectDoc(doc: NovelDocument) {
    setActiveDoc(doc);
    setEditorMode("document");
    setStreamText("");
  }

  async function handleAddDocument(type: DocumentType, title: string) {
    if (!activeNovel) return;
    try {
      const doc = await createDocument(activeNovel.id, { type, title });
      setDocuments((prev) => [...prev, doc]);
      setActiveDoc(doc);
      setEditorMode("document");
    } catch { /* ignore */ }
  }

  async function handleSaveDocument(docId: string, body: { title: string; content: string }) {
    try {
      const updated = await updateDocument(docId, body);
      setDocuments((prev) => prev.map((d) => (d.id === docId ? updated : d)));
      if (activeDoc?.id === docId) setActiveDoc(updated);
    } catch { /* ignore */ }
  }

  async function handleDeleteDocument(docId: string) {
    try {
      await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      if (activeDoc?.id === docId) setActiveDoc(null);
    } catch { /* ignore */ }
  }

  // ===== SSE 流式生成 =====
  function closeSSE() {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }

  function handleGenerate(agentId: string, prompt: string, params: Record<string, unknown>, mode: "generate" | "continue" = "generate") {
    const ch = activeChapterRef.current;
    const nv = activeNovelRef.current;
    if (!ch || !nv) return;
    setGenerating(true);
    generatingRef.current = true;
    const isContinue = mode === "continue" && ch.content && ch.content.length > 0;
    if (!isContinue) setStreamText("");
    setEditorMode("chapter");
    setAgentStatusMap((prev) => ({ ...prev, [agentId]: "running" }));

    const typeMap: Record<string, string> = {
      chapter: "chapter.generate",
      outline: "outline.generate",
      character: "character.generate",
      memory: "memory.index",
      orchestrator: "orchestrate.full",
    };
    const genType = typeMap[agentId] || "chapter.generate";

    try {
      triggerGenerate(nv.id, { type: genType, chapterId: ch.id, input: { prompt, ...params } });
    } catch { /* 触发失败仍尝试 SSE 连接 */ }

    const sseURL = api.generateStreamURL(nv.id, {
      type: genType,
      chapterId: ch.id,
      prompt,
      temperature: (params.temperature as number) ?? 0.7,
      maxTokens: (params.maxTokens as number) ?? 4000,
      mode: isContinue ? "continue" : "generate",
    });

    closeSSE();
    const es = new EventSource(sseURL);
    eventSourceRef.current = es;

    es.addEventListener("chunk", (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data);
        const delta = data.delta || data.chunk || data.text || "";
        if (delta) setStreamText((prev) => prev + delta);
      } catch {
        setStreamText((prev) => prev + (ev as MessageEvent).data);
      }
    });

    es.addEventListener("done", (ev) => {
      setGenerating(false);
      generatingRef.current = false;
      es.close();
      eventSourceRef.current = null;
      const chapter = activeChapterRef.current;
      try {
        const data = JSON.parse((ev as MessageEvent).data);
        // 服务端 continue 模式返回合并后的完整内容；generate 模式返回新生成内容
        const finalContent = data.content || streamTextRef.current;
        if (chapter && finalContent) {
          updateChapter(chapter.id, { content: finalContent, status: "draft" })
            .then((updated) => {
              setChapters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
              setActiveChapter(updated);
              setStreamText("");
            })
            .catch(() => {});
        }
      } catch {
        // fallback: 用已累积的流式文本
        const finalText = streamTextRef.current;
        if (chapter && finalText) {
          const merged = isContinue && chapter.content
            ? chapter.content + "\n\n" + finalText
            : finalText;
          updateChapter(chapter.id, { content: merged, status: "draft" })
            .then((updated) => {
              setChapters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
              setActiveChapter(updated);
              setStreamText("");
            })
            .catch(() => {});
        }
      }
    });

    es.addEventListener("error", () => {
      setGenerating(false);
      generatingRef.current = false;
      es.close();
      eventSourceRef.current = null;
      const finalText = streamTextRef.current;
      const chapter = activeChapterRef.current;
      if (chapter && finalText) {
        updateChapter(chapter.id, { content: finalText, status: "draft" })
          .then((updated) => {
            setChapters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            setActiveChapter(updated);
          })
          .catch(() => {});
      }
    });
  }

  // ===== 文档流式生成 =====
  function handleDocGenerate(type: DocumentType, prompt: string, params?: { temperature: number; maxTokens: number }) {
    const nv = activeNovelRef.current;
    if (!nv) return;
    setGenerating(true);
    generatingRef.current = true;
    setStreamText("");
    setEditorMode("document");

    const sseURL = documentStreamURL(nv.id, { type, prompt, temperature: params?.temperature ?? 0.8, maxTokens: params?.maxTokens ?? 4000 });
    closeSSE();
    const es = new EventSource(sseURL);
    eventSourceRef.current = es;

    es.addEventListener("chunk", (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data);
        const delta = data.delta || data.chunk || data.text || "";
        if (delta) setStreamText((prev) => prev + delta);
      } catch {
        setStreamText((prev) => prev + (ev as MessageEvent).data);
      }
    });

    es.addEventListener("done", (ev) => {
      setGenerating(false);
      generatingRef.current = false;
      es.close();
      eventSourceRef.current = null;
      const finalText = streamTextRef.current;
      const doc = activeDocRef.current;
      if (doc && finalText) {
        updateDocument(doc.id, { content: finalText })
          .then((updated) => {
            setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
            setActiveDoc(updated);
          })
          .catch(() => {});
      }
    });

    es.addEventListener("error", () => {
      setGenerating(false);
      generatingRef.current = false;
      es.close();
      eventSourceRef.current = null;
      const finalText = streamTextRef.current;
      const doc = activeDocRef.current;
      if (doc && finalText) {
        updateDocument(doc.id, { content: finalText })
          .then((updated) => {
            setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
            setActiveDoc(updated);
          })
          .catch(() => {});
      }
    });
  }

  function handleStop() {
    setGenerating(false);
    generatingRef.current = false;
    closeSSE();
    const ch = activeChapterRef.current;
    const doc = activeDocRef.current;
    const finalText = streamTextRef.current;
    if (editorMode === "chapter" && ch && finalText) {
      updateChapter(ch.id, { content: finalText, status: "draft" })
        .then((updated) => {
          setChapters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
          setActiveChapter(updated);
        })
        .catch(() => {});
    } else if (editorMode === "document" && doc && finalText) {
      updateDocument(doc.id, { content: finalText })
        .then((updated) => {
          setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
          setActiveDoc(updated);
        })
        .catch(() => {});
    }
  }

  if (!activeNovel && !loading && novels.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="py-16 text-center">
          <div className="title-xiaowei mb-2 text-xl text-paper-300/40">书架空空如也</div>
          <p className="text-sm text-paper-300/50">后端暂无小说数据，请确认服务已启动</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-gold-500/30 border-t-gold-500" />
          <div className="mt-2 text-sm text-paper-300">加载工作台…</div>
        </div>
      </div>
    );
  }

  const leftTabs: { key: LeftTab; label: string; icon: string; count: number }[] = [
    { key: "chapters", label: "章节", icon: "章", count: chapters.length },
    { key: "documents", label: "文档", icon: "档", count: documents.length },
    { key: "characters", label: "角色", icon: "角", count: characters.length },
  ];

  return (
    <div className="flex h-full flex-col">
      {/* 顶部栏 */}
      <div className="flex h-12 items-center justify-between border-b border-gold-500/15 bg-ink-900/60 px-4">
        <div className="flex items-center gap-3">
          <select
            value={activeNovel?.id || ""}
            onChange={(e) => {
              const n = novels.find((v) => v.id === e.target.value);
              if (n) { setActiveNovel(n); setActiveChapter(null); setActiveDoc(null); setChapters([]); setDocuments([]); }
            }}
            className="bg-ink-800 border border-gold-500/20 rounded-stone px-2 py-1 text-sm text-paper-100 outline-none"
          >
            {novels.map((n) => (
              <option key={n.id} value={n.id}>{n.title}</option>
            ))}
          </select>
          {activeNovel?.genre && (
            <SealBadge tone="ink" size="sm">{activeNovel.genre}</SealBadge>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-[10px] text-paper-300">
            <span className={cn(
              "h-1.5 w-1.5 rounded-full",
              connected ? "bg-blade-500 animate-pulse" : "bg-cinnabar-500",
            )} />
            {connected ? "WS 已连接" : "WS 断开"}
          </div>
          <div className="flex rounded-stone border border-gold-500/20">
            <button
              onClick={() => setRightPanel("ai")}
              className={cn(
                "px-3 py-1 text-[11px] transition-colors",
                rightPanel === "ai" ? "bg-gold-500/20 text-gold-100" : "text-paper-300 hover:text-gold-400",
              )}
            >
              AI 面板
            </button>
            <button
              onClick={() => setRightPanel("character")}
              className={cn(
                "px-3 py-1 text-[11px] transition-colors",
                rightPanel === "character" ? "bg-gold-500/20 text-gold-100" : "text-paper-300 hover:text-gold-400",
              )}
            >
              角色卡
            </button>
          </div>
        </div>
      </div>

      {/* 三栏布局 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左：标签页 */}
        <div className="w-60 flex-shrink-0 border-r border-gold-500/15 bg-ink-900/30 flex flex-col">
          {/* 标签切换 */}
          <div className="flex border-b border-gold-500/15">
            {leftTabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setLeftTab(tab.key)}
                className={cn(
                  "flex-1 flex flex-col items-center py-2 transition-colors",
                  leftTab === tab.key ? "bg-gold-500/10 text-gold-500" : "text-paper-300 hover:text-paper-100",
                )}
              >
                <span className="font-xiaowei text-sm">{tab.icon}</span>
                <span className="text-[10px]">{tab.label}</span>
                <span className="text-[9px] text-paper-300/50 data-mono">{tab.count}</span>
              </button>
            ))}
          </div>

          {/* 标签内容 */}
          <div className="flex-1 overflow-hidden">
            {leftTab === "chapters" && (
              <OutlineTree
                chapters={chapters}
                activeChapterId={activeChapter?.id ?? null}
                onSelect={handleSelectChapter}
                onReorder={handleReorder}
                onAdd={handleAddChapter}
              />
            )}
            {leftTab === "documents" && (
              <DocumentTree
                documents={documents}
                activeDocId={activeDoc?.id ?? null}
                onSelect={handleSelectDoc}
                onAdd={handleAddDocument}
                onDelete={handleDeleteDocument}
              />
            )}
            {leftTab === "characters" && (
              <div className="h-full overflow-y-auto">
                <CharacterPanel
                  characters={characters}
                  onAdd={handleAddCharacter}
                  onUpdate={handleUpdateCharacter}
                  onDelete={handleDeleteCharacter}
                />
              </div>
            )}
          </div>
        </div>

        {/* 中：编辑器 */}
        <div className="min-w-0 flex-1 bg-ink-950/30">
          {editorMode === "chapter" ? (
            <ChapterEditor
              chapter={activeChapter}
              versions={versions}
              onSave={handleSaveChapter}
              onRestoreVersion={handleRestoreVersion}
              generating={generating}
              streamText={generating ? streamText : ""}
            />
          ) : (
            <DocumentEditor
              doc={activeDoc}
              onSave={handleSaveDocument}
              onGenerate={handleDocGenerate}
              generating={generating}
              streamText={generating ? streamText : ""}
            />
          )}
        </div>

        {/* 右：AI面板 / 角色卡 */}
        <div className="w-72 flex-shrink-0 border-l border-gold-500/15 bg-ink-900/30">
          {rightPanel === "ai" ? (
            <AIPanel
              agents={agents}
              activeChapterId={activeChapter?.id ?? null}
              novelId={activeNovel?.id ?? ""}
              editorMode={editorMode}
              activeDoc={activeDoc}
              generating={generating}
              streamText={streamText}
              onGenerate={handleGenerate}
              onDocGenerate={handleDocGenerate}
              onStop={handleStop}
              agentStatusMap={agentStatusMap}
            />
          ) : (
            <CharacterPanel
              characters={characters}
              onAdd={handleAddCharacter}
              onUpdate={handleUpdateCharacter}
              onDelete={handleDeleteCharacter}
            />
          )}
        </div>
      </div>
    </div>
  );
}
