// 신판 src/lib/core 가 legacy/typings.html 의 원본 TP 와 같은 결과를 내는지 증명한다.
import { describe, it, expect, vi } from 'vitest';
import { loadLegacyTP } from './legacy-core';
import * as N from '../src/lib/core/index';
import { loadSentences } from '../src/lib/core/sentences';
import type { Agg, DeviceId, Lang } from '../src/lib/core/types';

const O = loadLegacyTP();
const LANGS: Lang[] = ['ko', 'en'];
const DEVICES: DeviceId[] = ['air', 'mini'];
const POOL: Record<Lang, string[]> = { ko: O.SENTENCES.ko, en: O.SENTENCES.en };

// 시드가 있는 의사난수 (mulberry32)
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick<T>(xs: readonly T[], rng: () => number): T {
  return xs[Math.floor(rng() * xs.length)];
}
const clone = <T>(x: T): T => (x === undefined ? x : structuredClone(x));

// id 는 Math.random 으로 만들고 orient 는 신판에만 있으므로 비교에서 뺀다.
function stripRecord(r: Record<string, any>): Record<string, any> {
  const { id, orient, ...rest } = r;
  return rest;
}

// 자모·기호·숫자·영문·이모지·겹모음·겹받침·ㄲ/ㅆ 받침이 섞인 문자열
const JAMO = Array.from({ length: 0x3163 - 0x3131 + 1 }, (_, i) => String.fromCharCode(0x3131 + i));
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const DIGITS = '0123456789'.split('');
const SYMS = `'"-:;$%@_()/&+=#*`.split('');
const EDGE = [
  'ㅘㅙㅚㅝㅞㅟㅢ', '값 닭 앉 읊 넋 삶 밟 핥 없 읽 흙', '꺾었다 있다 낳 밖 잇 녘 엌 샀 씻',
  'ㄲㅆㄱㅅ', 'ㄱ ㅏ ㅘ ㄲ ㅆ', 'ㅃㅉㄸㅒㅖ', '!?,. 123 @#$%', '😀👍🏽 ok', 'a한b글',
  'ㅎㅎㅋㅋ ㅠㅠ', '“스마트” ‘따옴표’ – — −', '', ' ', '가', '\n\t', 'ＡＢＣ', '한 글 abc 123!?',
];

// 원본 TP 가 아는 모든 입력 토큰 (키 배치 검사용)
const TOKENS: string[] = [
  ...JAMO, ...LETTERS, ...DIGITS, ...SYMS, ' ', ',', '.', '!', '?', '😀', '한', 'ㅘ', 'ㄲ',
];

describe('1. tokenize / tokenizeWithMap / normalizeValue', () => {
  it('문장 데이터 개수가 명세와 같다 (한글 933, 영어 1018)', () => {
    expect(POOL.ko.length).toBe(933);
    expect(POOL.en.length).toBe(1018);
  });

  it('한글·영어 문장 전부 신·구 tokenize / tokenizeWithMap 이 같다', () => {
    for (const lang of LANGS) {
      for (const s of POOL[lang]) {
        expect(N.tokenize(s), s).toEqual(O.tokenize(s));
        expect(N.tokenizeWithMap(s), s).toEqual(O.tokenizeWithMap(s));
      }
    }
  });

  it('겹모음·겹받침·ㄲ/ㅆ 받침·자모 단독·기호·이모지가 섞인 문자열이 같다', () => {
    for (const s of EDGE) {
      expect(N.tokenize(s), JSON.stringify(s)).toEqual(O.tokenize(s));
      expect(N.tokenizeWithMap(s), JSON.stringify(s)).toEqual(O.tokenizeWithMap(s));
    }
  });

  it('가~힣 완성형 음절 11172자 전부와 자모 51자가 같다', () => {
    for (let c = 0xac00; c <= 0xd7a3; c++) {
      const ch = String.fromCharCode(c);
      expect(N.tokenize(ch), ch).toEqual(O.tokenize(ch));
    }
    for (const j of JAMO) expect(N.tokenize(j), j).toEqual(O.tokenize(j));
  }, 120000);

  it('normalizeValue 가 같다 (스마트 따옴표·줄표, 비문자열 입력 포함)', () => {
    for (const s of [...EDGE, 5, null, undefined, { a: 1 }] as unknown[]) {
      expect(N.normalizeValue(s), String(s)).toBe(O.normalizeValue(s));
    }
  });
});

