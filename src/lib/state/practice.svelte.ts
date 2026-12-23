// 연습 한 판의 상태. Session 클래스는 반응형이 아니므로, 입력할 때마다 view() 를 스냅샷으로 떠서 화면에 준다.
// 입력칸(textarea)은 비제어다. 한글 조합과 싸우지 않도록 여기서도 값을 읽기만 하고, 문장이 끝났을 때만 비우라고 알린다.
import { tick } from 'svelte';
import { Session, accuracyOf, composeJamo, loadSentences, normalizeValue, pickSentences, speedOf } from '$lib/core';
import type { Entry, InputResult, Lang, SessionRecord, SessionView } from '$lib/core';
import { addSessions } from '$lib/store/sessions.svelte';
import { settings } from '$lib/store/settings.svelte';
import { toast } from '$lib/ui/toast.svelte';
import { noteKey, resetPace } from './pace';
import { fmtPct, fmtSpeed, speedUnit } from '$lib/format';
import { LOADING_DELAY_MS, PRACTICE_COPY as T } from '$lib/copy/practice';
import { STORAGE_COPY } from '$lib/copy/storage';

export type Phase = 'practice' | 'result';
export type Load = 'loading' | 'ready' | 'error';
export interface Stats { speed: string; acc: string; /** 지금 치는 문장의 번호(1부터) */ done: number; /** 끝낸 문장 수 */ completed: number; total: number; unit: string }

const EMPTY_STATS: Stats = { speed: '–', acc: '–', done: 0, completed: 0, total: 0, unit: speedUnit('ko') };

let phase = $state<Phase>('practice');
let load = $state<Load>('loading');
let slow = $state(false);
let view = $state.raw<SessionView | null>(null);
let text = $state('');
/** 글자별 완성 비율(0~1): 그 글자를 이루는 키 수 중 지금까지 친 수. 입력 중인 글자의 진하기에 쓴다. */
let prog = $state.raw<number[]>([]);
let typed = $state('');
let stats = $state.raw<Stats>(EMPTY_STATS);
let result = $state.raw<SessionRecord | null>(null);
let dirty = $state(false);
/** 새 판이 시작될 때마다 1 씩 늘어난다(입력칸을 비우라는 신호). */
let epoch = $state(0);
/** 문장이 바뀔 때마다 1 씩 늘어난다(글자 교체 페이드의 키). */
let seq = $state(0);
/** 진행 중인 판(Session)이 있는가. Session 자체는 반응형이 아니므로 따로 둔다. */
let active = $state(false);
/** 지금 치는 문장의 카테고리 id 와 강조 구간 */
let category = $state<string | null>(null);
let emph = $state.raw<[number, number] | null>(null);
/** 현재 언어의 문장에 있는 카테고리 id(설정 화면의 목록) */
let langCats = $state.raw<string[]>([]);

export const practice = {
  get phase() { return phase; },
  get load() { return load; },
  /** 불러오는 데 LOADING_DELAY_MS 를 넘겼을 때만 true */
  get slow() { return slow; },
  get view() { return view; },
  get text() { return text; },
  get prog() { return prog; },
  get typed() { return typed; },
  get stats() { return stats; },
  get result() { return result; },
  /** 입력이 한 글자라도 있거나 완료한 문장이 있는 판. 새 버전을 적용하면 이 판이 사라진다. */
  get dirty() { return dirty; },
  get epoch() { return epoch; },
  get seq() { return seq; },
  get ready() { return load === 'ready' && active && phase === 'practice'; },
  /** 완료한 문장이 1개 이상인가(그만하기가 결과로 가는지 다시 시작인지) */
  get hasDone() { return active && stats.completed > 0; },
  get category() { return category; },
  get emph() { return emph; },
  get cats() { return langCats; },
  get lang(): Lang | null { return session ? session.lang : null; },
};

let session: Session | null = null;
let lastVal = '';
/** 화면 효과용: 지금 틀린 글자 수와, 방금 친 글자가 틀렸는지 */
let wrongCount = 0;
let lastBad = false;
export interface Stroke { error: boolean; clean: boolean; space: boolean; done: boolean }
let strokeListener: ((s: Stroke) => void) | null = null;
/** 키를 칠 때마다 알린다. 화면이 다시 그려지기 전에 동기로 부른다. 해제 함수를 돌려준다. */
export function onStroke(fn: (s: Stroke) => void): () => void {
  strokeListener = fn;
  return () => { if (strokeListener === fn) strokeListener = null; };
}
let inputEl: HTMLTextAreaElement | null = null;
let token = 0;
let slowTimer: ReturnType<typeof setTimeout> | undefined;
let pendingFocus = false;
let droppedShown = false;

