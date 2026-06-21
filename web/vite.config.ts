import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Lingxiao Forge · 水墨鎏金前端工程 Vite 配置
// - 路径别名 @ -> src, 方便后续业务模块引用设计系统与组件
// - 内置 React 插件与 SVG 组件化
// - 开发服务器: 0.0.0.0 + 5173 (容器/远程可达)
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@design": path.resolve(__dirname, "src/design-system"),
      "@ui": path.resolve(__dirname, "src/components/ui"),
      "@styles": path.resolve(__dirname, "src/styles"),
      "@features": path.resolve(__dirname, "src/features"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: false,
  },
  build: {
    target: "es2020",
    sourcemap: true,
    cssCodeSplit: true,
  },
});