describe('2. 키 배치 함수 (keyOf / keyLabel / keyPos / neighborInfo / classify)', () => {
  const ROWS: string[][] = O.ROWS;
  const CODES = [...new Set<string>([
    ...ROWS.flat(), 'Space', 'Comma', 'Period', 'Sym:1', 'Sym:-', 'Sym:$', 'Foo',
    ...TOKENS.map((t) => O.keyOf(t)?.code).filter((c): c is string => typeof c === 'string'),
  ])];

  it('ROWS / DEVICES / SPACE 상수가 같다', () => {
    expect(N.ROWS).toEqual(O.ROWS);
    expect(N.DEVICES).toEqual(O.DEVICES);
    expect(N.SPACE).toEqual(O.SPACE);
    expect(N.IDLE_CAP).toBe(O.IDLE_CAP);
  });

  it('keyOf: 모든 토큰이 같다', () => {
    for (const t of [...TOKENS, '', 'ab', '가', ' ']) expect(N.keyOf(t), JSON.stringify(t)).toEqual(O.keyOf(t));
  });

  it('keyLabel: 모든 코드 × 언어가 같다', () => {
    for (const code of CODES) for (const lang of LANGS) {
      expect(N.keyLabel(code, lang), `${code}/${lang}`).toBe(O.keyLabel(code, lang));
    }
  });

  it('keyPos: 모든 코드 × 기기가 같다', () => {
    for (const code of CODES) for (const d of DEVICES) {
      expect(N.keyPos(code, d), `${code}/${d}`).toEqual(O.keyPos(code, d));
    }
  });

  it('neighborInfo: 모든 코드 쌍 × 기기가 같다', () => {
    for (const a of CODES) for (const b of CODES) for (const d of DEVICES) {
      expect(N.neighborInfo(a, b, d), `${a}>${b}/${d}`).toEqual(O.neighborInfo(a, b, d));
    }
  }, 120000);

  it('classify: 모든 토큰 쌍 × 기기가 같다', () => {
    for (const exp of TOKENS) for (const typ of TOKENS) for (const d of DEVICES) {
      expect(N.classify(exp, typ, d), `exp=${exp} typ=${typ} ${d}`).toEqual(O.classify(exp, typ, d));
    }
  }, 120000);
});

// ---------- 3. Session 시뮬레이션 ----------
// s: 입력 칸에 덧붙는 문자열, used: 소비하는 목표 토큰 수, bad: 오타로 친 단위
type Unit = { s: string; used: number; bad?: boolean };
const WRONG_PARTNER: Record<string, string> = {
  'ㄲ': 'ㄱ', 'ㄱ': 'ㄲ', 'ㅃ': 'ㅂ', 'ㅂ': 'ㅃ', 'ㅉ': 'ㅈ', 'ㅈ': 'ㅉ', 'ㄸ': 'ㄷ', 'ㄷ': 'ㄸ',
  'ㅆ': 'ㅅ', 'ㅅ': 'ㅆ', 'ㅒ': 'ㅐ', 'ㅐ': 'ㅒ', 'ㅖ': 'ㅔ', 'ㅔ': 'ㅖ',
};
type Target = { text: string; tokens: string[]; ranges: [number, number][]; chars: string[]; charAt: Map<number, number> };
function targetOf(text: string): Target {
  const m: { tokens: string[]; ranges: [number, number][] } = O.tokenizeWithMap(text);
  const charAt = new Map<number, number>();
  m.ranges.forEach(([s], i) => charAt.set(s, i));
  return { text, tokens: m.tokens, ranges: m.ranges, chars: Array.from(text), charAt };
}
function wrongFor(exp: string, rng: () => number): string {
  const r = rng();
  let w: string;
  if (WRONG_PARTNER[exp] && r < 0.4) w = WRONG_PARTNER[exp];     // 쉬프트 누락·잘못 누름
  else if (r < 0.7) w = pick(JAMO, rng);                          // 이웃 키·임의 자모
  else if (r < 0.85) w = pick(LETTERS, rng);                      // 언어 혼입
  else w = pick([...DIGITS, ...SYMS, ',', '.', ' '], rng);        // 기호층
  while (w === exp) w = pick(JAMO, rng);
  return w;
}

