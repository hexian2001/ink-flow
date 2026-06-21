/**
 * 设计系统统一入口
 *  - cn: className 合并工具
 *  - tokens: 颜色/字体/阴影/圆角常量
 *  - palette: 调色板分组对象
 */
export { cn } from "./cn";
export {
  palette,
  inkColors,
  paperColors,
  goldColors,
  cinnabarColors,
  bladeColors,
  fontStack,
  radius,
  shadow,
} from "./tokens";
export type {
  InkColor,
  PaperColor,
  GoldColor,
  CinnabarColor,
  BladeColor,
  PaletteName,
} from "./tokens";