// ---- 입력칸 ----
export function registerInput(el: HTMLTextAreaElement | null): void { inputEl = el; }
export function focusInput(): void { try { inputEl?.focus({ preventScroll: true }); } catch { /* 포커스할 수 없는 상태 */ } }
export function blurInput(): void { inputEl?.blur(); }
/** 화면이 그려진 뒤(입력칸이 보이고 풀린 뒤) 입력칸에 포커스를 준다. 아직 문장을 못 불러왔으면 준비되는 즉시. */
export function focusSoon(): void {
  if (practice.ready) { void tick().then(focusInput); return; }
  pendingFocus = true;
}

// ---- 문장 풀 ----
const cache = new Map<Lang, readonly Entry[]>();
const inflight = new Map<Lang, Promise<readonly Entry[]>>();
let byText = new Map<string, Entry>();
function pool(lang: Lang): Promise<readonly Entry[]> {
  let p = inflight.get(lang);
  if (!p) {
    p = loadSentences(lang);
    inflight.set(lang, p);
    p.then((w) => cache.set(lang, w), () => {}).finally(() => inflight.delete(lang));
  }
  return p;
}

function clearSlow() { clearTimeout(slowTimer); slowTimer = undefined; slow = false; }

function sync(): void {
  const s = session;
  if (!s) return;
  const a = s.agg, total = s.sentences.length;
  view = s.view();
  text = s.text;
  const en = byText.get(s.text);
  category = en?.c ?? null; emph = en?.em ?? null;
  prog = s.ranges.map(([a, b]) => Math.max(0, Math.min(s.prev.length - a, b - a)) / (b - a));
  typed = lastVal;
  stats = {
    speed: a.sentences ? fmtSpeed(speedOf(s.lang, a)) : '–',
    acc: a.keystrokes ? fmtPct(accuracyOf(a)) : '–',
    done: Math.min(a.sentences + (s.finished ? 0 : 1), total),
    completed: a.sentences,
    total,
    unit: speedUnit(s.lang),
  };
  dirty = phase === 'practice' && !s.finished && s.started;
}

function begin(entries: readonly Entry[]): void {
  byText = new Map(entries.map((e) => [e.t, e]));
  langCats = [...new Set(entries.map((e) => e.c))];
  // 켜 둔 카테고리의 문장만 쓴다. 이 언어에 켜진 카테고리가 하나도 없으면 전체에서 뽑는다.
  const on = entries.filter((e) => !settings.offCats.includes(e.c));
  const words = (on.length ? on : entries).map((e) => e.t);
  const orient = typeof matchMedia === 'function' && matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape';
  session = new Session({ lang: settings.lang, sentences: pickSentences(words, settings.count), device: settings.device, orient });
  lastVal = ''; typed = '';
  wrongCount = 0; lastBad = false;
  resetPace();
  clearSlow();
  load = 'ready'; phase = 'practice'; result = null; active = true;
  epoch++; seq++;
  sync();
  if (pendingFocus) { pendingFocus = false; void tick().then(focusInput); }
}

/** 문장 수·카테고리 설정을 바꿨을 때: 아직 한 글자도 안 친 판이면 새 설정으로 다시 뽑는다. */
export function rerollIfIdle(): void {
  if (phase === "practice" && session && !session.finished && !session.started) void startPractice();
}

/** 새 판을 시작한다. 문장을 이미 불러왔으면 바로 시작하고, 아니면 불러온다(150ms 를 넘길 때만 '불러오는 중'). */
export function startPractice(): Promise<void> {
  const my = ++token, lang = settings.lang;
  phase = 'practice';
  const hit = cache.get(lang);
  if (hit) { begin(hit); return Promise.resolve(); }
  session = null; active = false; view = null; text = ''; typed = ''; lastVal = ''; dirty = false; stats = { ...EMPTY_STATS, unit: speedUnit(lang) };
  load = 'loading';
  clearSlow();
  slowTimer = setTimeout(() => { if (token === my && load === 'loading') slow = true; }, LOADING_DELAY_MS);
  return pool(lang).then(
    (w) => { if (token === my) begin(w); },
    () => { if (token === my) { clearSlow(); load = 'error'; } },
  );
}

