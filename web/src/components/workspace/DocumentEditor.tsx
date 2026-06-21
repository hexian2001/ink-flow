import { useState, useEffect, useRef } from "react";
import { cn } from "@design/cn";
import { InkButton, SealBadge } from "@ui";
import type { NovelDocument, DocumentType } from "../../features/novel/types";

const TYPE_LABEL: Record<DocumentType, string> = {
  worldview: "世界观",
  outline: "大纲",
  architecture: "架构",
  character: "角色",
  timeline: "时间线",
  note: "笔记",
};

interface DocumentEditorProps {
  doc: NovelDocument | null;
  onSave: (docId: string, body: { title: string; content: string }) => void;
  onGenerate: (type: DocumentType, prompt: string) => void;
  generating: boolean;
  streamText: string;
}

export function DocumentEditor({ doc, onSave, onGenerate, generating, streamText }: DocumentEditorProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [dirty, setDirty] = useState(false);
  const [showGen, setShowGen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (doc) {
      setTitle(doc.title);
      setContent(doc.content);
      setDirty(false);
    }
  }, [doc?.id]);

  // 自动保存
  useEffect(() => {
    if (!dirty || !doc) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      onSave(doc.id, { title, content });
      setDirty(false);
    }, 2000);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [title, content, dirty, doc]);

  if (!doc) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="title-xiaowei mb-2 text-2xl text-paper-300/30">设定文档</div>
          <p className="text-sm text-paper-300/40">从左侧选择或创建文档</p>
          <p className="mt-1 text-xs text-paper-300/30">世界观 · 大纲 · 架构 · 角色 · 时间线</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* 顶部工具栏 */}
      <div className="flex h-12 items-center justify-between border-b border-gold-500/15 bg-ink-900/40 px-4">
        <div className="flex items-center gap-3">
          <SealBadge tone="gold" size="sm" shape="square">{TYPE_LABEL[doc.type]}</SealBadge>
          <input
            value={title}
            onChange={e => { setTitle(e.target.value); setDirty(true); }}
            className="bg-transparent text-sm text-paper-100 outline-none"
            style={{ width: `${Math.max(title.length * 14 + 20, 100)}px` }}
          />
          {dirty && <span className="text-[10px] text-gold-500/60">未保存</span>}
        </div>
        <div className="flex items-center gap-2">
          <InkButton variant="ghost" size="sm" onClick={() => setShowGen(!showGen)}>
            ⚡ AI 生成
          </InkButton>
          <InkButton variant="primary" size="sm" onClick={() => { onSave(doc.id, { title, content }); setDirty(false); }}>
            保存
          </InkButton>
        </div>
      </div>

      {/* AI 生成面板 */}
      {showGen && (
        <div className="border-b border-gold-500/15 bg-ink-900/60 px-4 py-3 space-y-2">
          <div className="text-[11px] text-gold-500/70">AI 文档生成 — 流式输出将实时填充到编辑器</div>
          <div className="flex gap-2">
            <input
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && prompt.trim() && !generating) { onGenerate(doc.type, prompt.trim()); setPrompt(""); } }}
              placeholder={`描述你希望生成的${TYPE_LABEL[doc.type]}内容…（留空则自动生成）`}
              className="flex-1 rounded-stone border border-gold-500/20 bg-ink-800 px-3 py-1.5 text-xs text-paper-100 outline-none focus:border-gold-500/50"
            />
            <InkButton
              variant="primary"
              size="sm"
              disabled={generating}
              onClick={() => { onGenerate(doc.type, prompt.trim() || `请为《${title}》生成${TYPE_LABEL[doc.type]}文档。`); setPrompt(""); }}
            >
              {generating ? "生成中…" : "生成"}
            </InkButton>
          </div>
        </div>
      )}

      {/* 编辑器 */}
      <div className="flex-1 overflow-y-auto">
        <textarea
          value={generating ? streamText : content}
          onChange={e => { if (!generating) { setContent(e.target.value); setDirty(true); } }}
          readOnly={generating}
          className="h-full w-full resize-none bg-transparent px-6 py-4 text-[14px] leading-[1.9] text-paper-100 outline-none"
          style={{ fontFamily: "var(--font-kai)" }}
          placeholder="在此输入文档内容，或使用 AI 生成…"
        />
      </div>

      {/* 底部状态栏 */}
      <div className="flex h-8 items-center justify-between border-t border-gold-500/15 bg-ink-900/40 px-4 text-[10px] text-paper-300/50">
        <span>{(generating ? streamText : content).length} 字 · v{doc.version}</span>
        <span className="data-mono">{doc.updatedAt.slice(0, 19).replace("T", " ")}</span>
      </div>
    </div>
  );
}
