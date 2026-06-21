/**
 * 配置加载 - 集中读取环境变量，提供默认值
 */
import * as dotenv from 'dotenv';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 尝试加载 server 根目录的 .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function num(v: string | undefined, def: number): number {
  if (!v) return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

function str(v: string | undefined, def: string): string {
  return v && v.length > 0 ? v : def;
}

export const config = {
  port: num(process.env.PORT, 4101),
  host: str(process.env.HOST, '0.0.0.0'),
  corsOrigin: str(process.env.CORS_ORIGIN, '*'),

  llm: {
    // 使用远程 LLM API；LLM_ 前缀环境变量优先，不受 OPENAI_BASE_URL 干扰
    baseUrl: str(process.env.LLM_GATEWAY_URL || process.env.LINGXIAO_LLM_GATEWAY_BASE_URL || process.env.OPENAI_BASE_URL, 'https://mycontractpro.com/v1'),
    openaiUrl: str(
      process.env.LLM_OPENAI_URL || process.env.LINGXIAO_LLM_GATEWAY_BASE_URL || process.env.OPENAI_BASE_URL,
      'https://mycontractpro.com/v1',
    ),
    apiKey: str(process.env.LLM_GATEWAY_TOKEN || process.env.LINGXIAO_LLM_GATEWAY_API_KEY || process.env.OPENAI_API_KEY, 'your-api-key-here'),
    model: str(process.env.LLM_GATEWAY_MODEL || process.env.LINGXIAO_LLM_GATEWAY_MODEL, 'glm-5.2'),
    timeoutMs: num(process.env.LLM_TIMEOUT_MS, 120_000),
    // 可选 proxy: 设置 LLM_PROXY=http://127.0.0.1:7890 走代理
    proxy: str(process.env.LLM_PROXY || process.env.HTTPS_PROXY || process.env.HTTP_PROXY, ''),
  },

  taskQueue: {
    concurrency: num(process.env.TASK_QUEUE_CONCURRENCY, 2),
  },

  logLevel: str(process.env.LOG_LEVEL, 'info'),
};

export type AppConfig = typeof config;
