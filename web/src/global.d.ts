/**
 * 全局环境声明 (补充)
 *
 * 注意: react / react-dom / DOM 等基础类型由 @types/react 自动接管,
 * 这里只放 @types 包里没有的辅助声明, 不重复声明 react。
 *
 * 一旦 npm install 完整, 这个文件不会与 @types/* 冲突, 只是补充。
 */

// ---------- Vite 客户端类型 (CSS Modules / HMR / import.meta.env) ----------
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly MODE: string;
  readonly DEV: boolean;
  readonly PROD: boolean;
  readonly SSR: boolean;
  readonly BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// ---------- Node 内置模块 (vite.config.ts 等需要, 实际项目应安装 @types/node) ----------
declare module "node:path" {
  export function resolve(...parts: string[]): string;
  export function join(...parts: string[]): string;
  export function dirname(p: string): string;
  export function basename(p: string, ext?: string): string;
  export function extname(p: string): string;
  export const sep: string;
  export const delimiter: string;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
  export function pathToFileURL(path: string): URL;
}

declare module "node:fs" {
  export function readFileSync(
    path: string,
    encoding?: "utf8" | "utf-8" | null,
  ): string;
  export function existsSync(path: string): boolean;
}
