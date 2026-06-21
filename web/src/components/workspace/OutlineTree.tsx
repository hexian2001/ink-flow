import { useState } from 'react';
import { cn } from '@design/cn';
import { InkButton } from '@ui';
import type { Chapter } from '../../features/novel/types';

interface OutlineTreeProps {
  chapters: Chapter[];
  activeChapterId: string | null;
  onSelect: (chapter: Chapter) => void;
  onReorder: (chapterIds: string[]) => void;
  onAdd: () => void;
}

export function OutlineTree({ chapters, activeChapterId, onSelect, onReorder, onAdd }: OutlineTreeProps) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const sorted = [...chapters].sort((a, b) => a.order - b.order);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-gold-500/15 px-4 py-3">
        <span className="title-xiaowei text-sm text-gold-500">大纲目录</span>
        <InkButton variant="ghost" size="sm" onClick={onAdd}>+ 新章</InkButton>
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {sorted.length === 0 && <div className="px-3 py-8 text-center text-xs text-paper-300">暂无章节，点击「新章」开始创作</div>}
        {sorted.map((ch) => {
          const isActive = ch.id === activeChapterId;
          const isDragOver = ch.id === dragOverId;
          return (
            <div key={ch.id} draggable
              onDragStart={(e) => { setDragId(ch.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ch.id); }}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (ch.id !== dragId) setDragOverId(ch.id); }}
              onDrop={(e) => {
                e.preventDefault();
                if (!dragId || dragId === ch.id) return;
                const ids = sorted.map((c) => c.id);
                const fi = ids.indexOf(dragId), ti = ids.indexOf(ch.id);
                if (fi < 0 || ti < 0) return;
                ids.splice(fi, 1); ids.splice(ti, 0, dragId);
                onReorder(ids); setDragId(null); setDragOverId(null);
              }}
              onDragEnd={() => { setDragId(null); setDragOverId(null); }}
              onClick={() => onSelect(ch)}
              className={cn(
                'group mb-1 cursor-pointer rounded-stone border px-3 py-2.5 transition-all',
                'border-transparent hover:border-gold-500/30 hover:bg-ink-800/50',
                isActive && 'border-gold-500/50 bg-ink-800/80',
                isDragOver && 'border-blade-500/50 bg-blade-500/5',
                dragId === ch.id && 'opacity-40',
              )}>
              <div className="flex items-center gap-2.5">
                <span className="cursor-grab text-paper-300 opacity-0 transition-opacity group-hover:opacity-60">⋮⋮</span>
                <span className="chapter-no flex-shrink-0 text-[0.9rem]">{String(ch.order).padStart(2, '0')}</span>
                <span className={cn('flex-1 truncate text-[13px]', isActive ? 'text-gold-100' : 'text-paper-200')}>{ch.title}</span>
                {ch.status === 'draft' && <span className="h-1.5 w-1.5 rounded-full bg-paper-300" />}
                {ch.status === 'finalized' && <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />}
                {ch.status === 'generating' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blade-500" />}
              </div>
              <div className="ml-8 mt-0.5 text-[10px] text-paper-300/60 data-mono">{ch.wordCount} 字 · v{ch.version}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
