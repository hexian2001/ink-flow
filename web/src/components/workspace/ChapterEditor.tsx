import { useEffect, useRef, useState, useCallback } from 'react';
import { cn } from '@design/cn';
import { InkButton, SealBadge } from '@ui';
import type { Chapter, ChapterVersion } from '../../features/novel/types';

interface ChapterEditorProps {
  chapter: Chapter | null;
  versions: ChapterVersion[];
  onSave: (chapterId: string, body: { title: string; content: string }) => void;
  onRestoreVersion: (chapterId: string, version: number) => void;
  generating: boolean;
  streamText: string;
}

export function ChapterEditor({ chapter, versions, onSave, onRestoreVersion, generating, streamText }: ChapterEditorProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [dirty, setDirty] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (chapter) { setTitle(chapter.title); setContent(chapter.content); setDirty(false); }
  }, [chapter?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const scheduleSave = useCallback((nt: string, nc: string) => {
    if (!chapter) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { onSave(chapter.id, { title: nt, content: nc }); setDirty(false); }, 2000);
  }, [chapter, onSave]);

  if (!chapter) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="title-xiaowei mb-2 text-2xl text-paper-300/40">请从左侧选择章节</div>
          <div className="text-xs text-paper-300/30">或点击「新章」开始创作</div>
        </div>
      </div>
    );
  }

  const wc = content.replace(/\s/g, '').length;
  const dc = generating ? streamText : content;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-gold-500/15 px-6 py-2.5">
        <div className="flex items-center gap-3">
          <span className="chapter-no text-lg">{String(chapter.order).padStart(2, '0')}</span>
          <input value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); scheduleSave(e.target.value, content); }}
            className="title-xiaowei bg-transparent text-lg text-paper-50 outline-none" placeholder="章节标题" />
          {dirty && <span className="text-[10px] text-gold-500/60">未保存…</span>}
        </div>
        <div className="flex items-center gap-2">
          <SealBadge tone={chapter.status === 'finalized' ? 'gold' : 'ink'} size="sm">
            {chapter.status === 'finalized' ? '已定稿' : chapter.status === 'draft' ? '草稿' : '生成中'}
          </SealBadge>
          <InkButton variant="ghost" size="sm" onClick={() => setShowVersions(v => !v)}>版本历史</InkButton>
          <InkButton variant="primary" size="sm" onClick={() => { onSave(chapter.id, { title, content }); setDirty(false); }}>保存</InkButton>
        </div>
      </div>

      {showVersions && (
        <div className="border-b border-gold-500/15 bg-ink-900/60 px-6 py-3">
          <div className="mb-2 text-xs text-gold-500">版本回溯</div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {versions.length === 0 && <span className="text-[11px] text-paper-300/50">暂无历史版本</span>}
            {versions.map((v) => (
              <div key={v.version} className="flex-shrink-0 rounded-stone border border-gold-500/20 bg-ink-800/50 px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="chapter-no text-sm">v{v.version}</span>
                  <span className="text-[11px] text-paper-200">{v.reason}</span>
                  {v.version === chapter.version && <SealBadge tone="blade" size="sm">当前</SealBadge>}
                </div>
                <div className="mt-1 text-[10px] text-paper-300/60 data-mono">{v.wordCount} 字 · {new Date(v.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
                {v.version !== chapter.version && <button onClick={() => onRestoreVersion(chapter.id, v.version)} className="mt-1 text-[10px] text-gold-500 hover:text-gold-400">恢复此版本</button>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="relative flex-1 overflow-hidden">
        <textarea value={dc} onChange={(e) => { if (!generating) { setContent(e.target.value); setDirty(true); scheduleSave(title, e.target.value); } }}
          readOnly={generating}
          className={cn('h-full w-full resize-none bg-transparent px-8 py-6 text-[15px] leading-[2] text-paper-100 outline-none placeholder:text-paper-300/30', generating && 'cursor-not-allowed')}
          placeholder="在此输入章节内容，或使用右侧AI面板生成…" style={{ fontFamily: 'var(--font-kai)' }} />
        {generating && <span className="pointer-events-none absolute inline-block h-5 w-0.5 animate-pulse bg-blade-500" />}
      </div>

      <div className="flex items-center justify-between border-t border-gold-500/15 px-6 py-2 text-[11px] text-paper-300">
        <span className="data-mono">{wc} 字 · 版本 v{chapter.version}</span>
        <span className="data-mono">{generating ? '⚡ AI 生成中…' : dirty ? '编辑中' : '已保存'}</span>
      </div>
    </div>
  );
}
