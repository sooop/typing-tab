import type { Lang } from './types';

// pool 은 이미 언어별 배열이다. 원본처럼 내부 SENTENCES 를 참조하지 않는다. 입력 배열은 바꾸지 않도록 복사해서 섞는다.
export function pickSentences(pool: readonly string[], n: number, rng?: () => number, avoid?: Set<string>): string[] {
  const work = pool.slice();
  for (let i = work.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [work[i], work[j]] = [work[j], work[i]]; }
  if (avoid && avoid.size) work.sort((x, y) => (avoid.has(x) ? 1 : 0) - (avoid.has(y) ? 1 : 0));
  const out: string[] = [];
  while (out.length < n) out.push(work[out.length % work.length]);
  return out;
}

// 문장 데이터는 동적 import 로 따로 읽어 별도 청크가 되게 한다.
export async function loadSentences(lang: Lang): Promise<readonly string[]> {
  const m = await import('../data/sentences');
  return m.SENTENCES[lang];
}
