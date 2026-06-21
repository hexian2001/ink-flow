export type RelationType = "情感" | "敌对" | "同盟" | "师徒";
export type Faction = "protagonist" | "antagonist" | "mentor" | "ally" | "neutral";
export interface GraphNode { id: string; name: string; description: string; personality: string; role?: string; faction: Faction; x: number; y: number; vx: number; vy: number; fixed?: boolean; hasConflict?: boolean; arc?: { start?: string; middle?: string; end?: string }; }
export interface GraphEdge { id: string; source: string; target: string; type: RelationType; description: string; }
export interface FactionConfig { key: Faction; label: string; color: string; glow: string; gradientFrom: string; gradientTo: string; }
export interface RelationConfig { key: RelationType; label: string; color: string; colorEnd: string; dashArray?: string; icon: string; }
export interface ApiCharacter { id: string; novelId: string; name: string; role?: string; description: string; personality: string; relationships: Array<{ targetId: string; type: string; description: string }>; arc?: { start?: string; middle?: string; end?: string }; createdAt: string; updatedAt: string; }
export interface FilterState { factions: Set<Faction>; relationTypes: Set<RelationType>; searchKeyword: string; }
