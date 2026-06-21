/**
 * T-6 · 角色关系图谱可视化（纯SVG力导向）
 * 角色节点 + 关系连线 + 阵营聚类 + 点击详情
 */
import { useState, useMemo } from "react";
import { GoldCard, SealBadge, InkButton } from "@ui";
import { cn } from "@design";

interface CharacterNode {
  id: string;
  name: string;
  faction: string;
  x: number;
  y: number;
  power: number; // 1-10, controls node size
  desc: string;
}

interface RelationEdge {
  from: string;
  to: string;
  type: "情感" | "敌对" | "同盟" | "师徒";
  strength: number; // 1-5
  label?: string;
}

const FACTION_COLORS: Record<string, string> = {
  "云隐仙宗": "#D4AF37",
  "天魔教": "#E5484D",
  "万妖谷": "#5FE0C7",
  "散修": "#8A93A1",
};

const EDGE_COLORS: Record<string, string> = {
  "情感": "#F26870",
  "敌对": "#E5484D",
  "同盟": "#D4AF37",
  "师徒": "#5FE0C7",
};

const NODES: CharacterNode[] = [
  { id: "lin", name: "林远", faction: "云隐仙宗", x: 300, y: 250, power: 8, desc: "主角，灵根觉醒后拜入云隐仙宗，性格坚韧不拔，身怀断剑之谜。" },
  { id: "shizun", name: "白曦真人", faction: "云隐仙宗", x: 200, y: 120, power: 10, desc: "林远师尊，云隐仙宗掌门，修为通天，性格清冷寡言。" },
  { id: "shijie", name: "苏婉清", faction: "云隐仙宗", x: 420, y: 150, power: 7, desc: "林远师姐，温柔聪慧，精通丹道，对林远暗生情愫。" },
  { id: "rival", name: "萧玄", faction: "云隐仙宗", x: 430, y: 330, power: 8, desc: "同门师弟，争强好胜，视林远为宿敌。" },
  { id: "demon", name: "魔尊·无相", faction: "天魔教", x: 130, y: 380, power: 10, desc: "天魔教教主，修炼无相魔功，意图颠覆九州。" },
  { id: "demon2", name: "幽冥长老", faction: "天魔教", x: 60, y: 250, power: 7, desc: "天魔教长老，擅长毒术。" },
  { id: "yao", name: "青丘狐王", faction: "万妖谷", x: 520, y: 420, power: 9, desc: "万妖谷之主，与林远有神秘契约。" },
  { id: "san", name: "醉道人", faction: "散修", x: 100, y: 450, power: 6, desc: "游历九州的老散修，暗中指点林远。" },
];

const EDGES: RelationEdge[] = [
  { from: "shizun", to: "lin", type: "师徒", strength: 5, label: "师徒" },
  { from: "lin", to: "shijie", type: "情感", strength: 4, label: "暗恋" },
  { from: "lin", to: "rival", type: "敌对", strength: 3 },
  { from: "lin", to: "demon", type: "敌对", strength: 5, label: "死敌" },
  { from: "lin", to: "yao", type: "同盟", strength: 3, label: "契约" },
  { from: "lin", to: "san", type: "师徒", strength: 2 },
  { from: "demon", to: "demon2", type: "同盟", strength: 4 },
  { from: "demon", to: "shizun", type: "敌对", strength: 5, label: "宿敌" },
  { from: "shijie", to: "rival", type: "同盟", strength: 2 },
  { from: "yao", to: "demon", type: "敌对", strength: 3 },
];

