import type { GraphNode, GraphEdge, ApiCharacter, RelationType } from "./types";
import { normalizeRelationType, inferFaction, API_BASE, DEFAULT_NOVEL_ID } from "./config";
export function buildGraphData(chars: ApiCharacter[]): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const cm = new Map(chars.map((c) => [c.id, c]));
  const nodes: GraphNode[] = chars.map((c) => ({ id: c.id, name: c.name, description: c.description, personality: c.personality, role: c.role, faction: inferFaction(c), x: 0, y: 0, vx: 0, vy: 0, hasConflict: c.relationships.some((r) => normalizeRelationType(r.type) === "敌对"), arc: c.arc }));
  const es = new Set<string>(); const edges: GraphEdge[] = [];
  for (const c of chars) for (const rel of c.relationships) { if (!cm.has(rel.targetId)) continue; const nt = normalizeRelationType(rel.type); if (!nt) continue; const [a, b] = [c.id, rel.targetId].sort(); const k = `${a}::${b}::${nt}`; if (es.has(k)) continue; es.add(k); edges.push({ id: `edge_${k}`, source: c.id, target: rel.targetId, type: nt as RelationType, description: rel.description }); }
  return { nodes, edges };
}
export async function fetchCharacters(novelId: string = DEFAULT_NOVEL_ID): Promise<ApiCharacter[]> { const r = await fetch(`${API_BASE}/novels/${novelId}/characters`); if (!r.ok) throw new Error(`API ${r.status}`); const j = await r.json(); const d = j.data ?? j; const items = d.items ?? d; if (!Array.isArray(items)) throw new Error("API 格式异常"); return items as ApiCharacter[]; }
export async function fetchNovels(): Promise<Array<{ id: string; title: string }>> { const r = await fetch(`${API_BASE}/novels`); if (!r.ok) throw new Error(`API ${r.status}`); const j = await r.json(); const d = j.data ?? j; const items = d.items ?? d; if (!Array.isArray(items)) return []; return items.map((n: any) => ({ id: n.id, title: n.title })); }
