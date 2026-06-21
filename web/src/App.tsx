/**
 * App 根组件 — 完整多模块路由
 * T-8: landing/auth/profile/billing/settings + workspace/monitor/graph/consistency
 */

import { useState, useEffect } from "react";
import {
  AppLayout,
  InkButton,
  SealBadge,
  type SidebarItem,
} from "@ui";
import { cn } from "@design";
import { useHashRoute, useAuth } from "@/features/auth";
import { api } from "@/lib/api";

// App-route pages (in-layout)
import Workspace from "@/pages/Workspace";
import Monitor from "@/pages/Monitor";
import GraphPage from "@/pages/graph/GraphPage";
import ConsistencyPage from "@/pages/consistency/ConsistencyPage";
import { NovelListPage } from "@/pages/novels";

// Standalone pages (full-screen, no sidebar)
import { LandingPage } from "@/pages/landing";
import { LoginPage } from "@/pages/auth";
import { RegisterPage } from "@/pages/auth";
import { ProfilePage } from "@/pages/profile";
import { BillingPage } from "@/pages/billing";
import { SettingsPage } from "@/pages/settings";
import { AdminPage } from "@/pages/admin";

type AppRoute = "novels" | "workspace" | "monitor" | "graph" | "consistency";
type StandaloneRoute = "/" | "/login" | "/register" | "/profile" | "/billing" | "/settings" | "/admin";

const NAV_ITEMS: (SidebarItem & { route: AppRoute })[] = [
  { key: "novels", label: "小说管理", meta: "00", route: "novels" },
  { key: "workspace", label: "创作工作台", meta: "01", route: "workspace" },
  { key: "monitor", label: "Agent监控", meta: "02", route: "monitor" },
  { key: "graph", label: "角色图谱", meta: "03", route: "graph" },
  { key: "consistency", label: "逻辑防漂移", meta: "04", route: "consistency" },
];

const ROUTE_META: Record<AppRoute, { title: string; subtitle: string; chapter: string }> = {
  novels: { title: "小说管理", subtitle: "作品集 · 创建 · 删除 · 进入创作", chapter: "零" },
  workspace: { title: "小说创作工作台", subtitle: "三栏协作 · 大纲树 + 编辑器 + AI面板", chapter: "壹" },
  monitor: { title: "Agent实时监控大屏", subtitle: "5 Agent · Token热力 · 任务流转 · 日志流", chapter: "贰" },
  graph: { title: "角色关系图谱", subtitle: "力导向布局 · 阵营聚类 · 水墨晕染", chapter: "叁" },
  consistency: { title: "逻辑防漂移监控", subtitle: "OOC评分 · RAG检索 · 时间线矛盾", chapter: "肆" },
};

const STANDALONE_ROUTES: Set<string> = new Set(["/", "/login", "/register", "/profile", "/billing", "/settings", "/admin"]);

export default function App() {
  const [hashPath, navigate] = useHashRoute();
  const [appRoute, setAppRoute] = useState<AppRoute>("workspace");
  const [backendOnline, setBackendOnline] = useState(false);
  const { isAdmin } = useAuth();

  useEffect(() => {
    api.health().then(() => setBackendOnline(true)).catch(() => setBackendOnline(false));
  }, []);

  // Sync hash → appRoute for in-app pages (e.g. #/monitor, #/graph, #/consistency)
  useEffect(() => {
    const inAppRoutes: AppRoute[] = ["novels", "workspace", "monitor", "graph", "consistency"];
    const seg = hashPath.split("/")[1];
    if (seg && inAppRoutes.includes(seg as AppRoute)) {
      setAppRoute(seg as AppRoute);
    }
  }, [hashPath]);

  // Sync appRoute → hash when sidebar changes
  const handleSelect = (key: string) => {
    const item = NAV_ITEMS.find(i => i.key === key);
    if (item) {
      setAppRoute(item.route);
      navigate(`/${item.route}`);
    }
  };

  // Route to standalone pages by hash
  if (STANDALONE_ROUTES.has(hashPath)) {
    switch (hashPath as StandaloneRoute) {
      case "/":
        return <LandingPage />;
      case "/login":
        return <LoginPage />;
      case "/register":
        return <RegisterPage />;
      case "/profile":
        return <ProfilePage />;
      case "/billing":
        return <BillingPage />;
      case "/settings":
        return <SettingsPage />;
      case "/admin":
        return <AdminPage />;
    }
  }

  // Default: app layout with sidebar navigation
  const meta = ROUTE_META[appRoute];
  const sidebarItems = NAV_ITEMS as SidebarItem[];

  return (
    <AppLayout
      sidebar={sidebarItems}
      activeKey={appRoute}
      onSelect={handleSelect}
      topNav={{
        chapterLabel: meta.chapter,
        title: meta.title,
        subtitle: meta.subtitle,
        actions: (
          <>
            <SealBadge tone={backendOnline ? "blade" : "cinnabar"} shape="banner" size="sm">
              {backendOnline ? "后端在线" : "后端离线"}
            </SealBadge>
            {isAdmin && <InkButton variant="ghost" size="sm" onClick={() => navigate("/admin")}><span className="text-cinnabar-400">管理后台</span></InkButton>}
            <InkButton variant="ghost" size="sm" onClick={() => navigate("/profile")}>个人中心</InkButton>
            {isAdmin && <InkButton variant="ghost" size="sm" onClick={() => { localStorage.removeItem("lingxiao_auth_token"); localStorage.removeItem("lingxiao_auth_user"); navigate("/login"); }}>退出</InkButton>}
            <InkButton variant="primary" size="sm" stamped onClick={() => setAppRoute("workspace")}>进入创作</InkButton>
          </>
        ),
        status: (
          <div className="flex items-center gap-2 text-[11px] data-mono text-paper-300">
            <span className={cn("h-1.5 w-1.5 rounded-full", backendOnline ? "bg-blade-500 animate-pulse" : "bg-cinnabar-500")} />
            5 Agents · {backendOnline ? "在线" : "离线"}
          </div>
        ),
      }}
      footer={
        <div className="flex items-center justify-between">
          <span>Lingxiao Forge · 水墨鎏金 · {new Date().getFullYear()}</span>
          <span className="data-mono">build {import.meta.env.MODE} · route: {appRoute}</span>
        </div>
      }
    >
      {appRoute === "novels" && <NovelListPage />}
      {appRoute === "workspace" && <Workspace />}
      {appRoute === "monitor" && <Monitor />}
      {appRoute === "graph" && <GraphPage />}
      {appRoute === "consistency" && <ConsistencyPage />}
    </AppLayout>
  );
}
