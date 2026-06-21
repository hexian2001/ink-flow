/**
 * 统一导出: 所有 UI 基础组件
 * 下游业务模块应通过 @ui 引用, 不要直接走相对路径
 */
export { InkButton } from "./InkButton";
export type { InkButtonProps, InkButtonVariant, InkButtonSize } from "./InkButton";

export { GoldCard } from "./GoldCard";
export type { GoldCardProps, GoldCardTone } from "./GoldCard";

export { BrushInput, BrushTextarea } from "./BrushInput";
export type {
  BrushInputProps,
  BrushInputSize,
  BrushTextareaProps,
} from "./BrushInput";

export { SealBadge } from "./SealBadge";
export type { SealBadgeProps, SealTone, SealSize, SealShape } from "./SealBadge";

export { Sidebar, TopNav } from "./Sidebar";
export type { SidebarItem, SidebarProps, TopNavProps } from "./Sidebar";

export { AppLayout } from "./Layout";
export type { AppLayoutProps } from "./Layout";
