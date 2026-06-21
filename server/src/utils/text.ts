/**
 * 文本分词 / TF-IDF 简易实现 - 供 MemoryAgent RAG 使用
 */

const STOPWORDS = new Set([
  '的', '了', '是', '在', '我', '有', '和', '就', '不', '人', '都', '一', '一个',
  '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好',
  '自己', '这', '他', '她', '它', '们', '那', '些', '么', '把', '被', '从',
  '之', '于', '以', '为', '而', '则', '乃', '且', '但', '若', '或', '即',
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'and', 'or', 'but', 'if', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'as', 'by', 'this', 'that', 'these', 'those', 'it', 'its',
]);

/** 简单分词：英文按非字母切，中文按字符 + 2/3 字 ngram */
export function tokenize(text: string): string[] {
  if (!text) return [];
  const tokens: string[] = [];
  // 1) 英文/数字词
  const enMatches = text.toLowerCase().match(/[a-z0-9]+/g);
  if (enMatches) tokens.push(...enMatches);
  // 2) 中文字符级 + 2gram
  const cnChars: string[] = text.match(/[\u4e00-\u9fa5]/g) || [];
  for (const c of cnChars) {
    if (c.length > 0) tokens.push(c);
  }
  for (let i = 0; i < cnChars.length - 1; i++) {
    tokens.push(cnChars[i] + cnChars[i + 1]);
  }
  return tokens.filter((t) => t.length > 0 && !STOPWORDS.has(t));
}

export function termFreq(tokens: string[]): Record<string, number> {
  const tf: Record<string, number> = {};
  for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
  // 归一化
  const max = Math.max(1, ...Object.values(tf));
  for (const k of Object.keys(tf)) tf[k] = tf[k] / max;
  return tf;
}

export function cosineSim(a: Record<string, number>, b: Record<string, number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const k of Object.keys(a)) {
    na += a[k] * a[k];
    if (b[k] !== undefined) dot += a[k] * b[k];
  }
  for (const k of Object.keys(b)) nb += b[k] * b[k];
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function extractEntities(text: string, hints: string[]): string[] {
  const found = new Set<string>();
  for (const h of hints) {
    if (h.length < 2) continue;
    let idx = 0;
    while ((idx = text.indexOf(h, idx)) !== -1) {
      found.add(h);
      idx += h.length;
    }
  }
  return [...found];
}

export function countWords(text: string): number {
  if (!text) return 0;
  // 中文字符数 + 英文词数
  const cn = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const en = (text.match(/[a-zA-Z]+/g) || []).length;
  return cn + en;
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + '…';
}
