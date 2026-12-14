import type { Agg, ErrType, CharState, DeviceId, InputResult, KeyResult, LangResult, Lang, Orient, SessionOptions, SessionRecord, SessionView, ViewChar } from './types';
import { tokenize, tokenizeWithMap, normalizeValue, MAX_BURST, isVowelToken, isConsonantToken } from './hangul';
import { keyOf, classify } from './keyboard';
import { IDLE_CAP, accuracyOf, bump, newAgg, speedOf } from './agg';

interface ErrRec { type: ErrType; miss?: string; conf?: string; dir?: { code: string; dx: number; dy: number } }
const PUNCT = /^[.!?]$/;
const sameTokens = (x: string[], y: string[]) => x.length === y.length && x.every((t, i) => t === y[i]);

// ---------- 연습 한 판 ----------
export class Session {
  lang: Lang;
  device: DeviceId;
  orient: Orient;
  sentences: string[];
  startedAt: number;
  idx: number;
  agg: Agg;
  text!: string;
  tokens!: string[];
  ranges!: [number, number][];
  prev!: string[];
  sentMs!: number;
  lastTs!: number | null;
  /** 마지막 input() 이 받아들인 값(앞 공백과 완료용 스페이스를 걷어내고 연속 스페이스를 구두점으로 바꾼 것) */
  value = '';
  /** 연속 스페이스를 하나로 본다(예문에는 연속 공백이 없다). 입력 중에도 바꿀 수 있다. */
  ignoreExtraSpaces = true;
  /** 오타로 센 자리(토큰 위치)별 집계 내역 */
  errs = new Map<number, ErrRec>();

  constructor(o: SessionOptions) {
    this.lang = o.lang;
    this.device = o.device || 'air';
    this.orient = o.orient || 'landscape';
    this.sentences = o.sentences.slice();
    this.startedAt = o.now === undefined ? Date.now() : o.now;
    this.idx = 0;
    this.agg = newAgg();
    this._load();
  }
  _load(): void {
    this.text = this.sentences[this.idx];
    const m = tokenizeWithMap(this.text);
    this.tokens = m.tokens; this.ranges = m.ranges;
    this.value = ''; this.prev = []; this.sentMs = 0; this.lastTs = null; this.errs = new Map();
  }
  get finished(): boolean { return this.idx >= this.sentences.length; }
  get started(): boolean { return this.agg.keystrokes > 0 || this.agg.sentences > 0 || this.prev.length > 0; }

