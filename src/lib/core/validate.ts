import type { ByType, DeviceId, SessionRecord } from './types';
import { DEVICES } from './keyboard';
import { accuracyOf, newAgg, speedOf } from './agg';

// ---------- 가져오기 검증 ----------
const num = (v: unknown): number | null => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : null);
// 가져온 JSON 은 형태를 보장할 수 없으므로 o 는 any 로 받는다. 원본의 강제 변환(isFinite 의 문자열 허용 등)을 그대로 둔다.
export function validateSession(o: any): SessionRecord | null {
  if (!o || typeof o !== 'object') return null;
  if (typeof o.id !== 'string' || !o.id || o.id.length > 64) return null;
  if (!(typeof o.ts === 'number' && isFinite(o.ts) && o.ts > 0)) return null;
  if (o.lang !== 'ko' && o.lang !== 'en') return null;
  const a = newAgg();
  for (const k of ['sentences','activeMs','tokens','chars','keystrokes','errors','backspaces','langSlips','autoFixes','shiftNeeded','shiftPlain'] as const) {
    const v = num(o[k]); if (v === null) return null; a[k] = v;
  }
  if (a.errors > a.keystrokes) return null;
  for (const k in a.byType) { const v = num(o.byType && o.byType[k]); if (v === null) return null; a.byType[k as keyof ByType] = v; }
  const codeOk = (c: string): boolean => /^(Key[A-Z]|Comma|Period|Space|Sym:[0-9'"\-:;$%@_()\/&+=#*])$/.test(c);
  for (const c in o.keys || {}) {
    const e = o.keys[c];
    if (!codeOk(c) || num(e && e.n) === null || num(e && e.miss) === null || e.miss > e.n) return null;
    a.keys[c] = { n: e.n, miss: e.miss };
  }
  for (const c in o.conf || {}) {
    const [f, t] = c.split('>');
    if (!codeOk(f) || !codeOk(t) || num(o.conf[c]) === null) return null;
    a.conf[c] = o.conf[c];
  }
  for (const c in o.dirs || {}) {
    const d = o.dirs[c];
    if (!codeOk(c) || num(d && d.n) === null || !isFinite(d.dx) || !isFinite(d.dy)) return null;
    a.dirs[c] = { n: d.n, dx: d.dx, dy: d.dy };
  }
  const rec: SessionRecord = {
    id: o.id, ts: o.ts, lang: o.lang, device: Object.hasOwn(DEVICES, o.device) ? o.device : 'air',
    planned: num(o.planned) || a.sentences, ...a,
    speed: speedOf(o.lang, a), accuracy: accuracyOf(a),
    endedAt: num(o.endedAt) || o.ts,
  };
  // orient 은 신판부터 저장한다. 옛 내보내기 파일에는 없으므로, 값이 맞을 때만 보존하고 아니면 필드를 만들지 않는다.
  if (o.orient === 'landscape' || o.orient === 'portrait') rec.orient = o.orient;
  return rec;
}
