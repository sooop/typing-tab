// 분석 화면의 순수 계산: 추이 차트의 눈금, 점 위치, 히트맵 키 배치와 방향키 이동.
// 눈금 계산(niceStep, lo/hi)은 원본(legacy/typings.html 3914~3942행 lineChart·niceStep)과 같은 값을 낸다.
import { ROWS, SPACE, keyPos } from '$lib/core';
import type { DeviceId, SessionRecord } from '$lib/core';

// ---------- 필터와 추이 ----------
export type DeviceFilter = 'all' | DeviceId;

/** 현재 언어의 기록만, 기기 필터가 'all' 이 아니면 그 기기의 기록만. */
export function filterSessions(list: readonly SessionRecord[], lang: SessionRecord['lang'], dev: DeviceFilter): SessionRecord[] {
  return list.filter((s) => s.lang === lang && (dev === 'all' || s.device === dev));
}

/** 오래된 판부터 최근 n판. */
export function trendPoints(list: readonly SessionRecord[], n: number): SessionRecord[] {
  return list.slice().sort((x, y) => x.ts - y.ts).slice(-n);
}

// ---------- 추이 차트 ----------
export const CHART = { W: 480, H: 190, L: 46, R: 14, T0: 14, B: 28 } as const;

export function niceStep(raw: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(raw || 1))), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

export interface Scale { lo: number; hi: number; step: number; ticks: number[] }

/** 값 목록과 종류(pct: 정확도처럼 0~100 범위)로 눈금 범위와 눈금 값을 정한다. */
export function trendScale(vals: readonly number[], pct: boolean): Scale {
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (pct) {
    hi = 100;
    lo = Math.max(0, Math.floor((lo - 3) / 5) * 5);
    if (hi - lo < 10) lo = hi - 10;
  } else {
    lo = 0;
    hi = Math.max(10, hi * 1.15);
  }
  const step = niceStep((hi - lo) / 3);
  if (!pct) hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(v);
  return { lo, hi, step, ticks };
}

/** i 번째 점의 x. 점이 하나면 가운데. */
export const chartX = (i: number, n: number): number =>
  n === 1 ? (CHART.L + CHART.W - CHART.R) / 2 : CHART.L + (i * (CHART.W - CHART.L - CHART.R)) / (n - 1);
export const chartY = (v: number, lo: number, hi: number): number =>
  CHART.T0 + (1 - (v - lo) / (hi - lo)) * (CHART.H - CHART.T0 - CHART.B);

/** 화면 x(0~1, svg 폭에 대한 비율)에 가장 가까운 점의 번호. 같은 거리면 앞의 점. */
export function nearestIndex(n: number, ratioX: number): number {
  const x = ratioX * CHART.W;
  let best = 0, d = Infinity;
  for (let i = 0; i < n; i++) {
    const dd = Math.abs(chartX(i, n) - x);
    if (dd < d) { d = dd; best = i; }
  }
  return best;
}

/** 차트 위에서 방향키·Home/End 로 점을 옮긴다. 처리하지 않는 키는 null. 끝에서는 멈춘다. */
export function stepIndex(i: number, n: number, key: string): number | null {
  if (key === 'ArrowLeft' || key === 'ArrowDown') return Math.max(0, i - 1);
  if (key === 'ArrowRight' || key === 'ArrowUp') return Math.min(n - 1, i + 1);
  if (key === 'Home') return 0;
  if (key === 'End') return n - 1;
  return null;
}

// ---------- 히트맵 ----------
export const HEAT = { U: 46, K: 40, PAD: 4 } as const;
/** 가장 오타율이 높은 키가 이 값보다 낮아도 색 농도의 100% 를 이 값으로 잡는다(원본 Math.max(0.1, …)). */
export const HEAT_MIN_MAX_RATE = 0.1;
/** 농도가 이 값을 넘으면 글자색을 밝은색(--on-heat)으로 바꾼다. */
export const HEAT_HOT = 0.75;

export interface HeatKey { code: string; row: number; x: number; y: number; w: number; cx: number }

/** 키보드 배치(기기별 들여쓰기)대로 놓은 키 목록. 줄 순서, 줄 안은 왼쪽부터. 마지막 줄은 스페이스. */
export function heatKeys(device: DeviceId): HeatKey[] {
  const { U, K, PAD } = HEAT;
  const out: HeatKey[] = [];
  ROWS.forEach((row, r) => row.forEach((code) => {
    const p = keyPos(code, device)!;
    out.push({ code, row: r, x: PAD + p.x * U, y: PAD + r * U, w: K, cx: PAD + p.x * U + K / 2 });
  }));
  const w = (SPACE.x1 - SPACE.x0) * U + K;
  out.push({ code: 'Space', row: SPACE.y, x: PAD + SPACE.x0 * U, y: PAD + SPACE.y * U, w, cx: PAD + SPACE.x0 * U + w / 2 });
  return out;
}

export function heatSize(device: DeviceId): { W: number; H: number } {
  const { U, PAD } = HEAT;
  const maxX = Math.max(...ROWS.flatMap((row) => row.map((c) => keyPos(c, device)!.x)));
  return { W: (maxX + 1) * U + PAD * 2, H: (ROWS.length + 1) * U + PAD * 2 };
}

/** 색 농도 0~1. 표본이 부족하면 0. */
export const heatLevel = (rate: number, maxRate: number, enough: boolean): number => (enough ? Math.min(rate / maxRate, 1) : 0);
export const heatMax = (rates: readonly number[]): number => Math.max(HEAT_MIN_MAX_RATE, ...rates);

/** 방향키·Home/End 로 옮겨 갈 키. 옮길 곳이 없거나 처리하지 않는 키면 null. 위아래는 배치 좌표상 가장 가까운 키. */
export function navKey(keys: readonly HeatKey[], code: string, key: string, ctrl = false): string | null {
  const cur = keys.find((k) => k.code === code);
  if (!cur) return null;
  const rowOf = (r: number) => keys.filter((k) => k.row === r).sort((a, b) => a.cx - b.cx);
  const same = rowOf(cur.row), i = same.findIndex((k) => k.code === code);
  let next: HeatKey | undefined;
  if (key === 'ArrowLeft') next = same[i - 1];
  else if (key === 'ArrowRight') next = same[i + 1];
  else if (key === 'Home') next = ctrl ? rowOf(0)[0] : same[0];
  else if (key === 'End') { const last = rowOf(Math.max(...keys.map((k) => k.row))); next = ctrl ? last[last.length - 1] : same[same.length - 1]; }
  else if (key === 'ArrowUp' || key === 'ArrowDown') {
    const to = rowOf(cur.row + (key === 'ArrowUp' ? -1 : 1));
    for (const k of to) if (!next || Math.abs(k.cx - cur.cx) < Math.abs(next.cx - cur.cx)) next = k;
  } else return null;
  return next && next.code !== code ? next.code : null;
}
