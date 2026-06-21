import { useState, useEffect, useMemo, useCallback } from "react";
import { GraphCanvas } from "@/components/graph/GraphCanvas";
import { FilterPanel } from "@/components/graph/FilterPanel";
import { DetailPanel } from "@/components/graph/DetailPanel";
import { buildGraphData, fetchCharacters, fetchNovels } from "@/features/graph/api";
import { FACTION_LIST, RELATION_LIST, DEFAULT_NOVEL_ID } from "@/features/graph/config";
import type { FilterState, ApiCharacter } from "@/features/graph/types";
export default function GraphPage() {
  const [chars, setChars] = useState<ApiCharacter[]>([]);
  const [novels, setNovels] = useState<Array<{ id: string; title: string }>>([]);
  const [nid, setNid] = useState(DEFAULT_NOVEL_ID);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterState>({ factions: new Set(FACTION_LIST.map((f) => f.key)), relationTypes: new Set(RELATION_LIST.map((r) => r.key)), searchKeyword: "" });
  useEffect(() => { fetchNovels().then(setNovels).catch(() => {}); }, []);
  const load = useCallback(async (id: string) => { setLoading(true); setError(null); try { setChars(await fetchCharacters(id)); } catch (e: unknown) { setError(e instanceof Error ? e.message : "加载失败"); setChars([]); } finally { setLoading(false); } }, []);
  useEffect(() => { load(nid); }, [nid, load]);
  const { nodes, edges } = useMemo(() => buildGraphData(chars), [chars]);
  const selNode = useMemo(() => nodes.find((n) => n.id === sel) ?? null, [nodes, sel]);
  const visCnt = useMemo(() => nodes.filter((n) => filter.factions.has(n.faction)).length, [nodes, filter.factions]);
  return (
    <div className="flex h-full w-full overflow-hidden">
      <aside className="flex w-[240px] shrink-0 flex-col border-r border-gold-500/15 bg-ink-900/60">
        {novels.length > 0 && (<div className="border-b border-gold-500/15 px-4 py-3"><div className="mb-1.5 text-[11px] tracking-kai text-gold-500">选择小说</div><select value={nid} onChange={(e) => setNid(e.target.value)} className="w-full rounded-stone border border-gold-500/20 bg-ink-950/60 px-3 py-1.5 text-sm text-paper-50 focus:border-gold-500/50 focus:outline-none">{novels.map((n) => (<option key={n.id} value={n.id} className="bg-ink-900">{n.title}</option>))}</select></div>)}
        <FilterPanel filter={filter} onChange={setFilter} totalCount={nodes.length} visibleCount={visCnt} className="flex-1" />
      </aside>
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-gold-500/10 px-4 py-2">
          <div className="flex items-center gap-3"><span className="chapter-no">叁</span><h2 className="title-xiaowei text-sm text-paper-50">{novels.find((n) => n.id === nid)?.title ?? "角色关系图谱"}</h2>{error && <span className="rounded-[2px] border border-cinnabar-500/30 bg-cinnabar-500/10 px-2 py-0.5 text-[11px] text-cinnabar-400">{error}</span>}</div>
          <div className="flex items-center gap-3 text-[11px] text-paper-300"><span className="data-mono">角色 {nodes.length}</span><span className="data-mono">关系 {edges.length}</span>{loading && <span className="flex items-center gap-1.5 text-gold-500"><span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-gold-500" />加载中...</span>}</div>
        </div>
        <div className="relative flex-1">
          {loading && nodes.length === 0 ? (<div className="flex h-full items-center justify-center"><div className="flex flex-col items-center gap-3"><div className="seal h-14 w-14 animate-pulse text-xl opacity-50">谱</div><p className="text-sm text-paper-300">正在加载角色数据...</p></div></div>) : error && nodes.length === 0 ? (<div className="flex h-full items-center justify-center p-8"><div className="flex flex-col items-center gap-3 text-center"><div className="seal h-14 w-14 text-xl text-cinnabar-500">!</div><p className="title-xiaowei text-base text-paper-200">数据加载失败</p><p className="max-w-xs text-[12px] text-paper-300">{error}</p><p className="text-[11px] text-paper-300">请确认后端服务运行在 4101 端口</p><button onClick={() => load(nid)} className="mt-2 rounded-stone border border-gold-500/30 bg-ink-800/80 px-4 py-1.5 text-sm text-gold-500 hover:border-gold-500/60 transition-colors">重试</button></div></div>) : (<GraphCanvas nodes={nodes} edges={edges} filter={filter} selectedNodeId={sel} onSelectNode={setSel} />)}
          {!loading && nodes.length > 0 && (<div className="absolute bottom-3 right-4 flex items-center gap-4 rounded-stone border border-gold-500/15 bg-ink-900/80 px-4 py-2"><span className="text-[11px] text-paper-300 tracking-kai">图例：</span>{RELATION_LIST.map((rc) => (<div key={rc.key} className="flex items-center gap-1.5"><svg width="28" height="6"><line x1="0" y1="3" x2="28" y2="3" stroke={rc.color} strokeWidth="2" strokeDasharray={rc.dashArray} /></svg><span className="text-[11px] text-paper-200">{rc.label}</span></div>))}</div>)}
        </div>
      </div>
      <aside className="w-[280px] shrink-0 border-l border-gold-500/15 bg-ink-900/60"><DetailPanel node={selNode} edges={edges} allNodes={nodes} onSelectNode={setSel} className="h-full" /></aside>
    </div>
  );
}
