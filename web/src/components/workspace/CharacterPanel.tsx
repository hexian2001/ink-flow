import { useState } from 'react';
import { cn } from '@design/cn';
import { GoldCard, SealBadge, InkButton, BrushInput } from '@ui';
import type { Character, CharacterRelation } from '../../features/novel/types';

interface CharacterPanelProps {
  characters: Character[];
  onAdd: (body: { name: string; description?: string; personality?: string }) => void;
  onUpdate: (characterId: string, body: { name?: string; description?: string; personality?: string }) => Promise<void>;
  onDelete: (characterId: string) => Promise<void>;
}

const rc: Record<string, string> = { 师徒: 'text-gold-400', 暧昧: 'text-cinnabar-400', 敌对: 'text-cinnabar-500', 同盟: 'text-blade-500' };

export function CharacterPanel({ characters, onAdd, onUpdate, onDelete }: CharacterPanelProps) {
  const [selected, setSelected] = useState<Character | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [n, setN] = useState(''); const [d, setD] = useState(''); const [p, setP] = useState('');
  // 编辑模式状态
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editN, setEditN] = useState(''); const [editD, setEditD] = useState(''); const [editP, setEditP] = useState('');
  const [editError, setEditError] = useState('');
  // 删除确认状态
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function startEdit(c: Character) {
    setEditingId(c.id);
    setEditN(c.name); setEditD(c.description); setEditP(c.personality);
    setEditError('');
  }

  async function saveEdit(characterId: string) {
    try {
      setEditError('');
      await onUpdate(characterId, { name: editN.trim() || undefined, description: editD || undefined, personality: editP || undefined });
      setEditingId(null);
    } catch (e) {
      setEditError(e instanceof Error ? e.message : '保存失败');
    }
  }

  async function confirmDelete(characterId: string) {
    try {
      await onDelete(characterId);
      setDeletingId(null);
      if (selected?.id === characterId) setSelected(null);
    } catch (e) {
      setEditError(e instanceof Error ? e.message : '删除失败');
      setDeletingId(null);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-gold-500/15 px-4 py-3">
        <span className="title-xiaowei text-sm text-gold-500">角色卡管理</span>
        <InkButton variant="ghost" size="sm" onClick={() => setShowAdd(v => !v)}>{showAdd ? '取消' : '+ 新角色'}</InkButton>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {showAdd && (
          <GoldCard tone="default" className="mb-3">
            <div className="space-y-3">
              <BrushInput label="角色名" placeholder="输入角色名" value={n} onChange={e => setN(e.target.value)} size="sm" />
              <BrushInput label="简介" placeholder="角色简介" value={d} onChange={e => setD(e.target.value)} size="sm" />
              <BrushInput label="性格" placeholder="性格特征" value={p} onChange={e => setP(e.target.value)} size="sm" />
              <InkButton variant="primary" size="sm" onClick={() => { if (n.trim()) { onAdd({ name: n.trim(), description: d || undefined, personality: p || undefined }); setN(''); setD(''); setP(''); setShowAdd(false); } }}>添加</InkButton>
            </div>
          </GoldCard>
        )}
        {editError && <div className="mb-2 rounded-stone border border-cinnabar-500/30 bg-cinnabar-500/10 px-3 py-1.5 text-xs text-cinnabar-400">{editError}</div>}
        <div className="space-y-2">
          {characters.length === 0 && <div className="py-8 text-center text-sm text-paper-300">暂无角色</div>}
          {characters.map((c: Character) => (
            <div key={c.id}>
              <div
                className={cn("group relative cursor-pointer rounded-stone border border-gold-500/10 bg-ink-800/40 transition-colors hover:border-gold-500/30", selected?.id === c.id && "border-gold-500/40")}
                onClick={() => setSelected(selected?.id === c.id ? null : c)}
              >
                {editingId === c.id ? (
                  // 编辑模式
                  <div className="space-y-2.5 p-3" onClick={e => e.stopPropagation()}>
                    <BrushInput label="角色名" placeholder="角色名" value={editN} onChange={e => setEditN(e.target.value)} size="sm" />
                    <BrushInput label="简介" placeholder="角色简介" value={editD} onChange={e => setEditD(e.target.value)} size="sm" />
                    <BrushInput label="性格" placeholder="性格特征" value={editP} onChange={e => setEditP(e.target.value)} size="sm" />
                    <div className="flex gap-2">
                      <InkButton variant="primary" size="sm" onClick={() => saveEdit(c.id)}>保存</InkButton>
                      <InkButton variant="ghost" size="sm" onClick={() => setEditingId(null)}>取消</InkButton>
                    </div>
                  </div>
                ) : deletingId === c.id ? (
                  // 删除确认模式
                  <div className="p-3" onClick={e => e.stopPropagation()}>
                    <p className="mb-2 text-sm text-cinnabar-400">确认删除角色「{c.name}」？</p>
                    <div className="flex gap-2">
                      <InkButton variant="cinnabar" size="sm" onClick={() => confirmDelete(c.id)}>确认删除</InkButton>
                      <InkButton variant="ghost" size="sm" onClick={() => setDeletingId(null)}>取消</InkButton>
                    </div>
                  </div>
                ) : (
                  // 正常显示模式
                  <>
                    <div className="flex items-start gap-2.5 p-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-stone bg-ink-700 text-sm font-xiaowei text-gold-500">{c.name[0]}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[14px] text-paper-50">{c.name}</span>
                          {c.relationships.length > 0 && <SealBadge tone="ink" size="sm">{c.relationships.length} 关系</SealBadge>}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-paper-300">{c.description}</div>
                      </div>
                      {/* 编辑/删除按钮 hover 显示 */}
                      <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          onClick={(e) => { e.stopPropagation(); startEdit(c); }}
                          className="rounded-stone bg-ink-700/80 px-2 py-1 text-[10px] text-gold-500 hover:bg-gold-500/20"
                          title="编辑角色"
                        >编辑</button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setDeletingId(c.id); }}
                          className="rounded-stone bg-ink-700/80 px-2 py-1 text-[10px] text-cinnabar-400 hover:bg-cinnabar-500/20"
                          title="删除角色"
                        >删除</button>
                      </div>
                    </div>
                  </>
                )}
                {/* 展开详情（仅非编辑/删除模式） */}
                {selected?.id === c.id && editingId !== c.id && deletingId !== c.id && (
                  <div className="border-t border-gold-500/15 px-3 py-2.5">
                    {c.personality && <div className="mb-2"><span className="text-[10px] text-gold-500/70">性格</span><p className="text-[12px] text-paper-200">{c.personality}</p></div>}
                    {c.relationships.length > 0 && (
                      <div className="mb-2"><span className="text-[10px] text-gold-500/70">关系</span>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {c.relationships.map((rel: CharacterRelation, i: number) => (
                            <SealBadge key={i} tone="ink" size="sm"><span className={rc[rel.type] || 'text-paper-200'}>{rel.type}</span><span className="ml-1 text-paper-300">{rel.description?.slice(0, 12) || ''}</span></SealBadge>
                          ))}
                        </div>
                      </div>
                    )}
                    {c.arc && (
                      <div><span className="text-[10px] text-gold-500/70">人物弧光</span>
                        <div className="mt-1 grid grid-cols-3 gap-2 text-[10px]">
                          <div><div className="text-paper-300/50">起始</div><div className="text-paper-200">{c.arc.start}</div></div>
                          <div><div className="text-paper-300/50">中段</div><div className="text-paper-200">{c.arc.middle}</div></div>
                          <div><div className="text-paper-300/50">终局</div><div className="text-paper-200">{c.arc.end}</div></div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