  // 입력칸의 현재 값을 받아 무엇이 일어났는지 돌려준다.
  input(value: string, ts: number): InputResult {
    if (this.finished) return { kind: 'none' };
    value = normalizeValue(value).replace(/^\s+/, '');
    // 문장 끝 구두점은 입력을 끝내지 않는다. 스페이스(또는 Enter 가 보낸 스페이스)로 마쳐야 한다.
    // 구두점 자리에서 스페이스를 연달아 두 번 누르면 구두점으로 바꾼다.
    const last = this.tokens.length - 1;
    if (/ {2}$/.test(value) && PUNCT.test(this.tokens[last] || '') && tokenize(value.slice(0, -2)).length === last) {
      value = value.slice(0, -2) + this.tokens[last];
    }
    if (this.ignoreExtraSpaces) value = value.replace(/ {2,}/g, ' ');
    // 끝의 스페이스(또는 Enter)로 문장을 마친다. 오타가 있어도 문장 길이에 닿았거나 끝 구두점까지 쳤으면 마칠 수 있다(오타는 이미 집계했다).
    let submit = false;
    if (/ $/.test(value) && value.trim() !== '') {
      const pre = tokenize(value.slice(0, -1));
      submit = pre.length >= this.tokens.length
        || (PUNCT.test(this.tokens[last] || '') && pre[pre.length - 1] === this.tokens[last] && pre.length >= this.tokens.length - 5);
    }
    if (submit) value = value.slice(0, -1);
    this.value = value;
    const next = tokenize(value), prev = this.prev;
    // 모음 뒤에서 Shift+ㄱ/ㅅ 을 누르면 입력기가 먼저 받침(ㄱㄱ, ㅅㅅ)으로 보여 주다가 다음 모음이 오면 초성(ㄲ, ㅆ)으로 바꾼다.
    // 목표가 초성 ㄲ/ㅆ 이면 받침으로 보이는 동안에도 그 한 키를 누른 것으로 본다.
    const L = next.length;
    if (L >= 2 && next[L - 1] === next[L - 2] && (next[L - 1] === 'ㄱ' || next[L - 1] === 'ㅅ')) {
      const sh = next[L - 1] === 'ㄱ' ? 'ㄲ' : 'ㅆ';
      if (this.tokens[L - 2] === sh) next.splice(L - 2, 2, sh);
    }
    let p = 0;
    const m = Math.min(prev.length, next.length);
    while (p < m && prev[p] === next[p]) p++;
    const removed = prev.length - p, added = next.length - p;
    if (!removed && !added) return submit ? this._complete({ kind: 'none' }) : { kind: 'none' };
    if (this.lastTs !== null) this.sentMs += Math.min(Math.max(ts - this.lastTs, 0), IDLE_CAP);
    this.lastTs = ts;
    this.prev = next;
    const a = this.agg;
    let res: InputResult;
    // 지워지거나 바뀐 자리에 있던 오타 기록은 자리에서 뗀다. 직접 지운 오타는 집계에 남기고, 입력기가 고친 오타는 아래에서 되돌린다.
    const gone: ErrRec[] = [];
    for (const [pos, rec] of this.errs) if (pos >= p) { gone.push(rec); this.errs.delete(pos); }
    if (added === 0) {
      a.backspaces += removed;
      res = { kind: 'back' };
    } else if (removed === 1 && added === 1 && prev[p] === ' ' && p === this.tokens.length - 1 && next[p] === this.tokens[p] && PUNCT.test(next[p])) {
      // 스페이스 두 번으로 구두점을 넣은 것(iOS 입력기나 앱의 변환): 첫 스페이스는 오타로 세지 않았으므로 구두점 한 키로 센다.
      res = this._appended(next[p], this.tokens[p], p);
    } else if (removed === 0 && added <= MAX_BURST) {
      // 빠르게 치면 입력 이벤트가 몇 키를 묶어서 오므로, 끝에 덧붙기만 한 것은 키를 차례로 누른 것으로 본다.
      const rs: Array<KeyResult | LangResult> = [];
      for (let i = 0; i < added; i++) rs.push(this._appended(next[p + i], this.tokens[p + i], p + i));
      res = rs.find((r) => r.kind === 'lang') || { kind: 'key', ok: (rs as KeyResult[]).every((r) => r.ok), type: ((rs as KeyResult[]).find((r) => !r.ok) || ({} as Partial<KeyResult>)).type };
    } else {
      // 글자가 바뀌었거나 한꺼번에 많이 들어왔으면 자동 수정, 예측 입력, 붙여넣기로 본다.
      // 자동 수정과 예측 입력은 iOS 의 기능이므로, 한 낱말 안에서 바뀐 것은 정상 입력으로 집계한다:
      // 고쳐진 자리의 오타는 오타 집계에서 빼고, 바뀐 글자는 오타 없이 키 입력으로 센다(여러 낱말을 한꺼번에 넣은 것은 제외).
      a.autoFixes++;
      const ins = next.slice(p);
      if (added > 0 && !ins.includes(' ')) {
        for (const rec of gone) this._undo(rec);
        // 바뀐 자리는 이미 키 입력으로 센 자리이므로 더 늘리지 않고, 새로 늘어난 자리만 센다.
        for (let i = removed; i < added; i++) { const e = this.tokens[p + i]; if (e !== undefined) this._count(e); }
      }
      res = { kind: 'auto' };
    }
    return submit ? this._complete(res) : res;
  }
  _complete(res: InputResult): InputResult {
    const a = this.agg;
    a.sentences++; a.activeMs += this.sentMs; a.tokens += this.tokens.length; a.chars += this.ranges.length;
    this.idx++;
    if (!this.finished) this._load();
    return { kind: 'complete', last: res, finished: this.finished };
  }
  _appended(typed: string, exp: string | undefined, pos: number): KeyResult | LangResult {
    const a = this.agg;
    // 문장 끝 구두점 자리의 스페이스는 스페이스 두 번으로 구두점을 넣는 첫 입력일 수 있으므로 보류한다.
    if (typed === ' ' && exp !== undefined && PUNCT.test(exp) && this.tokens.length - 1 === this.prev.length - 1) return { kind: 'key', ok: true };
    if (exp === undefined) { a.keystrokes++; a.errors++; a.byType.other++; this.errs.set(pos, { type: 'other' }); return { kind: 'key', ok: false, type: 'other' }; }
    if (typed === exp) {
      this._count(exp);
      return { kind: 'key', ok: true };
    }
    const c = classify(exp, typed, this.device);
    if (c.type === 'lang') { a.langSlips++; return { kind: 'lang' }; }
    this._count(exp);
    a.errors++;
    a.byType[c.type]++;
    const rec: ErrRec = { type: c.type };
    if (c.ke) {
      if (c.type === 'neighbor' || c.type === 'other') {
        const k = a.keys[c.ke.code]; if (k) { k.miss++; rec.miss = c.ke.code; }
        if (c.kt) { const key = c.ke.code + '>' + c.kt.code; bump(a.conf, key); rec.conf = key; }
      }
      if (c.type === 'neighbor') {
        const d = a.dirs[c.ke.code] || (a.dirs[c.ke.code] = { n: 0, dx: 0, dy: 0 });
        d.n++; d.dx += c.dx as number; d.dy += c.dy as number;
        rec.dir = { code: c.ke.code, dx: c.dx as number, dy: c.dy as number };
      }
    }
    this.errs.set(pos, rec);
    return { kind: 'key', ok: false, type: c.type };
  }
  // 오타 한 건의 집계를 되돌린다(입력기가 그 글자를 고쳤을 때).
  _undo(r: ErrRec): void {
    const a = this.agg;
    a.errors--; a.byType[r.type]--;
    if (r.miss && a.keys[r.miss]) a.keys[r.miss].miss--;
    if (r.conf && a.conf[r.conf]) { a.conf[r.conf]--; if (a.conf[r.conf] <= 0) delete a.conf[r.conf]; }
    if (r.dir && a.dirs[r.dir.code]) { const d = a.dirs[r.dir.code]; d.n--; d.dx -= r.dir.dx; d.dy -= r.dir.dy; }
  }
  _count(exp: string): void {
    const a = this.agg, k = keyOf(exp);
    a.keystrokes++;
    if (!k) return;
    const e = a.keys[k.code] || (a.keys[k.code] = { n: 0, miss: 0 });
    e.n++;
    if (k.shift) a.shiftNeeded++; else if (k.code !== 'Space') a.shiftPlain++;
  }
  // 화면용: 글자별 상태와 현재 위치
  view(): SessionView {
    const textChars = Array.from(this.text);
    const chars: ViewChar[] = [];
    let cur = -1;
    // 입력이 완성된 글자(뒤에 다른 글자가 이어진 글자)는 낱자모 위치가 아니라 글자 단위로 견준다.
    // 받침이 빠지거나 더해지면 이후 낱자모가 한 칸씩 밀려 맞게 친 뒤 글자까지 틀린 것으로 보이기 때문이다('용언' 을 '요언' 으로 치면 '용' 만 틀리다).
    // 낱자모가 남은 입력(조합이 끊긴 것)은 글자로 나눌 수 없으므로 옛 방식을 쓴다.
    const tc = Array.from(this.value);
    const byChar = tc.length > 0 && tc.length <= textChars.length && tc.every((c) => !(c >= 'ㄱ' && c <= 'ㅣ'));
    const done = byChar ? tc.length - 1 : 0; // 글자 단위로 견주는 글자 수(마지막 글자는 입력 중일 수 있어 낱자모로 본다)
    let typed = this.prev;
    if (byChar) {
      const head = done > 0 ? this.tokens.slice(0, this.ranges[done - 1][1]) : [];
      typed = head.concat(tokenize(tc[done]));
    }
    // 받침이 없는 글자 바로 뒤에서 처음 어긋난 자리에 자음이 들어오면, 입력기는 그 자음을 앞 글자의 받침으로 붙인다('어' 가 '업' 이 된다).
    // 뒤 글자의 초성과 같지 않은(공백이거나 다른 자음인) 받침은 앞 글자의 오타로 바로 표시하고, 그 뒤에 이어진 입력은 판정에서 뺀다.
    let badFinal = -1;
    let f = 0;
    while (f < typed.length && typed[f] === this.tokens[f]) f++;
    if (f < typed.length && f < this.tokens.length && isConsonantToken(typed[f]) && isVowelToken(this.tokens[f - 1])) {
      const k = this.ranges.findIndex(([s]) => s === f);
      if (k > 0) { badFinal = k - 1; typed = typed.slice(0, f); }
    }
    this.ranges.forEach(([s, e], i) => {
      let state: CharState = 'pending';
      let shown = false;
      if (i < done) {
        // 입력된 글자가 원문과 같으면 맞고, 다르면 틀리다. 틀린 글자는 입력한 글자로 보여 줘야 오타 자리가 드러난다.
        state = tc[i] === textChars[i] ? 'done' : 'wrong';
        shown = state === 'wrong';
      } else {
        const have = Math.max(0, Math.min(typed.length - s, e - s));
        let wrong = i === badFinal;
        for (let j = 0; j < have; j++) if (typed[s + j] !== this.tokens[s + j]) wrong = true;
        if (wrong) state = 'wrong';
        else if (have === e - s) state = 'done';
        else if (have > 0) state = 'part';
        if (cur < 0 && have < e - s) cur = i;
        shown = state === 'wrong';
      }
      chars.push(shown ? { ch: textChars[i], state, typedBad: true } : { ch: textChars[i], state });
    });
    return { chars, cur: cur < 0 ? chars.length : cur, overflow: this.prev.length > this.tokens.length };
  }
  record(now?: number): SessionRecord {
    const a = this.agg;
    return {
      id: 's' + this.startedAt.toString(36) + Math.random().toString(36).slice(2, 7),
      ts: this.startedAt, lang: this.lang, device: this.device, orient: this.orient, planned: this.sentences.length,
      ...(JSON.parse(JSON.stringify(a)) as Agg),
      speed: speedOf(this.lang, a), accuracy: accuracyOf(a),
      endedAt: now === undefined ? Date.now() : now,
    };
  }
}
