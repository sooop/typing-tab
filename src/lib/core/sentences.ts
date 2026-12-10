import type { Lang } from './types';

// pool 은 이미 언어별 배열이다. 입력 배열은 바꾸지 않도록 복사해서 섞는다.
export function pickSentences(pool: readonly string[], n: number, rng?: () => number, avoid?: Set<string>): string[] {
  const work = pool.slice();
  for (let i = work.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [work[i], work[j]] = [work[j], work[i]]; }
  if (avoid && avoid.size) work.sort((x, y) => (avoid.has(x) ? 1 : 0) - (avoid.has(y) ? 1 : 0));
  const out: string[] = [];
  while (out.length < n) out.push(work[out.length % work.length]);
  return out;
}

/** 문장 하나: 입력 판정에 쓰는 글(t), 카테고리(c), 강조 구간(em: 글자 위치 [시작, 끝), 없으면 undefined) */
export interface Entry { t: string; c: string; em?: [number, number] }

/** `**강조**` 표시를 걷어 낸다. 강조 구간은 코드 포인트 기준이다. */
export function parseEntry(raw: string, c: string): Entry {
  const m = raw.match(/\*\*(.+?)\*\*/);
  if (!m) return { t: raw, c };
  const head = raw.slice(0, m.index!);
  const s = Array.from(head).length;
  return { t: head + m[1] + raw.slice(m.index! + m[0].length), c, em: [s, s + Array.from(m[1]).length] };
}

// 문장 데이터는 동적 import 로 따로 읽어 별도 청크가 되게 한다.
export async function loadSentences(lang: Lang): Promise<readonly Entry[]> {
  const m = await import('../data/sentences');
  const out: Entry[] = [];
  for (const [c, list] of Object.entries(m.SENTENCES[lang])) for (const raw of list) out.push(parseEntry(raw, c));
  return out;
}