const COVERAGE = new Set<string>();

// 쉬프트 조합(ㄲ·ㅆ·ㅃ 등 초성, 겹모음)을 많이 담은 고정 문장. 데이터 풀에서 뽑는 것과 섞어 쓴다.
const SHIFT_FIXTURES: Record<Lang, string[]> = {
  ko: ['까싸빠짜따 깨쌔뻐쪄떠 꺼써뻐쪼떠', '있다 없다 꺾었다 값 닭 읽어요', 'ㄲㅆㅃㅉㄸㅒㅖ 쌍자음 연습', '꿈꾸는 쑥떡 뿌리 쩌렁쩌렁', '왜 외워 궤짝 뭐야 쉬어'],
  en: ['Quick Brown Fox! Jumps 123.', 'Shift KEY test: ABC xyz?', 'Hello, World. Typing 42 #tags'],
};

// 같은 시드면 같은 입력 시퀀스가 만들어진다. 매 단계 신·구 Session 을 같은 값으로 밀고 반환·view 를 비교한다.
function runScenario(lang: Lang, seed: number) {
  let sawAuto = false, diverged = false;
  const rng = mulberry32(seed);
  const pool = rng() < 0.25 ? SHIFT_FIXTURES[lang] : POOL[lang];
  const nSent = 1 + Math.floor(rng() * 3);
  const sentences = Array.from({ length: nSent }, () => pick(pool, rng));
  const device: DeviceId = rng() < 0.5 ? 'air' : 'mini';
  const oc = rng();
  const orient = oc < 0.4 ? undefined : oc < 0.7 ? 'portrait' : 'landscape';
  let ts = 1_700_000_000_000 + Math.floor(rng() * 1e6);

  const oldS = new O.Session({ lang, device, sentences: sentences.slice(), now: ts });
  const newS = new N.Session({ lang, device, sentences: sentences.slice(), now: ts, orient });
  newS.ignoreExtraSpaces = false; // 옛 구현과 같은 규칙으로 비교한다
  expect(newS.view()).toEqual(oldS.view());

  let st = targetOf(sentences[0]);
  let stack: Unit[] = [];
  let k = 0;
  let steps = 0;
  let sentIdx = 0;

  while (!oldS.finished && steps < 800) {
    steps++;
    const len = st.tokens.length;
    const r = rng();
    let act: 'back' | 'paste' | 'wrong' | 'ok';
    if (k >= len) act = 'back';
    else if (stack.some((u) => u.bad) && r < 0.85) act = 'back';
    else if (r < 0.03) act = 'back';
    else if (r < 0.05) act = 'paste';
    else if (r < 0.1) act = 'wrong';
    else act = 'ok';
    if (act === 'back' && stack.length === 0) act = 'ok';

    if (act === 'back') {
      const u = stack.pop() as Unit;
      k -= u.used;
    } else if (act === 'paste') {
      const m = Math.min(len - k, 4 + Math.floor(rng() * 5));
      stack.push({ s: st.tokens.slice(k, k + m).join(''), used: m });
      k += m;
    } else if (act === 'wrong') {
      stack.push({ s: wrongFor(st.tokens[k], rng), used: 1, bad: true });
      k += 1;
    } else {
      const ci = st.charAt.get(k);
      if (ci !== undefined && rng() < 0.5) {
        const used = st.ranges[ci][1] - st.ranges[ci][0];
        stack.push({ s: st.chars[ci], used });
        k += used;
      } else if ((st.tokens[k] === 'ㄲ' || st.tokens[k] === 'ㅆ') && rng() < 0.5) {
        // 모음 뒤 Shift+ㄱ/ㅅ 을 두 번 누른 입력
        stack.push({ s: (st.tokens[k] === 'ㄲ' ? 'ㄱ' : 'ㅅ').repeat(2), used: 1 });
        k += 1;
      } else {
        stack.push({ s: st.tokens[k], used: 1 });
        k += 1;
      }
    }

    const value = stack.map((u) => u.s).join('');
    ts += rng() < 0.03 ? 20000 : Math.floor(rng() * 2500);
    const label = () => `${lang} seed=${seed} step=${steps} value=${JSON.stringify(value)}`;
    const ro = oldS.input(value, ts);
    // 새 규칙: 문장이 같아져도 스페이스를 쳐야 끝난다. 옛 구현이 끝낸 자리에서는 값을 먼저 넣고 스페이스로 마친다.
    let rn = newS.input(value, ts);
    if (ro.kind === 'complete') {
      if (JSON.stringify(rn) !== JSON.stringify(ro.last)) expect(rn, label()).toEqual(ro.last);
      rn = newS.input(value + ' ', ts);
      if (rn.kind !== 'complete') expect(rn, label()).toMatchObject({ kind: 'complete' });
      rn = { ...rn, last: ro.last } as typeof rn;
    }
    // 새 규칙: 오타가 있어도 문장 길이에 닿은 뒤 스페이스를 치면 마친다(옛 구현은 계속 이어 간다). 거기서부터는 비교하지 않는다.
    if (ro.kind !== 'complete' && rn.kind === 'complete') { diverged = true; break; }
    // 빠른 비교로 먼저 거르고, 어긋난 경우에만 vitest 의 toEqual 로 자세히 보고한다.
    if (JSON.stringify(rn) !== JSON.stringify(ro)) expect(rn, label()).toEqual(ro);
    // 새 규칙: 받침 없는 글자에 잘못 붙은 받침은 앞 글자의 오타로 표시한다(옛 구현은 뒤 글자를 오타로 표시). 그 순간의 화면은 비교하지 않는다.
    if (!newS.view().chars.some((c) => c.typedBad) && JSON.stringify(newS.view()) !== JSON.stringify(oldS.view())) expect(newS.view(), label()).toEqual(oldS.view());
    if (newS.finished !== oldS.finished || newS.started !== oldS.started) expect({ f: newS.finished, s: newS.started }, label()).toEqual({ f: oldS.finished, s: oldS.started });

    if (ro.kind === 'auto' || (ro.kind === 'complete' && ro.last.kind === 'auto')) sawAuto = true;
    COVERAGE.add(ro.kind === 'key' ? `key:${ro.ok}:${ro.type}` : ro.kind);
    if (ro.kind === 'complete') COVERAGE.add(`complete:${ro.last.kind}`);

    if (ro.kind === 'complete' && !ro.finished) {
      sentIdx++;
      st = targetOf(sentences[sentIdx]);
      stack = [];
      k = 0;
    }
  }

  const now = ts + 1000;
  const ro = oldS.record(now);
  const rn = newS.record(now);
  // 예측 입력(auto)은 새 구현이 한 낱말 안의 변경을 집계에 넣으므로(의도된 차이) 그런 판은 기록 전체를 비교하지 않는다.
  if (!sawAuto && !diverged) expect(stripRecord(rn)).toEqual(stripRecord(ro));
  expect(typeof rn.id).toBe('string');
  expect(rn.orient).toBe(orient ?? 'landscape');
  expect(ro.orient).toBeUndefined();
  return { rec: ro as Record<string, any>, steps };
}

