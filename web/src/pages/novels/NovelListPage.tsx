/**
 * NovelListPage — 小说管理页面
 * 从后端 GET /api/v1/novels 获取小说列表
 * 支持创建新小说(POST /api/v1/novels)和删除小说(DELETE /api/v1/novels/:id)
 * 点击卡片跳转到工作台 #/workspace
 */

import { useEffect, useState, useCallback } from "react";
import { cn } from "@design/cn";
import { InkButton, SealBadge } from "@ui";
import { api, type Novel } from "@/lib/api";
import { navigateTo } from "@/features/auth/useHashRoute";

// 扩展 Novel 类型，补充 synopsis/coverColor 等后端字段
interface NovelItem extends Novel {
  synopsis?: string;
  coverColor?: string;
}

const GENRE_LABELS: Record<string, string> = {
  xianxia: "仙侠",
  wuxia: "武侠",
  scifi: "科幻",
  urban: "都市",
  history: "历史",
  mystery: "悬疑",
  romance: "言情",
  fantasy: "奇幻",
};

const COVER_GRADIENTS = [
  "from-gold-600/30 to-cinnabar-600/20",
  "from-blade-600/30 to-gold-600/20",
  "from-cinnabar-600/30 to-blade-600/20",
  "from-gold-500/20 to-ink-700/40",
];

function getCoverGradient(id: string): string {
  const hash = id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return COVER_GRADIENTS[hash % COVER_GRADIENTS.length];
}

function formatDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function NovelListPage() {
  const [novels, setNovels] = useState<NovelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Create form state
  const [formTitle, setFormTitle] = useState("");
  const [formGenre, setFormGenre] = useState("xianxia");
  const [formSynopsis, setFormSynopsis] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadNovels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getNovels();
      const items = Array.isArray(res) ? res : res.items;
      setNovels(items as NovelItem[]);
    } catch (e: any) {
      setError(e?.message || "加载小说列表失败");
      setNovels([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNovels();
  }, [loadNovels]);

  const handleCreate = async () => {
    if (!formTitle.trim()) {
      setCreateError("请输入小说标题");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await api.createNovel({
        title: formTitle.trim(),
        genre: formGenre,
        synopsis: formSynopsis.trim(),
      } as any);
      // Reset form
      setFormTitle("");
      setFormGenre("xianxia");
      setFormSynopsis("");
      setShowCreateForm(false);
      // Reload list
      await loadNovels();
    } catch (e: any) {
      setCreateError(e?.message || "创建失败，请重试");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const BASE = api.base;
      const res = await fetch(`${BASE}/api/v1/novels/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error(`删除失败: ${res.status}`);
      // Remove from list optimistically
      setNovels(prev => prev.filter(n => n.id !== id));
    } catch (e: any) {
      setError(e?.message || "删除失败");
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenNovel = (novel: NovelItem) => {
    // Store selected novel id in sessionStorage for workspace to pick up
    try {
      sessionStorage.setItem("selectedNovelId", novel.id);
    } catch {
      // ignore
    }
    navigateTo("/workspace");
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="title-xiaowei text-3xl text-paper-50">小说管理</h1>
          <p className="mt-1 text-sm text-paper-300 tracking-kai">
            管理你的作品集 · 创建新世界 · {novels.length} 部作品
          </p>
        </div>
        <InkButton
          variant="primary"
          size="md"
          stamped
          onClick={() => setShowCreateForm(v => !v)}
        >
          {showCreateForm ? "收起" : "＋ 新建小说"}
        </InkButton>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <div className="mb-8 rounded-window border border-gold-500/20 bg-ink-800/60 p-6 backdrop-blur-sm">
          <h2 className="mb-4 font-xiaowei text-lg text-gold-500">创建新小说</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-paper-300">标题 *</label>
              <input
                type="text"
                value={formTitle}
                onChange={e => setFormTitle(e.target.value)}
                placeholder="输入小说标题"
                className="w-full rounded-lg border border-gold-500/20 bg-ink-900/60 px-3 py-2 text-sm text-paper-50 outline-none transition-colors placeholder:text-paper-400/50 focus:border-gold-500/50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-paper-300">流派</label>
              <select
                value={formGenre}
                onChange={e => setFormGenre(e.target.value)}
                className="w-full rounded-lg border border-gold-500/20 bg-ink-900/60 px-3 py-2 text-sm text-paper-50 outline-none transition-colors focus:border-gold-500/50"
              >
                {Object.entries(GENRE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-paper-300">简介</label>
              <textarea
                value={formSynopsis}
                onChange={e => setFormSynopsis(e.target.value)}
                placeholder="简述小说核心设定与故事线"
                rows={3}
                className="w-full resize-none rounded-lg border border-gold-500/20 bg-ink-900/60 px-3 py-2 text-sm text-paper-50 outline-none transition-colors placeholder:text-paper-400/50 focus:border-gold-500/50"
              />
            </div>
          </div>
          {createError && (
            <p className="mt-3 text-sm text-cinnabar-400">{createError}</p>
          )}
          <div className="mt-4 flex items-center gap-3">
            <InkButton
              variant="primary"
              size="sm"
              stamped
              onClick={handleCreate}
              disabled={creating}
            >
              {creating ? "创建中…" : "确认创建"}
            </InkButton>
            <InkButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowCreateForm(false);
                setCreateError(null);
              }}
            >
              取消
            </InkButton>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="mb-6 flex items-center justify-between rounded-lg border border-cinnabar-500/30 bg-cinnabar-950/30 px-4 py-3">
          <span className="text-sm text-cinnabar-300">{error}</span>
          <InkButton variant="ghost" size="sm" onClick={() => setError(null)}>关闭</InkButton>
        </div>
      )}

      {/* Novel Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold-500/30 border-t-gold-500" />
          <span className="ml-3 text-sm text-paper-300">加载小说列表…</span>
        </div>
      ) : novels.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-window border border-dashed border-gold-500/20 bg-ink-800/30 py-24">
          <div className="text-4xl text-gold-500/40">📖</div>
          <p className="mt-4 text-sm text-paper-300">还没有作品，点击「新建小说」开始创作</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {novels.map(novel => (
            <div
              key={novel.id}
              className={cn(
                "group relative cursor-pointer overflow-hidden rounded-page border border-gold-500/15 bg-ink-800/40 transition-all duration-300",
                "hover:border-gold-500/40 hover:bg-ink-800/70 hover:shadow-gold-glow"
              )}
              onClick={() => handleOpenNovel(novel)}
            >
              {/* Cover */}
              <div className={cn("relative h-28 bg-gradient-to-br", getCoverGradient(novel.id))}>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="font-xiaowei text-2xl text-paper-50/80">
                    {novel.title.slice(0, 4)}
                  </span>
                </div>
                {novel.genre && (
                  <div className="absolute right-2 top-2">
                    <SealBadge tone="gold" shape="square" size="sm">
                      {GENRE_LABELS[novel.genre] || novel.genre}
                    </SealBadge>
                  </div>
                )}
              </div>

              {/* Body */}
              <div className="p-4">
                <h3 className="mb-1 font-xiaowei text-base text-paper-50 line-clamp-1">
                  {novel.title}
                </h3>
                <p className="mb-3 text-xs leading-relaxed text-paper-300 line-clamp-2">
                  {novel.synopsis || "暂无简介"}
                </p>
                <div className="flex items-center justify-between">
                  <span className="data-mono text-[11px] text-paper-400">
                    {formatDate(novel.createdAt)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(novel.id);
                    }}
                    disabled={deletingId === novel.id}
                    className={cn(
                      "rounded px-2 py-1 text-[11px] transition-colors",
                      "text-cinnabar-400/70 hover:bg-cinnabar-950/40 hover:text-cinnabar-300",
                      "disabled:opacity-40"
                    )}
                  >
                    {deletingId === novel.id ? "删除中…" : "删除"}
                  </button>
                </div>
              </div>

              {/* Hover indicator */}
              <div className="absolute bottom-0 left-0 h-0.5 w-0 bg-gold-500 transition-all duration-500 group-hover:w-full" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