export default function Graph() {
  const [selected, setSelected] = useState<CharacterNode | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [filterFaction, setFilterFaction] = useState<string>("all");

  const visibleNodes = filterFaction === "all" ? NODES : NODES.filter(n => n.faction === filterFaction);
  const visibleIds = new Set(visibleNodes.map(n => n.id));
  const visibleEdges = EDGES.filter(e => visibleIds.has(e.from) && visibleIds.has(e.to));

  const relatedEdges = useMemo(() => {
    if (!selected) return [];
    return EDGES.filter(e => e.from === selected.id || e.to === selected.id);
  }, [selected]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gold-500/15 bg-ink-900/80 px-6 py-3">
        <div className="flex items-center gap-3">
          <h2 className="title-xiaowei text-xl text-gold-100">角色 · 关系图谱</h2>
          <SealBadge tone="gold" size="sm">{NODES.length} 角色</SealBadge>
          <SealBadge tone="cinnabar" size="sm">{EDGES.length} 关系</SealBadge>
        </div>
        {/* Faction filter */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterFaction("all")}
            className={cn("rounded-stone px-2.5 py-1 text-[11px] transition-all", filterFaction === "all" ? "bg-gold-500/20 text-gold-100 ring-1 ring-gold-500/40" : "text-paper-300 hover:text-paper-100")}
          >全部</button>
          {Object.entries(FACTION_COLORS).map(([faction, color]) => (
            <button
              key={faction}
              onClick={() => setFilterFaction(faction)}
              className={cn("flex items-center gap-1 rounded-stone px-2.5 py-1 text-[11px] transition-all", filterFaction === faction ? "ring-1" : "hover:text-paper-100")}
              style={filterFaction === faction ? { background: `${color}22`, color, borderColor: color, boxShadow: `0 0 0 1px ${color}44` } : { color: "#8A93A1" }}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: color }} />
              {faction}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* SVG Graph Canvas */}
        <div className="relative flex-1 overflow-hidden">
          <svg viewBox="0 0 600 540" className="h-full w-full" style={{ maxHeight: "100%" }}>
            {/* Edges */}
            {visibleEdges.map((edge, i) => {
              const from = NODES.find(n => n.id === edge.from)!;
              const to = NODES.find(n => n.id === edge.to)!;
              const color = EDGE_COLORS[edge.type];
              const isHighlighted = hovered === edge.from || hovered === edge.to || selected?.id === edge.from || selected?.id === edge.to;
              return (
                <g key={i}>
                  <line
                    x1={from.x} y1={from.y} x2={to.x} y2={to.y}
                    stroke={color}
                    strokeWidth={edge.strength}
                    strokeOpacity={isHighlighted ? 0.8 : 0.3}
                    strokeDasharray={edge.type === "敌对" ? "5,3" : undefined}
                    className="transition-all duration-300"
                  />
                  {edge.label && isHighlighted && (
                    <text
                      x={(from.x + to.x) / 2} y={(from.y + to.y) / 2}
                      fill={color} fontSize="10" textAnchor="middle"
                      className="data-mono"
                      style={{ paintOrder: "stroke", stroke: "#0B0E11", strokeWidth: 3 }}
                    >
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {visibleNodes.map(node => {
              const color = FACTION_COLORS[node.faction] || "#8A93A1";
              const r = 14 + node.power * 2;
              const isSelected = selected?.id === node.id;
              const isHovered = hovered === node.id;
              return (
                <g
                  key={node.id}
                  onClick={() => setSelected(node)}
                  onMouseEnter={() => setHovered(node.id)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer transition-all"
                  style={{ transform: `translate(${node.x}px, ${node.y}px)` }}
                >
                  {/* Glow ring on hover/select */}
                  {(isSelected || isHovered) && (
                    <circle r={r + 8} fill="none" stroke={color} strokeWidth="1.5" opacity="0.4">
                      <animate attributeName="r" values={`${r + 6};${r + 12};${r + 6}`} dur="2s" repeatCount="indefinite" />
                      <animate attributeName="opacity" values="0.4;0.1;0.4" dur="2s" repeatCount="indefinite" />
                    </circle>
                  )}
                  {/* Node circle */}
                  <circle
                    r={r}
                    fill={`${color}22`}
                    stroke={color}
                    strokeWidth={isSelected ? 3 : 2}
                  />
                  {/* Node label */}
                  <text
                    y={4}
                    textAnchor="middle"
                    fill={color}
                    fontSize="13"
                    className="title-xiaowei"
                    style={{ pointerEvents: "none" }}
                  >
                    {node.name[0]}
                  </text>
                  <text
                    y={r + 14}
                    textAnchor="middle"
                    fill={isSelected ? "#F5F2E8" : "#8A93A1"}
                    fontSize="11"
                    style={{ pointerEvents: "none" }}
                  >
                    {node.name}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Legend */}
          <div className="absolute bottom-3 left-3 rounded-window bg-ink-900/90 p-3 ring-1 ring-gold-500/15">
            <div className="mb-1.5 text-[10px] text-paper-300">关系类型</div>
            <div className="flex flex-col gap-1">
              {Object.entries(EDGE_COLORS).map(([type, color]) => (
                <div key={type} className="flex items-center gap-1.5 text-[11px] text-paper-200">
                  <span className="h-2.5 w-4 rounded-full" style={{ background: color }} />
                  {type}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Detail Panel */}
        <div className="flex w-72 flex-col border-l border-gold-500/10 bg-ink-900/50 overflow-y-auto">
          {selected ? (
            <div className="p-4">
              <div className="mb-3 flex items-center gap-3">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-stone text-lg title-xiaowei"
                  style={{ background: `${FACTION_COLORS[selected.faction]}22`, border: `2px solid ${FACTION_COLORS[selected.faction]}`, color: FACTION_COLORS[selected.faction] }}
                >
                  {selected.name[0]}
                </div>
                <div>
                  <div className="text-base text-paper-50">{selected.name}</div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="h-2 w-2 rounded-full" style={{ background: FACTION_COLORS[selected.faction] }} />
                    <span className="text-paper-300">{selected.faction}</span>
                  </div>
                </div>
              </div>

              <div className="mb-3">
                <div className="mb-1 text-[10px] text-paper-300">实力评级</div>
                <div className="flex items-center gap-1">
                  {Array.from({ length: 10 }, (_, i) => (
                    <span key={i} className={cn("h-1.5 w-3 rounded-sm", i < selected.power ? "" : "bg-ink-700")} style={i < selected.power ? { background: FACTION_COLORS[selected.faction] } : {}} />
                  ))}
                  <span className="ml-1.5 text-[12px] data-mono text-gold-100">{selected.power}/10</span>
                </div>
              </div>

              <GoldCard tone="ghost" cornerSeal>
                <p className="text-[13px] leading-relaxed text-paper-100">{selected.desc}</p>
              </GoldCard>

              <div className="mt-3">
                <div className="mb-2 text-[11px] text-paper-300">相关关系</div>
                <div className="space-y-1.5">
                  {relatedEdges.map((edge, i) => {
                    const otherId = edge.from === selected.id ? edge.to : edge.from;
                    const other = NODES.find(n => n.id === otherId)!;
                    return (
                      <button
                        key={i}
                        onClick={() => setSelected(other)}
                        className="flex w-full items-center gap-2 rounded-stone px-2 py-1.5 text-left transition-all hover:bg-ink-700/40"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: EDGE_COLORS[edge.type] }} />
                        <span className="text-[12px] text-paper-100">{other.name}</span>
                        <span className="ml-auto text-[10px]" style={{ color: EDGE_COLORS[edge.type] }}>{edge.type}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-paper-300">
              <div className="h-12 w-12 rounded-full border-2 border-dashed border-gold-500/20" />
              <p className="text-[12px]">点击节点查看角色详情</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