describe('3. Session 시뮬레이션 (ko/en 각 160 시나리오)', () => {
  for (const lang of LANGS) {
    for (let s = 0; s < 160; s++) {
      const seed = 1000 + s + (lang === 'en' ? 10000 : 0);
      it(`${lang} 시나리오 #${s} (seed ${seed})`, () => {
        runScenario(lang, seed);
      }, 60000);
    }
  }

  it('orient: 기본값 landscape, 지정값 전달', () => {
    const sents = [POOL.ko[0]];
    expect(new N.Session({ lang: 'ko', sentences: sents }).record(1).orient).toBe('landscape');
    expect(new N.Session({ lang: 'ko', sentences: sents, orient: 'portrait' }).record(1).orient).toBe('portrait');
    expect(new N.Session({ lang: 'en', sentences: POOL.en.slice(0, 2), orient: 'landscape' }).record(1).orient).toBe('landscape');
  });
});

describe('4. 집계·분석 함수', () => {
  const SEEDS = Array.from({ length: 40 }, (_, i) => 5000 + i);
  for (const lang of LANGS) {
    it(`${lang}: aggregate / mergeAgg / keyStats / worstKeys / confusions / dirName / speedOf / accuracyOf 가 같다`, () => {
      const recs = SEEDS.map((s) => runScenario(lang, s).rec as Agg);
      expect(recs.length).toBe(40);

      expect(N.aggregate(recs, lang)).toEqual(O.aggregate(recs, lang));
      expect(N.aggregate([], lang)).toEqual(O.aggregate([], lang));

      let oa = O.newAgg(), na = N.newAgg();
      for (const r of recs) { oa = O.mergeAgg(oa, r); na = N.mergeAgg(na, r); }
      expect(na).toEqual(oa);

      for (const minN of [undefined, 1, 5, 50]) {
        expect(N.keyStats(na, minN)).toEqual(O.keyStats(oa, minN));
      }
      expect(N.worstKeys(na)).toEqual(O.worstKeys(oa));
      expect(N.worstKeys(na, 3, 1)).toEqual(O.worstKeys(oa, 3, 1));
      expect(N.worstKeys(na, undefined, 2)).toEqual(O.worstKeys(oa, undefined, 2));
      for (const d of DEVICES) {
        expect(N.confusions(na, d)).toEqual(O.confusions(oa, d));
        expect(N.confusions(na, d, 3)).toEqual(O.confusions(oa, d, 3));
      }
      for (const code of Object.keys(oa.dirs)) {
        expect(N.dirName(na.dirs[code]), code).toBe(O.dirName(oa.dirs[code]));
      }
      const dirCases = [undefined, null, { n: 0, dx: 0, dy: 0 }, { n: 2, dx: 0.5, dy: -0.3 },
        { n: 1, dx: -0.6, dy: 0.1 }, { n: 1, dx: 0, dy: 1 }, { n: 4, dx: 0.2, dy: 0.2 }];
      for (const d of dirCases) expect(N.dirName(d as any), JSON.stringify(d)).toBe(O.dirName(d));

      expect(N.speedOf(lang, na)).toBe(O.speedOf(lang, oa));
      expect(N.accuracyOf(na)).toBe(O.accuracyOf(oa));
      expect(N.speedOf(lang, N.newAgg())).toBe(O.speedOf(lang, O.newAgg()));
      expect(N.accuracyOf(N.newAgg())).toBe(O.accuracyOf(O.newAgg()));
    }, 120000);
  }
});

