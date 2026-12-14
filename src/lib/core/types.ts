// 원본 core(legacy/typings.html 의 TP) 가 다루는 자료 모양.

export type Lang = 'ko' | 'en';
export type DeviceId = 'air' | 'mini';
export type Orient = 'landscape' | 'portrait';

/** keyOf 가 돌려주는 키 정보. script: 'en' 영문 층, 'ko' 한글 층, 'sym' 쉬프트·숫자·기호 층. */
export type Script = 'en' | 'ko' | 'sym';
export interface KeyInfo {
  code: string;
  shift: boolean;
  script: Script;
}

/** 오류 유형. classify 는 다른 언어 자판으로 친 경우 'lang' 을 돌려준다. */
export type ErrType = 'shiftMissed' | 'shiftWrong' | 'neighbor' | 'other';
export interface Classified {
  type: ErrType | 'lang';
  ke: KeyInfo | null;
  kt: KeyInfo | null;
  dx?: number;
  dy?: number;
}

export interface KeyCount {
  n: number;
  miss: number;
}
export interface DirStat {
  n: number;
  dx: number;
  dy: number;
}
export interface ByType {
  shiftMissed: number;
  shiftWrong: number;
  neighbor: number;
  other: number;
}

/** 집계 구조 (newAgg 의 모양). */
export interface Agg {
  sentences: number;
  activeMs: number;
  tokens: number;
  chars: number;
  keystrokes: number;
  errors: number;
  backspaces: number;
  byType: ByType;
  langSlips: number;
  autoFixes: number;
  shiftNeeded: number;
  shiftPlain: number;
  keys: Record<string, KeyCount>;
  conf: Record<string, number>;
  dirs: Record<string, DirStat>;
}

export interface AggResult {
  agg: Agg;
  count: number;
  speed: number;
  accuracy: number;
}
export interface KeyStat {
  code: string;
  n: number;
  miss: number;
  rate: number;
  enough: boolean;
}
export interface Confusion {
  from: string;
  to: string;
  count: number;
  near: boolean;
}

/** 저장되는 한 판의 기록 (Session.record 의 결과). orient 는 이 판단부터 생기므로 옛 기록에는 없다. */
export interface SessionRecord extends Agg {
  id: string;
  ts: number;
  lang: Lang;
  device: DeviceId;
  orient?: Orient;
  planned: number;
  speed: number;
  accuracy: number;
  endedAt: number;
}

export interface SessionOptions {
  lang: Lang;
  sentences: readonly string[];
  device?: DeviceId;
  orient?: Orient;
  now?: number;
}

export type CharState = 'pending' | 'part' | 'done' | 'wrong';
export interface ViewChar {
  ch: string;
  state: CharState;
  /** 틀린 글자. 화면에는 원문이 아니라 입력한 글자('어' 대신 '업', '장' 대신 '정')를 보여 줘야 오타 자리가 드러나고, 입력이 이어져도 글자가 원문과 입력 사이에서 바뀌어 보이지 않는다. */
  typedBad?: true;
}
export interface SessionView {
  chars: ViewChar[];
  cur: number;
  overflow: boolean;
}

export interface KeyResult {
  kind: 'key';
  ok: boolean;
  type?: ErrType;
}
export interface LangResult {
  kind: 'lang';
}

/** Session.input 의 반환 유니온. */
export type InputResult =
  | { kind: 'none' }
  | { kind: 'back' }
  | { kind: 'auto' }
  | LangResult
  | KeyResult
  | { kind: 'complete'; last: InputResult; finished: boolean };
