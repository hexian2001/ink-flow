/**
 * Lingxiao Forge · 水墨鎏金 · 设计 Token (TS 侧镜像)
 *
 * 与 src/styles/tokens.css 保持一一对应, 用于:
 * - 组件 props 静态推导 (variant / color)
 * - Storybook / 文档演示
 * - JS 计算 (如色块叠加、对比度判断)
 *
 * 任何新增 token 需先在 tokens.css 注册, 再同步到此文件。
 */

export const inkColors = {
  950: "#0B0E11",
  900: "#10141A",
  800: "#1a1d23",
  700: "#22262D",
  600: "#2D323B",
  500: "#3D434D",
  400: "#5A626E",
  300: "#8A93A1",
} as const;

export const paperColors = {
  50: "#F5F2E8",
  100: "#E8E4D8",
  200: "#D8D2C2",
  300: "#B8B1A0",
} as const;

export const goldColors = {
  50: "#F4E7C3",
  100: "#E0CB94",
  400: "#D4AF37",
  500: "#C9A86A",
  600: "#A8884A",
  700: "#7C6132",
} as const;

export const cinnabarColors = {
  400: "#F26870",
  500: "#E5484D",
  600: "#B8303A",
} as const;

export const bladeColors = {
  300: "#9AEDD8",
  500: "#5FE0C7",
  600: "#3CB49E",
} as const;

export const palette = {
  ink: inkColors,
  paper: paperColors,
  gold: goldColors,
  cinnabar: cinnabarColors,
  blade: bladeColors,
} as const;

export const fontStack = {
  xiaowei: '"ZCOOL XiaoWei", "Songti SC", "STSong", serif',
  serif: '"Noto Serif SC", "Songti SC", "STSong", serif',
  mono: '"IBM Plex Mono", "JetBrains Mono", "Menlo", monospace',
} as const;

export const radius = {
  edge: 2,
  stone: 4,
  page: 6,
  window: 10,
} as const;

export const shadow = {
  goldGlow:
    "0 0 0 1px rgba(201,168,106,0.35), 0 8px 30px -8px rgba(212,175,55,0.35)",
  inkInset:
    "inset 0 1px 0 rgba(245,242,232,0.04), 0 1px 0 rgba(0,0,0,0.6)",
  cinnabarGlow:
    "0 0 0 1px rgba(229,72,77,0.45), 0 8px 30px -8px rgba(229,72,77,0.45)",
} as const;

export type InkColor = keyof typeof inkColors;
export type PaperColor = keyof typeof paperColors;
export type GoldColor = keyof typeof goldColors;
export type CinnabarColor = keyof typeof cinnabarColors;
export type BladeColor = keyof typeof bladeColors;
export type PaletteName = keyof typeof palette;
