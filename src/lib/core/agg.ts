import type { Agg, AggResult, Confusion, DeviceId, DirStat, KeyStat, Lang } from './types';
import { neighborInfo } from './keyboard';

// ---------- 집계 구조 ----------
export const bump = (o: Record<string, number>, k: string, by?: number): void => { o[k] = (o[k] || 0) + (by === undefined ? 1 : by); };
export function newAgg(): Agg {
  return {
    sentences: 0, activeMs: 0, tokens: 0, chars: 0,
    keystrokes: 0, errors: 0, backspaces: 0,
    byType: { shiftMissed: 0, shiftWrong: 0, neighbor: 0, other: 0 },
    langSlips: 0, autoFixes: 0, shiftNeeded: 0, shiftPlain: 0,
    keys: {}, conf: {}, dirs: {},
  };
}
export const IDLE_CAP = 3000; // 입력 사이 쉬는 시간은 3초까지만 센다.

export function speedOf(lang: Lang, a: Agg): number {
  if (!(a.activeMs >= 1000)) return 0;
  const min = a.activeMs / 60000;
  return lang === 'ko' ? a.tokens / min : a.chars / 5 / min;
}
export const accuracyOf = (a: Agg): number => (a.keystrokes > 0 ? ((a.keystrokes - a.errors) / a.keystrokes) * 100 : 100);

// ---------- 집계와 분석 ----------
export function mergeAgg(into: Agg, s: Agg): Agg {
  for (const k of ['sentences','activeMs','tokens','chars','keystrokes','errors','backspaces','langSlips','autoFixes','shiftNeeded','shiftPlain'] as const) into[k] += s[k] || 0;
  for (const k in into.byType) into.byType[k as keyof Agg['byType']] += (s.byType && s.byType[k as keyof Agg['byType']]) || 0;
  for (const c in s.keys || {}) { const e = into.keys[c] || (into.keys[c] = { n: 0, miss: 0 }); e.n += s.keys[c].n; e.miss += s.keys[c].miss; }
  for (const c in s.conf || {}) bump(into.conf, c, s.conf[c]);
  for (const c in s.dirs || {}) { const d = into.dirs[c] || (into.dirs[c] = { n: 0, dx: 0, dy: 0 }); d.n += s.dirs[c].n; d.dx += s.dirs[c].dx; d.dy += s.dirs[c].dy; }
  return into;
}
export function aggregate(sessions: readonly Agg[], lang: Lang): AggResult {
  const a = newAgg();
  for (const s of sessions) mergeAgg(a, s);
  return { agg: a, count: sessions.length, speed: speedOf(lang, a), accuracy: accuracyOf(a) };
}
export function keyStats(agg: Agg, minN?: number): KeyStat[] {
  const min = minN === undefined ? 5 : minN, list: KeyStat[] = [];
  for (const code in agg.keys) {
    const { n, miss } = agg.keys[code];
    list.push({ code, n, miss, rate: n ? miss / n : 0, enough: n >= min });
  }
  return list;
}
export function worstKeys(agg: Agg, limit?: number, minN?: number): KeyStat[] {
  return keyStats(agg, minN).filter((k) => k.enough && k.miss > 0)
    .sort((x, y) => y.rate - x.rate || y.miss - x.miss).slice(0, limit || 8);
}
export function confusions(agg: Agg, device: DeviceId, limit?: number): Confusion[] {
  const list: Confusion[] = [];
  for (const k in agg.conf) {
    const [from, to] = k.split('>');
    list.push({ from, to, count: agg.conf[k], near: !!neighborInfo(from, to, device) });
  }
  return list.sort((x, y) => y.count - x.count).slice(0, limit || 8);
}
export function dirName(d?: DirStat | null): string {
  if (!d || !d.n) return '';
  const dx = d.dx / d.n, dy = d.dy / d.n;
  const h = Math.abs(dx) >= 0.25 ? (dx > 0 ? '오른쪽' : '왼쪽') : '';
  const v = Math.abs(dy) >= 0.25 ? (dy > 0 ? '아래' : '위') : '';
  return [h, v].filter(Boolean).join(' ');
}
