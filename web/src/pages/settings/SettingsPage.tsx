import { useEffect, useState, useCallback } from "react";
import { cn } from "@design/cn";
import { InkButton, BrushInput, SealBadge } from "@ui";
import { useAuth } from "@/features/auth";
import { navigateTo } from "@/features/auth/useHashRoute";
import { api } from "@/lib/api";

type SettingSection = "account" | "appearance" | "ai" | "notifications";

interface LLMModel { id: string; name: string }

interface UserSettings {
  model: string;
  creativity: number;
  maxTokens: number;
  autoSave: boolean;
  inkDensity: number;
  fontScale: number;
  animations: boolean;
  emailNotify: boolean;
  chapterReady: boolean;
  consistencyAlert: boolean;
  marketing: boolean;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  temperature: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
  systemPrompt: string;
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return <button onClick={() => onChange(!checked)} className={cn("relative h-6 w-11 rounded-full transition-colors", checked ? "bg-gold-500/60" : "bg-ink-600")}><span className={cn("absolute top-1 h-4 w-4 rounded-full transition-transform", checked ? "translate-x-6 bg-gold-400" : "translate-x-1 bg-paper-300")} /></button>;
}
function ToggleRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <div className="flex items-center justify-between border-b border-gold-500/5 pb-4 last:border-0 last:pb-0"><div><div className="text-sm text-paper-200">{label}</div><div className="mt-0.5 text-xs text-paper-300">{desc}</div></div><ToggleSwitch checked={checked} onChange={onChange} /></div>;
}

