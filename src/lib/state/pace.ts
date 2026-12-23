// 최근 타수에 맞춘 속도 신호. 반응형이 아니고, 화면의 매 프레임 루프가 paceRate()·paceHeat() 를 읽는다.
// 입력 간격의 지수이동평균(약 최근 7타)을 쓰고, 입력이 멈추면 느린 기본 속도로 천천히 돌아간다.

const ALPHA = 0.25;
const MAX_GAP = 2000; // 이보다 긴 간격은 쉬는 것으로 보고 2초로 본다
export const MIN_RATE = 0.6; // 초당 바퀴 수
export const MAX_RATE = 6;
/** 이 타수(분당)부터 밑줄 빛이 눈에 띄게 빨라지기 시작한다 */
const FAST_CPM = 300;
/** 색이 변하기 시작하는 타수와 가장 뜨거운 색이 되는 타수(분당) */
const HEAT_FROM = 100, HEAT_TO = 500;

let ema = 0;
let last = 0;

/** 키 입력이 있었다(performance.now() 기준 ms) */
export function noteKey(t: number): void {
  if (last) {
    const d = Math.min(Math.max(t - last, 1), MAX_GAP);
    ema = ema ? ema * (1 - ALPHA) + d * ALPHA : d;
  }
  last = t;
}

export function resetPace(): void { ema = 0; last = 0; }

/** 지금 초당 입력 수. 마지막 입력 뒤로 간격보다 오래 쉬었으면 그 쉼도 평균에 반영한다. */
function kpsAt(now: number): number {
  if (!ema) return 0;
  return 1000 / Math.min(Math.max(ema, now - last), MAX_GAP * 2);
}

/** 지금 분당 타수 */
export const paceCpm = (now: number): number => kpsAt(now) * 60;

/** 지금 목표 속도(초당 바퀴 수). 보통 속도까지는 완만하게, FAST_CPM 을 넘으면 가파르게 올라 빠른 타자에게 충분히 빠르게 보인다. */
export function paceRate(now: number): number {
  if (!ema) return MIN_RATE;
  const kps = kpsAt(now), knee = FAST_CPM / 60;
  const r = kps <= knee ? 0.4 + kps * 0.3 : 0.4 + knee * 0.3 + (kps - knee) * 1.6;
  return Math.min(MAX_RATE, Math.max(MIN_RATE, r));
}

/** 속도에 따른 색의 진행(0 느림 ~ 1 매우 빠름). 화면이 이 값으로 점과 밑줄의 색을 정한다. */
export function paceHeat(now: number): number {
  const cpm = paceCpm(now);
  return Math.min(1, Math.max(0, (cpm - HEAT_FROM) / (HEAT_TO - HEAT_FROM)));
}
