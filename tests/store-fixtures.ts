// 테스트용 합성 기록. validateSession 을 통과하는 원시 객체를 만든다.
import type { SessionRecord } from '$lib/core';

const KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => 'Key' + c);

export function rawRecord(i: number, bulky = false, extra: Record<string, unknown> = {}): Record<string, any> {
  const keys: Record<string, { n: number; miss: number }> = {};
  const conf: Record<string, number> = {};
  const dirs: Record<string, { n: number; dx: number; dy: number }> = {};
  if (bulky) {
    for (const k of KEYS) { keys[k] = { n: 20 + i % 7, miss: 2 }; dirs[k] = { n: 3, dx: 0.25, dy: -0.5 }; }
    for (let j = 0; j < 20; j++) conf[KEYS[j] + '>' + KEYS[(j + 5) % 26]] = 1 + (j % 3);
  }
  return {
    id: 's' + i, ts: 1_700_000_000_000 + i * 1000, lang: i % 2 ? 'en' : 'ko', device: 'air', planned: 10,
    sentences: 10, activeMs: 60000, tokens: 300, chars: 280, keystrokes: 320, errors: 12, backspaces: 8,
    byType: { shiftMissed: 1, shiftWrong: 2, neighbor: 4, other: 5 },
    langSlips: 0, autoFixes: 0, shiftNeeded: 5, shiftPlain: 20, keys, conf, dirs, ...extra,
  };
}
export const rec = (i: number, extra: Record<string, unknown> = {}) => rawRecord(i, false, extra) as unknown as SessionRecord;
export const recs = (n: number, bulky = false) => Array.from({ length: n }, (_, i) => rawRecord(i, bulky));

/** localStorage 모의. failSet 이 true 면 setItem 이 failName 이름의 DOMException 을 던진다. */
export function mockLocalStorage() {
  const m = new Map<string, string>();
  const ls = {
    failSet: false, failName: 'QuotaExceededError',
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem(k: string, v: string) { if (ls.failSet) throw new DOMException('full', ls.failName); m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    data: m,
  };
  return ls;
}
