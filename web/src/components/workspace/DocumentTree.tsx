import { useState } from "react";
import { cn } from "@design/cn";
import { InkButton, SealBadge } from "@ui";
import type { NovelDocument, DocumentType } from "../../features/novel/types";

const TYPE_META: Record<DocumentType, { label: string; icon: string; tone: "gold" | "blade" | "cinnabar" | "ink" }> = {
  worldview: { label: "世界观", icon: "界", tone: "gold" },
  outline: { label: "大纲", icon: "纲", tone: "blade" },
  architecture: { label: "架构", icon: "构", tone: "cinnabar" },
  character: { label: "角色", icon: "角", tone: "gold" },
  timeline: { label: "时间线", icon: "时", tone: "blade" },
  note: { label: "笔记", icon: "记", tone: "ink" },
};

interface DocumentTreeProps {
  documents: NovelDocument[];
  activeDocId: string | null;
  onSelect: (doc: NovelDocument) => void;
  onAdd: (type: DocumentType, title: string) => void;
  onDelete: (docId: string) => void;
}

export function DocumentTree({ documents, activeDocId, onSelect, onAdd, onDelete }: DocumentTreeProps) {
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newType, setNewType] = useState<DocumentType>("worldview");
  const [newTitle, setNewTitle] = useState("");

  const handleAdd = () => {
    if (!newTitle.trim()) return;
    onAdd(newType, newTitle.trim());
    setNewTitle("");
    setShowAddMenu(false);
  };

  const grouped = documents.reduce<Record<string, NovelDocument[]>>((acc, doc) => {
    (acc[doc.type] = acc[doc.type] || []).push(doc);
    return acc;
  }, {});

  const typeOrder: DocumentType[] = ["worldview", "outline", "architecture", "character", "timeline", "note"];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-gold-500/15 px-4 py-3">
        <span className="title-xiaowei text-sm text-gold-500">设定文档</span>
        <InkButton variant="ghost" size="sm" onClick={() => setShowAddMenu(!showAddMenu)}>+ 新建</InkButton>
      </div>

      {showAddMenu && (
        <div className="border-b border-gold-500/15 bg-ink-900/60 px-4 py-3 space-y-2">
          <div className="flex gap-1.5 flex-wrap">
            {typeOrder.map(t => (
              <button key={t} onClick={() => setNewType(t)}
                className={cn("rounded-stone px-2 py-1 text-[10px] transition-colors",
                  newType === t ? "bg-gold-500/20 text-gold-400" : "bg-ink-800 text-paper-300 hover:text-paper-100")}>
                {TYPE_META[t].label}
              </button>
            ))}
          </div>
          <input
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleAdd()}
            placeholder="文档标题…"
            className="w-full rounded-stone border border-gold-500/20 bg-ink-800 px-3 py-1.5 text-xs text-paper-100 outline-none focus:border-gold-500/50"
          />
          <div className="flex gap-2">
            <InkButton variant="primary" size="sm" onClick={handleAdd} className="flex-1">创建</InkButton>
            <InkButton variant="ghost" size="sm" onClick={() => setShowAddMenu(false)}>取消</InkButton>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2 py-2">
        {documents.length === 0 && !showAddMenu && (
          <div className="px-3 py-8 text-center text-xs text-paper-300">
            暂无文档，点击「新建」创建世界观、大纲等设定文档
          </div>
        )}
        {typeOrder.map(type => {
          const docs = grouped[type];
          if (!docs || docs.length === 0) return null;
          const meta = TYPE_META[type];
          return (
            <div key={type} className="mb-3">
              <div className="mb-1 flex items-center gap-1.5 px-2">
                <span className="font-xiaowei text-[11px] text-gold-500/60">{meta.icon}</span>
                <span className="text-[10px] text-paper-300/50">{meta.label}</span>
              </div>
              {docs.map(doc => {
                const isActive = doc.id === activeDocId;
                return (
                  <div key={doc.id}
                    onClick={() => onSelect(doc)}
                    className={cn("group mb-0.5 cursor-pointer rounded-stone border px-3 py-2 transition-all",
                      "border-transparent hover:border-gold-500/30 hover:bg-ink-800/50",
                      isActive && "border-gold-500/50 bg-ink-800/80")}>
                    <div className="flex items-center gap-2">
                      <SealBadge tone={meta.tone} size="sm" shape="square">{meta.icon}</SealBadge>
                      <span className={cn("flex-1 truncate text-[13px]", isActive ? "text-gold-100" : "text-paper-200")}>{doc.title}</span>
                      <button
                        onClick={e => { e.stopPropagation(); onDelete(doc.id); }}
                        className="text-paper-400 opacity-0 transition-opacity hover:text-cinnabar-400 group-hover:opacity-60"
                      >✕</button>
                    </div>
                    <div className="ml-7 mt-0.5 text-[10px] text-paper-300/50 data-mono">{doc.content.length} 字 · v{doc.version}</div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
