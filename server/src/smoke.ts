/**
 * 测 LLM 4000 token 输出耗时
 */
import { llmClient } from './core/LLMClient.js';
import { createLogger } from './utils/logger.js';

const log = createLogger('smoke3');

async function main() {
  log.info('--- llm 4000 token output ---');
  const t0 = Date.now();
  const r = await llmClient.chat(
    [
      { role: 'system', content: '你是大纲生成助手' },
      { role: 'user', content: '生成一个玄幻小说的3卷大纲，每卷8章，输出 JSON 格式 4000 token' },
    ],
    { maxTokens: 4000, temperature: 0.85 },
  );
  log.info('OK', { ms: Date.now() - t0, len: r.content.length, tokens: r.tokensEstimated });
  process.exit(0);
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });
