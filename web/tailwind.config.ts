import type { Config } from "tailwindcss";

/**
 * Lingxiao Forge · 水墨鎏金 · Tailwind 设计 Token
 * 调色板: 墨色 / 纸白 / 哑光金 / 朱砂红 / 青锋
 * 字体: ZCOOL XiaoWei · Noto Serif SC · IBM Plex Mono
 *
 * 配套 CSS 变量定义在 src/styles/tokens.css，本配置只做 Tailwind 入口映射，
 * 避免双源真理。fonts 通过 @layer base / fontFamily 暴露给 Tailwind class。
 */
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0B0E11", // 深墨底 (主背景)
          900: "#10141A", // 暗色卡背景
          800: "#1a1d23", // 浅墨 (次级背景 / 卡片)
          700: "#22262D", // 墨面浮起
          600: "#2D323B", // 分隔灰
          500: "#3D434D", // 边线
          400: "#5A626E", // 次要文
          300: "#8A93A1", // 弱化文
        },
        paper: {
          50: "#F5F2E8", // 纸白 (主前景)
          100: "#E8E4D8", // 米白
          200: "#D8D2C2", // 灰纸
          300: "#B8B1A0", // 暗纸
        },
        gold: {
          50: "#F4E7C3", // 亮金高光
          100: "#E0CB94", // 浅金
          400: "#D4AF37", // 标准金 (luxe)
          500: "#C9A86A", // 哑光金 (主金色)
          600: "#A8884A", // 深金
          700: "#7C6132", // 古铜金
        },
        cinnabar: {
          400: "#F26870", // 朱砂高光
          500: "#E5484D", // 朱砂红 (警示 / 强调)
          600: "#B8303A", // 深朱砂
        },
        blade: {
          300: "#9AEDD8", // 亮青锋
          500: "#5FE0C7", // 青锋 (强调 / 成功)
          600: "#3CB49E", // 深青锋
        },
      },
      fontFamily: {
        // ZCOOL XiaoWei: 标题/装饰/印章 — 衬线 + 楷意
        xiaowei: ['"ZCOOL XiaoWei"', "serif"],
        // Noto Serif SC: 正文 / 阅读
        serif: ['"Noto Serif SC"', "Songti SC", "STSong", "serif"],
        // IBM Plex Mono: 数据 / 代码 / 章节号
        mono: ['"IBM Plex Mono"', "JetBrains Mono", "monospace"],
      },
      fontSize: {
        // 章节号 / 印章专属大尺寸
        seal: ["2.25rem", { lineHeight: "1.1", letterSpacing: "0.04em" }],
        // 数据展示
        data: ["1.75rem", { lineHeight: "1.2", letterSpacing: "0.02em" }],
      },
      letterSpacing: {
        seal: "0.18em",
        kai: "0.08em",
      },
      borderRadius: {
        // 中式刻度: 直角/砚/纸/窗, 替代通用大圆角
        edge: "2px",
        stone: "4px",
        page: "6px",
        window: "10px",
        full: "9999px",
      },
      boxShadow: {
        // 金边外发光 — 用于按钮/卡片悬浮
        "gold-glow":
          "0 0 0 1px rgba(201,168,106,0.35), 0 8px 30px -8px rgba(212,175,55,0.35)",
        // 墨色内陷 — 用于卡槽
        "ink-inset":
          "inset 0 1px 0 rgba(245,242,232,0.04), 0 1px 0 rgba(0,0,0,0.6)",
        // 朱砂警示
        "cinnabar-glow":
          "0 0 0 1px rgba(229,72,77,0.45), 0 8px 30px -8px rgba(229,72,77,0.45)",
      },
      backgroundImage: {
        // 纸面噪点 (用 SVG 编码内联) — 全局氛围层
        "paper-grain":
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.96  0 0 0 0 0.94  0 0 0 0 0.88  0 0 0 0.045 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
        // 哑光金渐变描边
        "gold-foil":
          "linear-gradient(135deg,#E0CB94 0%,#C9A86A 35%,#D4AF37 55%,#A8884A 100%)",
        // 朱砂印章渐变
        "seal-red":
          "linear-gradient(135deg,#F26870 0%,#E5484D 50%,#B8303A 100%)",
        // 墨色径向 (页面氛围)
        "ink-radial":
          "radial-gradient(ellipse at 20% 0%,rgba(201,168,106,0.08) 0%,rgba(11,14,17,0) 55%),radial-gradient(ellipse at 90% 100%,rgba(95,224,199,0.05) 0%,rgba(11,14,17,0) 60%)",
        // 笔触扫光 (hover 用)
        "brush-sweep":
          "linear-gradient(90deg,transparent 0%,rgba(201,168,106,0.18) 50%,transparent 100%)",
      },
      keyframes: {
        // 笔触入场 (透明度 + 横向位移模拟毛笔扫过)
        "brush-in": {
          "0%": { opacity: "0", transform: "translateX(-12px) scaleX(0.4)" },
          "60%": { opacity: "1", transform: "translateX(2px) scaleX(1.05)" },
          "100%": { opacity: "1", transform: "translateX(0) scaleX(1)" },
        },
        // 印章落印 (缩放 + 旋转)
        "seal-stamp": {
          "0%": { opacity: "0", transform: "scale(1.4) rotate(-6deg)" },
          "70%": { opacity: "1", transform: "scale(0.94) rotate(1deg)" },
          "100%": { opacity: "1", transform: "scale(1) rotate(0)" },
        },
        // 金箔闪烁
        "gold-shimmer": {
          "0%,100%": { filter: "brightness(1) saturate(1)" },
          "50%": { filter: "brightness(1.18) saturate(1.2)" },
        },
      },
      animation: {
        "brush-in": "brush-in 600ms cubic-bezier(0.2,0.7,0.2,1) both",
        "seal-stamp": "seal-stamp 480ms cubic-bezier(0.2,1.4,0.3,1) both",
        "gold-shimmer": "gold-shimmer 3.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