describe('5. validateSession', () => {
  const base = clone(runScenario('ko', 7).rec);
  // 같은 판정인지 확인: null 여부가 같고, 값은 신판에서 orient 만 뺀 것이 구판과 같다.
  function compareValidate(label: string, input: unknown) {
    const L = O.validateSession(clone(input));
    const Nw = N.validateSession(clone(input));
    if (L === null) {
      expect(Nw, label).toBeNull();
      return;
    }
    expect(Nw, label).not.toBeNull();
    const { orient, ...rest } = Nw as Record<string, any>;
    expect(rest, label).toStrictEqual(L);
    const want = (input as any)?.orient;
    if (want === 'landscape' || want === 'portrait') {
      expect(orient, label).toBe(want);
    } else {
      expect('orient' in (Nw as object), label).toBe(false);
    }
  }

  it('정상 기록(신판 record 형태)을 같게 판정하고 orient 를 보존한다', () => {
    compareValidate('valid', base);
    const r = runScenario('en', 8).rec;
    compareValidate('valid-en', r);
    expect(N.validateSession(clone({ ...base, orient: 'portrait' }))?.orient).toBe('portrait');
  });

  it('형태가 아닌 입력', () => {
    for (const x of [null, undefined, 'x', 5, [], true]) compareValidate(String(x), x);
  });

  it('필드 누락 (필수 필드 하나씩 빼기)', () => {
    const req = ['id', 'ts', 'lang', 'activeMs', 'tokens', 'chars', 'keystrokes', 'errors', 'backspaces',
      'langSlips', 'autoFixes', 'shiftNeeded', 'shiftPlain', 'byType', 'sentences'];
    for (const k of req) {
      const o = clone(base) as Record<string, any>;
      delete o[k];
      compareValidate(`missing ${k}`, o);
    }
  });

  it('잘못된 값 (errors>keystrokes, 음수, 문자열 숫자, 잘못된 키·혼동 코드)', () => {
    const cases: Record<string, unknown>[] = [
      { ...base, errors: base.keystrokes + 1 },
      { ...base, tokens: -1 },
      { ...base, tokens: '3' },
      { ...base, id: 'x'.repeat(65) },
      { ...base, id: '' },
      { ...base, ts: 0 },
      { ...base, ts: '123' },
      { ...base, lang: 'ja' },
      { ...base, keys: { Foo: { n: 1, miss: 0 } } },
      { ...base, keys: { KeyA: { n: 1, miss: 2 } } },
      { ...base, keys: { KeyA: { n: '3', miss: 0 } } },
      { ...base, keys: { 'Sym:1': { n: 2, miss: 1 } } },
      { ...base, conf: { 'KeyA>Foo': 1 } },
      { ...base, conf: { 'KeyA>KeyS': 2 } },
      { ...base, conf: { 'KeyA': 2 } },
      { ...base, dirs: { KeyA: { n: 1, dx: 'NaN', dy: 0 } } },
      { ...base, dirs: { KeyA: { n: 1, dx: '0.5', dy: 0 } } },
      { ...base, dirs: { KeyA: { n: 1, dx: 0.5, dy: 0 } } },
      { ...base, device: 'xxx' },
      { ...base, device: 'mini' },
      { ...base, planned: '4' },
      { ...base, planned: undefined, endedAt: undefined },
      { ...base, endedAt: -5 },
      { ...base, byType: { shiftMissed: -1, shiftWrong: 0, neighbor: 0, other: 0 } },
    ];
    cases.forEach((c, i) => compareValidate(`case ${i}`, c));
  });

  it('orient: 있음(landscape/portrait)·없음·엉뚱한 값', () => {
    const { orient: _o, ...noOrient } = base as Record<string, any>;
    compareValidate('no orient', noOrient);
    for (const v of ['landscape', 'portrait', 'diagonal', 5, null, '', 'Landscape']) {
      compareValidate(`orient ${JSON.stringify(v)}`, { ...base, orient: v });
    }
    expect(N.validateSession(clone({ ...base, orient: 'diagonal' })) && 'orient' in (N.validateSession(clone({ ...base, orient: 'diagonal' })) as object)).toBe(false);
  });
});

