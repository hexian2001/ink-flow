import { useState, useEffect } from 'react';
import { cn } from '@design/cn';
import { InkButton, GoldCard, SealBadge, BrushTextarea } from '@ui';
import type { AgentInfo, NovelDocument, DocumentType } from '../../features/novel/types';

const DOC_TYPE_LABEL: Record<string, string> = {
  worldview: '世界观',
  outline: '大纲',
  architecture: '架构',
  character: '角色',
  timeline: '时间线',
  note: '笔记',
};

interface AIPanelProps {
  agents: AgentInfo[];
  activeChapterId: string | null;
  novelId: string;
  editorMode?: 'chapter' | 'document';
  activeDoc?: NovelDocument | null;
  generating: boolean;
  streamText: string;
  onGenerate: (agentId: string, prompt: string, params: Record<string, unknown>) => void;
  onDocGenerate?: (type: DocumentType, prompt: string, params: { temperature: number; maxTokens: number }) => void;
  onStop: () => void;
  agentStatusMap: Record<string, string>;
}

export function AIPanel({
  agents, activeChapterId, novelId, editorMode = 'chapter', activeDoc,
  generating, streamText, onGenerate, onDocGenerate, onStop, agentStatusMap
}: AIPanelProps) {
  const [selectedAgent, setSelectedAgent] = useState('chapter');
  const [prompt, setPrompt] = useState('');
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(4000);

  useEffect(() => {
    if (agents.length > 0 && !agents.find(a => a.id === selectedAgent)) setSelectedAgent(agents[0].id);
  }, [agents, selectedAgent]);

  const sc: Record<string, string> = { idle: 'bg-paper-300', running: 'bg-blade-500 animate-pulse', error: 'bg-cinnabar-500', offline: 'bg-ink-500' };

  const isDocMode = editorMode === 'document' && activeDoc;
  const canGenerate = isDocMode ? !!activeDoc : !!activeChapterId;

  const handleStart = () => {
    if (!prompt.trim() || generating) return;
    if (isDocMode && activeDoc && onDocGenerate) {
      onDocGenerate(activeDoc.type, prompt.trim(), { temperature, maxTokens });
    } else if (!isDocMode && activeChapterId) {
      onGenerate(selectedAgent, prompt.trim(), { temperature, maxTokens });
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-gold-500/15 px-4 py-3">
        <span className="title-xiaowei text-sm text-gold-500">AI 生成面板</span>
        {isDocMode && activeDoc && (
          <SealBadge tone="gold" size="sm">{DOC_TYPE_LABEL[activeDoc.type] || '文档'}模式</SealBadge>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {/* Agent selection — only in chapter mode */}
        {!isDocMode && (
          <div className="mb-4">
            <div className="mb-2 text-[11px] text-gold-500/70">选择 Agent</div>
            <div className="space-y-1.5">
              {agents.map(a => {
                const sel = a.id === selectedAgent;
                const ls = agentStatusMap[a.id] || a.status;
                return (
                  <div key={a.id} onClick={() => !generating && setSelectedAgent(a.id)}
                    className={cn('cursor-pointer rounded-stone border px-3 py-2 transition-all', sel ? 'border-gold-500/50 bg-ink-800/80' : 'border-gold-500/15 hover:border-gold-500/30', generating && 'cursor-not-allowed opacity-50')}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={cn('h-1.5 w-1.5 rounded-full', sc[ls] || 'bg-paper-300')} />
                        <span className="text-[13px] text-paper-100">{a.nameZh}</span>
                      </div>
                      {sel && <SealBadge tone="gold" size="sm">已选</SealBadge>}
                    </div>
                    <div className="mt-0.5 ml-3.5 text-[10px] text-paper-300/60">{a.role}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Doc mode info */}
        {isDocMode && activeDoc && (
          <div className="mb-4 rounded-stone border border-gold-500/20 bg-ink-800/40 px-3 py-2">
            <div className="text-[11px] text-gold-500/70">当前文档</div>
            <div className="mt-1 text-sm text-paper-100">{activeDoc.title}</div>
            <div className="mt-0.5 text-[10px] text-paper-300/50">
              类型：{DOC_TYPE_LABEL[activeDoc.type] || activeDoc.type} · {activeDoc.content.length} 字
            </div>
          </div>
        )}

        <div className="mb-4">
          <BrushTextarea label="创作指令" placeholder={isDocMode ? `描述你希望生成的${DOC_TYPE_LABEL[activeDoc?.type || 'note'] || ''}内容…（留空则自动生成）` : '描述你希望AI生成的内容…'} value={prompt} onChange={e => setPrompt(e.target.value)} rows={4} maxCount={500} />
        </div>
        <div className="mb-4 space-y-3">
          <div className="text-[11px] text-gold-500/70">生成参数</div>
          <div>
            <div className="mb-1 flex justify-between text-[10px] text-paper-300"><span>温度 (创造性)</span><span className="data-mono text-gold-400">{temperature.toFixed(1)}</span></div>
            <input type="range" min="0" max="1" step="0.1" value={temperature} onChange={e => setTemperature(parseFloat(e.target.value))} disabled={generating} className="w-full accent-gold-500" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[10px] text-paper-300"><span>最大长度</span><span className="data-mono text-gold-400">{maxTokens}</span></div>
            <input type="range" min="500" max="32000" step="500" value={maxTokens} onChange={e => setMaxTokens(parseInt(e.target.value))} disabled={generating} className="w-full accent-gold-500" />
          </div>
        </div>
        <div className="mb-4 flex gap-2">
          {generating ? <InkButton variant="cinnabar" size="md" onClick={onStop} className="flex-1">停止生成</InkButton>
            : <InkButton variant="primary" size="md" onClick={handleStart} disabled={!prompt.trim() || !canGenerate} className="flex-1">开始生成</InkButton>}
        </div>
        {!canGenerate && (
          <div className="mb-3 text-center text-[10px] text-cinnabar-400/70">
            {isDocMode ? '请先在左侧选择文档' : '请先在左侧选择章节'}
          </div>
        )}
        {(generating || streamText) && (
          <GoldCard tone="default" cornerSeal className="mb-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] text-gold-500">{generating ? '生成中…' : '生成结果'}</span>
              {generating && <span className="flex items-center gap-1 text-[10px] text-blade-500"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blade-500" />流式输出</span>}
            </div>
            <div className="max-h-64 overflow-y-auto whitespace-pre-wrap text-[13px] leading-[1.8] text-paper-100" style={{ fontFamily: 'var(--font-kai)' }}>
              {streamText}
              {generating && <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-blade-500 align-middle" />}
            </div>
          </GoldCard>
        )}
      </div>
    </div>
  );
}
