/**
 * 简易 ID 生成器
 * 不依赖 nanoid 也能用，但优先使用 nanoid（更短）
 */
import { customAlphabet } from 'nanoid';

const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
const nano = customAlphabet(alphabet, 12);

let counter = 0;

export function id(prefix: string): string {
  counter = (counter + 1) % 0xffffff;
  return `${prefix}_${nano()}${counter.toString(36)}`;
}

export function shortId(): string {
  return nano();
}

export function now(): string {
  return new Date().toISOString();
}
