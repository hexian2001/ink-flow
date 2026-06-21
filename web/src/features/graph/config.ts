import type { FactionConfig, RelationConfig, RelationType, Faction, ApiCharacter } from "./types";
export const FACTION_CONFIGS: Record<Faction, FactionConfig> = {
  protagonist: { key: "protagonist", label: "主角", color: "#C9A86A", glow: "rgba(201,168,106,0.5)", gradientFrom: "#D4AF37", gradientTo: "#7C6132" },
  antagonist: { key: "antagonist", label: "反派", color: "#E5484D", glow: "rgba(229,72,77,0.5)", gradientFrom: "#F26870", gradientTo: "#B8303A" },
  mentor: { key: "mentor", label: "师门", color: "#5FE0C7", glow: "rgba(95,224,199,0.5)", gradientFrom: "#9AEDD8", gradientTo: "#3CB49E" },
  ally: { key: "ally", label: "盟友", color: "#8A93A1", glow: "rgba(138,147,161,0.4)", gradientFrom: "#B8B1A0", gradientTo: "#5A626E" },
  neutral: { key: "neutral", label: "中立", color: "#5A626E", glow: "rgba(90,98,110,0.3)", gradientFrom: "#8A93A1", gradientTo: "#3D434D" },
};
export const RELATION_CONFIGS: Record<RelationType, RelationConfig> = {
  情感: { key: "情感", label: "情感", color: "#F26870", colorEnd: "#B8303A", icon: "♥" },
  敌对: { key: "敌对", label: "敌对", color: "#E5484D", colorEnd: "#8B0000", dashArray: "6,4", icon: "⚔" },
  同盟: { key: "同盟", label: "同盟", color: "#D4AF37", colorEnd: "#7C6132", icon: "◇" },
  师徒: { key: "师徒", label: "师徒", color: "#5FE0C7", colorEnd: "#3CB49E", dashArray: "2,3", icon: "◆" },
};
export const FACTION_LIST: FactionConfig[] = [FACTION_CONFIGS.protagonist, FACTION_CONFIGS.antagonist, FACTION_CONFIGS.mentor, FACTION_CONFIGS.ally, FACTION_CONFIGS.neutral];
export const RELATION_LIST: RelationConfig[] = [RELATION_CONFIGS.情感, RELATION_CONFIGS.敌对, RELATION_CONFIGS.同盟, RELATION_CONFIGS.师徒];
export function normalizeRelationType(raw: string): RelationType | null { const l = raw.toLowerCase(); if (l.includes("师") || l.includes("徒")) return "师徒"; if (l.includes("敌") || l.includes("仇")) return "敌对"; if (l.includes("盟") || l.includes("友") || l.includes("同")) return "同盟"; return "情感"; }
export function inferFaction(c: Pick<ApiCharacter, "name" | "description" | "personality" | "relationships">): Faction { if (c.name === "林青锋") return "protagonist"; if (c.name === "苏长庚") return "mentor"; if (c.name === "余晚棠" || c.name === "周野") return "ally"; const t = `${c.name} ${c.description} ${c.personality}`; if (t.includes("师父") || t.includes("长老")) return "mentor"; if (t.includes("敌") || t.includes("魔")) return "antagonist"; if (t.includes("友") || t.includes("同盟") || t.includes("并肩")) return "ally"; return "neutral"; }
export const API_BASE = "http://127.0.0.1:4101/api/v1";
export const DEFAULT_NOVEL_ID = "nov_demo_jiuzhou";
