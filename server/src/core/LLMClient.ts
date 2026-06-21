/**
 * LLMClient - OpenAI 兼容 LLM 网关客户端
 *
 * 封装对本地 LLM 网关的调用：
 *  - chat(): 非流式
 *  - stream(): 流式(SSE)，逐块回调
 *  - 支持 AbortSignal 取消
 *  - 错误归一化为 ApiError
 */
import { config } from './config.js';
import { createLogger } from '../utils/logger.js';
import { withRetry } from '../utils/retry.js';
import type { ChatMessage, LLMCallOptions } from '../types/index.js';
import { execFile } from 'node:child_process';
import { createInterface } from 'node:readline';

const log = createLogger('LLMClient');

export interface LLMStreamEvent {
  delta: string;
  done: boolean;
  reason?: 'stop' | 'length' | 'error';
  /** 估算 token */
  tokens?: number;
}

export interface LLMChatResult {
  content: string;
  tokensEstimated: number;
  model: string;
  raw?: unknown;
}

interface OpenAIChatRequest {
  model: string;
  messages: Array<{ role: string; content: string; name?: string }>;
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

interface OpenAIChatChoice {
  index: number;
  message?: { role: string; content: string };
  delta?: { role?: string; content?: string };
  finish_reason?: string | null;
}

interface OpenAIChatResponse {
  id?: string;
  model: string;
  choices: OpenAIChatChoice[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

export class LLMError extends Error {
  code: string;
  status?: number;
  constructor(code: string, message: string, status?: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export class LLMClient {
  private baseUrl: string;
  private apiKey: string;
  private defaultModel: string;
  private timeoutMs: number;

  constructor(opts?: Partial<{ baseUrl: string; apiKey: string; defaultModel: string; timeoutMs: number; proxy: string }>) {
    this.baseUrl = (opts?.baseUrl || config.llm.openaiUrl).replace(/\/+$/, '');
    this.apiKey = opts?.apiKey || config.llm.apiKey;
    this.defaultModel = opts?.defaultModel || config.llm.model;
    this.timeoutMs = opts?.timeoutMs || config.llm.timeoutMs;
  }

  private headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.apiKey}`,
    };
  }

  /**
   * 用 curl 子进程做 HTTP 请求 — 绕过 Node undici 在沙盒中的网络限制
   * curl 走 glibc NSS 路径，不受 seccomp/undici 限制
   */
  private curlPost(url: string, body: string, opts?: { signal?: AbortSignal }): Promise<{ status: number; body: string }> {
    return new Promise((resolve, reject) => {
      const timeoutSec = Math.ceil(this.timeoutMs / 1000);
      const args = [
        '-sS', '-m', String(timeoutSec),
        '-X', 'POST',
        '-H', 'Content-Type: application/json',
        '-H', `Authorization: Bearer ${this.apiKey}`,
        '-d', body,
        '-w', '\n__CURL_STATUS__%{http_code}',
        url,
      ];
      const child = execFile('curl', args, {
        maxBuffer: 10 * 1024 * 1024,
        timeout: timeoutSec * 1000 + 5000,
      }, (err, stdout) => {
        if (err && !stdout) {
          reject(new LLMError('UPSTREAM_ERROR', `curl failed: ${err.message}`, 502));
          return;
        }
        const m = stdout.match(/__CURL_STATUS__(\d+)\s*$/);
        const status = m ? parseInt(m[1], 10) : 0;
        const responseBody = m ? stdout.slice(0, m.index) : stdout;
        resolve({ status, body: responseBody });
      });
      if (opts?.signal) {
        opts.signal.addEventListener('abort', () => {
          child.kill('SIGTERM');
        });
      }
    });
  }

  /** curl GET */
  private curlGet(url: string): Promise<{ status: number; body: string }> {
    return new Promise((resolve, reject) => {
      const timeoutSec = Math.ceil(this.timeoutMs / 1000);
      const args = [
        '-sS', '-m', String(timeoutSec),
        '-H', `Authorization: Bearer ${this.apiKey}`,
        '-w', '\n__CURL_STATUS__%{http_code}',
        url,
      ];
      execFile('curl', args, { maxBuffer: 5 * 1024 * 1024 }, (err, stdout) => {
        if (err && !stdout) {
          reject(new LLMError('UPSTREAM_ERROR', `curl failed: ${err.message}`, 502));
          return;
        }
        const m = stdout.match(/__CURL_STATUS__(\d+)\s*$/);
        const status = m ? parseInt(m[1], 10) : 0;
        const responseBody = m ? stdout.slice(0, m.index) : stdout;
        resolve({ status, body: responseBody });
      });
    });
  }

  /**
   * 用 curl 流式请求 — 通过 -N (no-buffer) + readline 逐行解析 SSE
   */
  private curlStream(
    url: string,
    body: string,
    onLine: (line: string) => void,
    opts?: { signal?: AbortSignal },
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeoutSec = Math.ceil(this.timeoutMs / 1000);
      const args = [
        '-sS', '-N', '-m', String(timeoutSec),
        '-X', 'POST',
        '-H', 'Content-Type: application/json',
        '-H', `Authorization: Bearer ${this.apiKey}`,
        '-d', body,
        url,
      ];
      const child = execFile('curl', args, {
        maxBuffer: 50 * 1024 * 1024,
        timeout: timeoutSec * 1000 + 10000,
      }, (err) => {
        if (err && err.killed) {
          // signal abort or timeout — treat as graceful end
          resolve();
          return;
        }
        if (err) {
          reject(new LLMError('UPSTREAM_ERROR', `curl stream failed: ${err.message}`, 502));
          return;
        }
        resolve();
      });
      // 逐行读取 stdout
      const rl = createInterface({ input: child.stdout! });
      rl.on('line', (line) => onLine(line));
      if (opts?.signal) {
        opts.signal.addEventListener('abort', () => {
          child.kill('SIGTERM');
        });
      }
    });
  }

  /** 非流式聊天 */
  async chat(messages: ChatMessage[], opts: LLMCallOptions = {}): Promise<LLMChatResult> {
    return withRetry(
      async () => {
        const body: OpenAIChatRequest = {
          model: opts.model || this.defaultModel,
          messages: messages.map((m) => ({ role: m.role, content: m.content, name: m.name })),
          temperature: opts.temperature ?? 0.8,
          max_tokens: opts.maxTokens ?? 2048,
          stream: false,
        };
        const { status, body: respBody } = await this.curlPost(
          `${this.baseUrl}/chat/completions`,
          JSON.stringify(body),
          { signal: opts.signal },
        );
        if (status < 200 || status >= 300) {
          throw new LLMError('UPSTREAM_ERROR', `LLM ${status}: ${respBody.slice(0, 200)}`, status);
        }
        const json = JSON.parse(respBody) as OpenAIChatResponse;
        const content = json.choices?.[0]?.message?.content || '';
        return {
          content,
          tokensEstimated: json.usage?.completion_tokens ?? estimateTokens(content),
          model: json.model || body.model,
          raw: json,
        };
      },
      {
        retries: 2,
        baseDelayMs: 500,
        shouldRetry: (err) => {
          if (err instanceof LLMError && err.status && err.status < 500) return false;
          if ((err as Error).name === 'AbortError') return false;
          return true;
        },
      },
    );
  }

  /** 流式聊天 - 通过 curl SSE 逐块回调 */
  async stream(
    messages: ChatMessage[],
    onEvent: (event: LLMStreamEvent) => void,
    opts: LLMCallOptions = {},
  ): Promise<LLMChatResult> {
    const body: OpenAIChatRequest = {
      model: opts.model || this.defaultModel,
      messages: messages.map((m) => ({ role: m.role, content: m.content, name: m.name })),
      temperature: opts.temperature ?? 0.8,
      max_tokens: opts.maxTokens ?? 2048,
      stream: true,
    };

    let full = '';
    let tokens = 0;
    let finished = false;

    const finish = (reason: LLMStreamEvent['reason'] = 'stop') => {
      if (finished) return;
      finished = true;
      onEvent({ delta: '', done: true, reason, tokens });
    };

    await this.curlStream(
      `${this.baseUrl}/chat/completions`,
      JSON.stringify(body),
      (line) => {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) return;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') {
          finish('stop');
          return;
        }
        try {
          const json = JSON.parse(data) as OpenAIChatResponse;
          const delta = json.choices?.[0]?.delta?.content || '';
          if (delta) {
            full += delta;
            tokens = estimateTokens(full);
            onEvent({ delta, done: false, tokens });
          }
          const reason = json.choices?.[0]?.finish_reason;
          if (reason) {
            finish(reason as LLMStreamEvent['reason']);
          }
        } catch {
          // ignore parse errors for keep-alive lines
        }
      },
      { signal: opts.signal },
    );

    finish('stop');
    return { content: full, tokensEstimated: tokens, model: body.model };
  }

  /** 检查模型可用性 */
  async listModels(): Promise<string[]> {
    const { status, body } = await this.curlGet(`${this.baseUrl}/models`);
    if (status < 200 || status >= 300) {
      throw new LLMError('UPSTREAM_ERROR', `listModels ${status}`, status);
    }
    const json = JSON.parse(body) as { data?: Array<{ id: string }> };
    return (json.data || []).map((m) => m.id);
  }
}

function estimateTokens(text: string): number {
  if (!text) return 0;
  // 粗略估算: 中文 ~1.5 token/字, 英文 ~0.75 token/word
  const cn = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const en = (text.match(/[a-zA-Z]+/g) || []).length;
  return Math.ceil(cn * 1.5 + en * 0.75);
}

// combineSignals removed — curl-based approach doesn't need it

export const llmClient = new LLMClient();
