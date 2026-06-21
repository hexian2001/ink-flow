export type Severity = "critical" | "warning" | "info";
export type ConflictType = "setting_drift" | "character_ooc" | "timeline_error" | "logic_gap" | "power_inconsistency";
export interface ConflictItem { id: string; type: ConflictType; location: string; description: string; severity: Severity; detectedAt: string; chapter?: string; }
export interface CharacterScore { characterId: string; name: string; avatar?: string; score: number; issues: string[]; trend: "up" | "down" | "stable"; }
export interface TimelineEvent { id: string; event: string; time: string; chapter: string; consistent: boolean; conflictNote?: string; }
export interface MemoryFragment { id: string; content: string; similarity: number; score: number; source?: string; tags?: string[]; }
export interface ConsistencyCheckResult { conflicts: ConflictItem[]; characterScores: CharacterScore[]; timelineEvents: TimelineEvent[]; memoryFragments: MemoryFragment[]; healthScore: number; checkedAt: string; novelId: string; novelTitle?: string; }
export type HealthLevel = "healthy" | "warning" | "critical";
export function getHealthLevel(score: number): HealthLevel { if (score >= 80) return "healthy"; if (score >= 60) return "warning"; return "critical"; }
export function getSeverityLabel(severity: Severity): string { return { critical: "\u4e25\u91cd", warning: "\u8b66\u544a", info: "\u63d0\u793a" }[severity]; }
export function getConflictTypeLabel(type: ConflictType): string { return { setting_drift: "\u8bbe\u5b9a\u6f02\u79fb", character_ooc: "\u89d2\u8272OOC", timeline_error: "\u65f6\u95f4\u7ebf\u77db\u76fe", logic_gap: "\u903b\u8f91\u6f0f\u6d1e", power_inconsistency: "\u529b\u91cf\u4f53\u7cfb" }[type]; }