export function SettingsPage() {
  const { user, logout } = useAuth();
  const [section, setSection] = useState<SettingSection>("account");
  const [username, setUsername] = useState(user?.username ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [inkDensity, setInkDensity] = useState(50);
  const [fontScale, setFontScale] = useState(100);
  const [animations, setAnimations] = useState(true);
  const [emailNotify, setEmailNotify] = useState(true);
  const [chapterReady, setChapterReady] = useState(true);
  const [consistencyAlert, setConsistencyAlert] = useState(true);
  const [marketing, setMarketing] = useState(false);

  // AI 配置
  const [models, setModels] = useState<LLMModel[]>([]);
  const [modelsSource, setModelsSource] = useState<"idle" | "loading" | "live" | "preset">("idle");
  const [modelsError, setModelsError] = useState("");
  const [llmBaseUrl, setLlmBaseUrl] = useState("");
  const [llmApiKey, setLlmApiKey] = useState("");
  const [llmModel, setLlmModel] = useState("glm-5.2");
  const [llmProxy, setLlmProxy] = useState("");
  const [temperature, setTemperature] = useState(0.8);
  const [topP, setTopP] = useState(0.9);
  const [frequencyPenalty, setFrequencyPenalty] = useState(0);
  const [presencePenalty, setPresencePenalty] = useState(0);
  const [maxTokens, setMaxTokens] = useState(4000);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [autoSave, setAutoSave] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [toast, setToast] = useState("");
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const token = typeof localStorage !== "undefined" ? localStorage.getItem("lingxiao_auth_token") : null;

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  // 加载用户设置
  useEffect(() => {
    if (!user) {
      const t = setTimeout(() => navigateTo("/login"), 100);
      return () => clearTimeout(t);
    }
    if (!token) return;
    api.getSettings(token).then((raw) => {
      const s = raw as Record<string, unknown>;
      setLlmBaseUrl((s.llmBaseUrl as string) ?? "");
      setLlmApiKey((s.llmApiKey as string) ?? "");
      setLlmModel((s.llmModel as string) ?? "glm-5.2");
      setLlmProxy((s.llmProxy as string) ?? "");
      setTemperature((s.temperature as number) ?? 0.8);
      setTopP((s.topP as number) ?? 0.9);
      setFrequencyPenalty((s.frequencyPenalty as number) ?? 0);
      setPresencePenalty((s.presencePenalty as number) ?? 0);
      setMaxTokens((s.maxTokens as number) ?? 2000);
      setSystemPrompt((s.systemPrompt as string) ?? "");
      setAutoSave((s.autoSave as boolean) ?? true);
      setInkDensity((s.inkDensity as number) ?? 50);
      setFontScale((s.fontScale as number) ?? 100);
      setAnimations((s.animations as boolean) ?? true);
      setEmailNotify((s.emailNotify as boolean) ?? true);
      setChapterReady((s.chapterReady as boolean) ?? true);
      setConsistencyAlert((s.consistencyAlert as boolean) ?? true);
      setMarketing((s.marketing as boolean) ?? false);
    }).catch(() => {});
  }, [user, token]);

  // 加载模型列表 — 用当前填写的 baseUrl/apiKey/proxy 实时拉取
  const loadModels = useCallback(async () => {
    if (!token) return;
    setLoadingModels(true);
    setModelsError("");
    setModelsSource("loading");
    try {
      const resp = await api.llmModels(token, {
        baseUrl: llmBaseUrl || undefined,
        apiKey: llmApiKey || undefined,
        proxy: llmProxy || undefined,
      });
      setModels(resp.models ?? []);
      setModelsSource(resp.source === "live" ? "live" : "preset");
      if (resp.source !== "live" && resp.error) {
        setModelsError(resp.error);
      }
    } catch (e) {
      setModelsSource("preset");
      setModelsError(e instanceof Error ? e.message : "请求失败");
      setModels([]);
    } finally {
      setLoadingModels(false);
    }
  }, [token, llmBaseUrl, llmApiKey, llmProxy]);

  // 进入 AI 配置页时不自动拉取，等用户点「获取模型」

  // 保存 AI 配置
  const handleSaveAI = async () => {
    if (!token) return;
    setSaving(true);
    try {
      await api.saveSettings(token, {
        llmBaseUrl, llmApiKey, llmModel, llmProxy, temperature, topP,
        frequencyPenalty, presencePenalty, maxTokens, systemPrompt, autoSave,
      });
      showToast("AI 配置已保存");
    } catch {
      showToast("保存失败");
    } finally {
      setSaving(false);
    }
  };

  // 测试 LLM 连通性
  const handleTestLLM = async () => {
    if (!token) return;
    setTesting(true);
    setTestResult(null);
    try {
      const resp = await api.llmTest(token, { baseUrl: llmBaseUrl, apiKey: llmApiKey, model: llmModel, proxy: llmProxy });
      if (resp.success) {
        setTestResult({ success: true, message: `连接成功！模型 ${resp.model} 回复：${resp.reply ?? ""}` });
      } else {
        setTestResult({ success: false, message: `连接失败：${resp.error ?? "未知错误"}` });
      }
    } catch (e) {
      setTestResult({ success: false, message: e instanceof Error ? e.message : "请求失败" });
    } finally {
      setTesting(false);
    }
  };

  if (!user) return <div className="flex min-h-screen items-center justify-center bg-ink-950"><p className="text-paper-300">正在跳转登录页...</p></div>;

  const sections: { key: SettingSection; label: string; icon: string }[] = [
    { key: "account", label: "账户信息", icon: "人" },
    { key: "appearance", label: "外观设置", icon: "色" },
    { key: "ai", label: "AI配置", icon: "智" },
    { key: "notifications", label: "通知管理", icon: "讯" },
  ];

  return (
    <div className="min-h-screen bg-ink-950">
      <header className="sticky top-0 z-40 border-b border-gold-500/15 bg-ink-900/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => navigateTo("/")} className="text-xl font-xiaowei text-gold-500">凌霄</button>
            <span className="text-xs text-paper-300">系统设置</span>
          </div>
          <div className="flex items-center gap-3">
            <InkButton variant="ghost" size="sm" onClick={() => navigateTo("/profile")}>← 个人中心</InkButton>
            <InkButton variant="ghost" size="sm" onClick={() => { logout(); navigateTo("/"); }}>退出</InkButton>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-6 px-6 py-8">
        <aside className="hidden w-48 shrink-0 md:block">
          <nav className="space-y-1">
            {sections.map(s => (
              <button key={s.key} onClick={() => setSection(s.key)} className={cn("flex w-full items-center gap-3 rounded-stone px-3 py-2.5 text-sm transition-colors", section === s.key ? "bg-gold-500/15 text-gold-500" : "text-paper-300 hover:bg-gold-500/5 hover:text-paper-100")}>
                <span className="font-xiaowei">{s.icon}</span>{s.label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="mb-4 flex gap-2 overflow-x-auto md:hidden">
          {sections.map(s => <button key={s.key} onClick={() => setSection(s.key)} className={cn("shrink-0 rounded-stone px-3 py-1.5 text-xs", section === s.key ? "bg-gold-500/15 text-gold-500" : "text-paper-300")}>{s.label}</button>)}
        </div>

        <div className="min-w-0 flex-1">
          {toast && <div className="mb-4 rounded-stone border border-blade-500/30 bg-blade-500/10 px-4 py-2 text-sm text-blade-300">✓ {toast}</div>}

          {/* ========== Account ========== */}
          {section === "account" && (
            <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
              <h2 className="mb-6 font-xiaowei text-lg text-paper-50">账户信息</h2>
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-gold-500/40 bg-ink-700 text-2xl font-xiaowei text-gold-500">{user.avatar}</div>
                  <div><InkButton variant="ghost" size="sm">更换头像</InkButton><p className="mt-1 text-xs text-paper-300">支持 JPG/PNG，最大 2MB</p></div>
                </div>
                <div><label className="mb-1.5 block text-xs text-paper-300 tracking-kai">笔名</label><BrushInput size="md" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full max-w-md" /></div>
                <div><label className="mb-1.5 block text-xs text-paper-300 tracking-kai">邮箱</label><div className="flex items-center gap-3"><BrushInput size="md" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full max-w-md" /><SealBadge tone="blade" shape="banner" size="sm">已验证</SealBadge></div></div>
                <div className="flex items-center justify-between rounded-stone border border-gold-500/10 bg-ink-700/30 p-4">
                  <div><div className="text-sm text-paper-200">当前会员</div><div className="mt-0.5 text-xs text-paper-300">{user.plan === "free" ? "免费版" : user.plan === "pro" ? "专业版" : "企业版"}</div></div>
                  <InkButton variant="ghost" size="sm" onClick={() => navigateTo("/billing")}>管理订阅</InkButton>
                </div>
                <div className="pt-2"><InkButton variant="primary" size="md" stamped>保存更改</InkButton></div>
              </div>
            </div>
          )}

          {/* ========== Appearance ========== */}
          {section === "appearance" && (
            <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
              <h2 className="mb-6 font-xiaowei text-lg text-paper-50">外观设置</h2>
              <div className="space-y-6">
                <div><label className="mb-2 block text-xs text-paper-300 tracking-kai">墨色浓度</label><div className="flex gap-2">{[{v:30,l:"淡墨"},{v:50,l:"常规"},{v:80,l:"浓墨"}].map(o=>(<button key={o.v} onClick={()=>setInkDensity(o.v)} className={cn("rounded-stone border px-4 py-2 text-sm transition-colors",inkDensity===o.v?"border-gold-500/50 bg-gold-500/10 text-gold-500":"border-gold-500/15 text-paper-300 hover:border-gold-500/30")}>{o.l}</button>))}</div></div>
                <div><label className="mb-2 block text-xs text-paper-300 tracking-kai">字体大小</label><div className="flex gap-2">{[{v:90,l:"小"},{v:100,l:"中"},{v:120,l:"大"}].map(o=>(<button key={o.v} onClick={()=>setFontScale(o.v)} className={cn("rounded-stone border px-4 py-2 text-sm transition-colors",fontScale===o.v?"border-gold-500/50 bg-gold-500/10 text-gold-500":"border-gold-500/15 text-paper-300 hover:border-gold-500/30")}>{o.l}</button>))}</div></div>
                <div className="flex items-center justify-between"><div><div className="text-sm text-paper-200">水墨动画效果</div><div className="mt-0.5 text-xs text-paper-300">关闭可提升性能</div></div><ToggleSwitch checked={animations} onChange={setAnimations} /></div>
              </div>
            </div>
          )}

          {/* ========== AI Configuration ========== */}
          {section === "ai" && (
            <div className="space-y-6">
              {/* LLM Gateway Connection */}
              <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="font-xiaowei text-lg text-paper-50">LLM 网关配置</h2>
                  <SealBadge tone={modelsSource === "live" ? "blade" : modelsSource === "preset" ? "cinnabar" : modelsSource === "loading" ? "gold" : "gold"} size="sm">
                    {modelsSource === "live" ? `已连接 (${models.length}个模型)` : modelsSource === "preset" ? "未连接" : modelsSource === "loading" ? "获取中..." : "未测试"}
                  </SealBadge>
                </div>
                <div className="space-y-5">
                  {/* Base URL */}
                  <div>
                    <label className="mb-1.5 block text-xs text-paper-300 tracking-kai">API Base URL</label>
                    <input
                      type="text"
                      placeholder="https://api.openai.com/v1"
                      value={llmBaseUrl}
                      onChange={(e) => setLlmBaseUrl(e.target.value)}
                      className="w-full rounded-stone border border-gold-500/20 bg-ink-700/50 px-4 py-2.5 text-sm text-paper-100 outline-none focus:border-gold-500/50"
                    />
                    <p className="mt-1 text-[10px] text-paper-400">兼容 OpenAI 格式的 API 地址。例如：https://api.openai.com/v1 、 http://localhost:11434/v1</p>
                  </div>
                  {/* API Key */}
                  <div>
                    <label className="mb-1.5 block text-xs text-paper-300 tracking-kai">API Key</label>
                    <input
                      type="password"
                      placeholder="sk-...（留空使用系统默认）"
                      value={llmApiKey}
                      onChange={(e) => setLlmApiKey(e.target.value)}
                      className="w-full rounded-stone border border-gold-500/20 bg-ink-700/50 px-4 py-2.5 text-sm text-paper-100 outline-none focus:border-gold-500/50"
                    />
                    <p className="mt-1 text-[10px] text-paper-400">填入你自己的 API Key，留空则使用后端系统默认配置</p>
                  </div>
                  {/* Proxy */}
                  <div>
                    <label className="mb-1.5 block text-xs text-paper-300 tracking-kai">代理地址（可选）</label>
                    <input
                      type="text"
                      placeholder="http://127.0.0.1:7890（留空不使用代理）"
                      value={llmProxy}
                      onChange={(e) => setLlmProxy(e.target.value)}
                      className="w-full rounded-stone border border-gold-500/20 bg-ink-700/50 px-4 py-2.5 text-sm text-paper-100 outline-none focus:border-gold-500/50"
                    />
                    <p className="mt-1 text-[10px] text-paper-400">支持 HTTP/HTTPS/SOCKS 代理，用于访问被墙的 API（如 OpenAI）</p>
                  </div>
                  {/* Model — 可手动输入 + 可从列表选择 */}
                  <div>
                    <label className="mb-1.5 block text-xs text-paper-300 tracking-kai">模型名称</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="输入或选择模型名，如 gpt-4o、glm-5.2"
                        value={llmModel}
                        onChange={(e) => setLlmModel(e.target.value)}
                        className="flex-1 rounded-stone border border-gold-500/20 bg-ink-700/50 px-4 py-2.5 text-sm text-paper-100 outline-none focus:border-gold-500/50"
                      />
                      {models.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => { if (e.target.value) setLlmModel(e.target.value); }}
                          className="rounded-stone border border-gold-500/20 bg-ink-700 px-3 py-2.5 text-sm text-paper-100 outline-none focus:border-gold-500/50"
                        >
                          <option value="">从列表选择...</option>
                          {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                      )}
                      <InkButton variant="ghost" size="md" onClick={loadModels} disabled={loadingModels}>
                        {loadingModels ? "获取中..." : "获取模型列表"}
                      </InkButton>
                    </div>
                    <p className="mt-1 text-[10px] text-paper-400">可手动输入任意模型名，或点击「获取模型列表」从当前配置的 API 拉取可用模型</p>
                    {models.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {models.map(m => (
                          <button
                            key={m.id}
                            onClick={() => setLlmModel(m.id)}
                            className={cn("rounded-stone border px-2.5 py-1 text-xs transition-colors", llmModel === m.id ? "border-gold-500/50 bg-gold-500/10 text-gold-500" : "border-gold-500/15 text-paper-300 hover:border-gold-500/30 hover:text-paper-100")}
                          >
                            {m.id}
                          </button>
                        ))}
                      </div>
                    )}
                    {modelsError && <p className="mt-1.5 text-[10px] text-cinnabar-400">⚠ {modelsError}</p>}
                  </div>
                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-2">
                    <InkButton variant="ghost" size="md" onClick={handleTestLLM} disabled={testing}>
                      {testing ? "测试中..." : "测试连接"}
                    </InkButton>
                    <InkButton variant="primary" size="md" stamped onClick={handleSaveAI} disabled={saving}>
                      {saving ? "保存中..." : "保存配置"}
                    </InkButton>
                  </div>
                  {testResult && (
                    <div className={cn("rounded-stone border px-4 py-3 text-sm", testResult.success ? "border-blade-500/30 bg-blade-500/10 text-blade-300" : "border-cinnabar-500/30 bg-cinnabar-500/10 text-cinnabar-400")}>
                      {testResult.success ? "✓" : "✗"} {testResult.message}
                    </div>
                  )}
                </div>
              </div>

              {/* Generation Parameters */}
              <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
                <h2 className="mb-5 font-xiaowei text-lg text-paper-50">生成参数</h2>
                <div className="space-y-6">
                  {/* Temperature */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs text-paper-300 tracking-kai">Temperature（创造力）</label>
                      <span className="data-mono text-sm text-gold-500">{temperature.toFixed(2)}</span>
                    </div>
                    <input type="range" min={0} max={2} step={0.05} value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} className="w-full accent-gold-500" />
                    <div className="mt-1 flex justify-between text-[10px] text-paper-300"><span>严谨 (0)</span><span>奔放 (2)</span></div>
                  </div>
                  {/* Top P */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs text-paper-300 tracking-kai">Top P（采样范围）</label>
                      <span className="data-mono text-sm text-gold-500">{topP.toFixed(2)}</span>
                    </div>
                    <input type="range" min={0} max={1} step={0.05} value={topP} onChange={(e) => setTopP(Number(e.target.value))} className="w-full accent-gold-500" />
                    <div className="mt-1 flex justify-between text-[10px] text-paper-300"><span>精确 (0.1)</span><span>多样 (1.0)</span></div>
                  </div>
                  {/* Frequency Penalty */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs text-paper-300 tracking-kai">Frequency Penalty（频率惩罚）</label>
                      <span className="data-mono text-sm text-gold-500">{frequencyPenalty.toFixed(2)}</span>
                    </div>
                    <input type="range" min={-2} max={2} step={0.1} value={frequencyPenalty} onChange={(e) => setFrequencyPenalty(Number(e.target.value))} className="w-full accent-gold-500" />
                    <div className="mt-1 flex justify-between text-[10px] text-paper-300"><span>鼓励重复 (-2)</span><span>抑制重复 (2)</span></div>
                  </div>
                  {/* Presence Penalty */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs text-paper-300 tracking-kai">Presence Penalty（存在惩罚）</label>
                      <span className="data-mono text-sm text-gold-500">{presencePenalty.toFixed(2)}</span>
                    </div>
                    <input type="range" min={-2} max={2} step={0.1} value={presencePenalty} onChange={(e) => setPresencePenalty(Number(e.target.value))} className="w-full accent-gold-500" />
                    <div className="mt-1 flex justify-between text-[10px] text-paper-300"><span>鼓励主题 (-2)</span><span>鼓励新主题 (2)</span></div>
                  </div>
                  {/* Max Tokens */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs text-paper-300 tracking-kai">单次生成上限</label>
                      <span className="data-mono text-sm text-gold-500">{maxTokens} tokens</span>
                    </div>
                    <input type="range" min={256} max={32000} step={256} value={maxTokens} onChange={(e) => setMaxTokens(Number(e.target.value))} className="w-full accent-gold-500" />
                    <div className="mt-1 flex justify-between text-[10px] text-paper-300"><span>256</span><span>8192</span></div>
                  </div>
                </div>
              </div>

              {/* System Prompt */}
              <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
                <h2 className="mb-5 font-xiaowei text-lg text-paper-50">系统提示词</h2>
                <div>
                  <label className="mb-1.5 block text-xs text-paper-300 tracking-kai">System Prompt（定义 AI 创作风格）</label>
                  <textarea
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    rows={4}
                    placeholder="你是一位专业的小说创作助手..."
                    className="w-full rounded-stone border border-gold-500/20 bg-ink-700/50 px-4 py-3 text-sm text-paper-100 outline-none focus:border-gold-500/50 resize-none"
                  />
                  <p className="mt-1 text-[10px] text-paper-400">此提示词会作为每次生成的 system message 发送给 LLM</p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div><div className="text-sm text-paper-200">自动保存章节版本</div><div className="mt-0.5 text-xs text-paper-300">每次生成后自动创建版本快照</div></div>
                  <ToggleSwitch checked={autoSave} onChange={setAutoSave} />
                </div>
              </div>
            </div>
          )}

          {/* ========== Notifications ========== */}
          {section === "notifications" && (
            <div className="rounded-window border border-gold-500/15 bg-ink-800/40 p-6">
              <h2 className="mb-6 font-xiaowei text-lg text-paper-50">通知管理</h2>
              <div className="space-y-5">
                <ToggleRow label="邮件通知" desc="接收重要的账户和创作邮件" checked={emailNotify} onChange={setEmailNotify} />
                <ToggleRow label="章节生成完成" desc="当AI完成章节生成时通知你" checked={chapterReady} onChange={setChapterReady} />
                <ToggleRow label="一致性告警" desc="检测到逻辑矛盾或角色OOC时告警" checked={consistencyAlert} onChange={setConsistencyAlert} />
                <ToggleRow label="产品动态" desc="接收新功能和优惠活动通知" checked={marketing} onChange={setMarketing} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