export function retryLoad(): void {
  pendingFocus = true;
  void startPractice();
}

// ---- 저장 ----
async function save(rec: SessionRecord): Promise<void> {
  const r = await addSessions([rec]);
  // 오래된 기록을 정리했다는 알림은 이 세션에서 처음 한 번만 한다
  if (r.dropped > 0 && !droppedShown) { droppedShown = true; toast(STORAGE_COPY.dropped(r.dropped)); }
}

/** 진행 중인 판에 완료한 문장이 있으면 그 기록을 저장한다(언어를 바꾸기 직전 등). 저장한 판은 더 이어가지 않는다. */
async function saveProgress(): Promise<void> {
  if (phase === 'practice' && session && !session.finished && session.agg.sentences > 0) {
    const rec = session.record();
    session = null; active = false; dirty = false;
    await save(rec);
  }
}

// ---- 입력 ----
/** 입력칸의 값이 바뀔 때마다 부른다. 'clear' 면 입력칸을 비워야 한다(문장 완료). */
export function handleInput(raw: string): 'clear' | 'keep' | { set: string } {
  const s = session;
  if (!s || s.finished || phase !== 'practice') return 'keep';
  s.ignoreExtraSpaces = settings.ignoreExtraSpaces;
  const res: InputResult = s.input(normalizeValue(raw), performance.now());
  const now = s.value;
  lastVal = now;
  if (res.kind === 'key' || res.kind === 'auto') noteKey(performance.now());
  if (res.kind === 'complete') {
    lastVal = '';
    if (res.finished) { void finish(); return 'clear'; }
    strokeListener?.({ error: false, clean: !lastBad, space: true, done: true });
    wrongCount = 0; lastBad = false;
    seq++;
    sync();
    return 'clear';
  }
  sync();
  const v = s.view();
  const wrong = v.chars.filter((c) => c.state === 'wrong').length;
  lastBad = v.overflow || v.chars[Array.from(composeJamo(now)).length - 1]?.state === 'wrong';
  if (res.kind === 'key' || res.kind === 'auto' || res.kind === 'lang') {
    strokeListener?.({ error: wrong > wrongCount, clean: !lastBad, space: now.endsWith(' '), done: false });
  }
  wrongCount = wrong;
  return now === raw ? 'keep' : { set: now };
}

/** Enter: 입력이 문장과 같으면 스페이스를 친 것처럼 문장을 마친다. */
export function submitSentence(): 'clear' | 'keep' | { set: string } {
  return lastVal ? handleInput(lastVal + ' ') : 'keep';
}

async function finish(): Promise<void> {
  const s = session;
  if (!s) return;
  const rec = s.record();
  result = rec; phase = 'result'; dirty = false;
  blurInput();
  // 저장을 기다리지 않고 결과부터 보여 준다. 실패하면 상단 바의 칩이 남아서 알린다.
  if (rec.sentences > 0) await save(rec);
}

/** 그만하기: 완료한 문장이 있으면 지금까지를 기록하고 결과로, 없으면 새 문장으로 다시 시작한다. */
export async function endEarly(): Promise<void> {
  if (session && session.agg.sentences > 0) await finish();
  else { focusSoon(); await startPractice(); }
}

/** 결과에서 '다시 시작' */
export function restart(): void {
  focusSoon();
  void startPractice();
}

/** 언어를 바꾼다. 연습 중이고 완료한 문장이 있으면 그 기록을 저장한 뒤 새 연습을 시작한다*/
export async function switchLang(lang: Lang): Promise<void> {
  if (lang === settings.lang) return;
  // 기록은 이 줄에서 바로 떠 둔다(saveProgress 는 첫 await 전까지 동기). 저장이 끝나기를 기다리지 않고 화면부터 바꾼다.
  const saving = saveProgress();
  settings.lang = lang;
  focusSoon();
  await startPractice();
  await saving;
}

/** 분석 창을 닫고 연습으로 돌아왔을 때: 그 사이 언어가 바뀌었으면 이전 판을 저장하고 새로 시작한다. */
export async function resumePractice(): Promise<void> {
  if (phase !== 'practice') return;
  if (session && session.lang !== settings.lang) {
    const saving = saveProgress();
    focusSoon();
    await startPractice();
    await saving;
    return;
  }
  focusSoon();
}