describe('6. pickSentences / loadSentences', () => {
  it('loadSentences 결과에 원본 SENTENCES 가 모두 들어 있고 카테고리가 붙는다', async () => {
    for (const lang of LANGS) {
      const got = await loadSentences(lang);
      const texts = new Set(got.map((e) => e.t));
      for (const t of O.SENTENCES[lang]) expect(texts.has(t), t).toBe(true);
      expect(got.every((e) => !!e.c)).toBe(true);
    }
  });

  it('신(pool 전달)·구(lang 전달) 결과가 같은 시드에서 같다', async () => {
    for (const lang of LANGS) {
      const pool: readonly string[] = O.SENTENCES[lang];
      const sizes = [0, 1, 5, pool.length - 1, pool.length, pool.length + 7, 2 * pool.length + 3];
      const avoids: (Set<string> | undefined)[] = [
        undefined, new Set(pool.slice(0, 50)), new Set(['없는 문장']), new Set(pool),
      ];
      for (const n of sizes) for (const seed of [1, 2, 3]) for (const avoid of avoids) {
        const a = O.pickSentences(lang, n, mulberry32(seed), avoid);
        const before = pool.slice();
        const b = N.pickSentences(pool, n, mulberry32(seed), avoid);
        expect(b, `${lang} n=${n} seed=${seed} avoid=${avoid?.size}`).toEqual(a);
        expect(pool).toEqual(before);
      }
    }
  });

  it('rng 없이 호출하면 Math.random 을 쓴다 (신·구 동일)', () => {
    for (const lang of LANGS) {
      const pool = POOL[lang];
      const spy = vi.spyOn(Math, 'random').mockImplementation(mulberry32(99));
      const a = O.pickSentences(lang, 25);
      spy.mockImplementation(mulberry32(99));
      const b = N.pickSentences(pool, 25);
      spy.mockRestore();
      expect(b).toEqual(a);
    }
  });
});

describe('7. 커버리지 (시나리오가 모든 분기를 밟았는지)', () => {
  it('정답·오타 유형·언어 혼입·백스페이스·자동수정·완성이 모두 발생했다', () => {
    const need = [
      'key:true:undefined', 'key:false:neighbor', 'key:false:shiftMissed', 'key:false:shiftWrong',
      'key:false:other', 'lang', 'back', 'auto', 'complete:key', 'complete:auto',
    ];
    const missing = need.filter((k) => !COVERAGE.has(k));
    expect(missing).toEqual([]);
  });
});
