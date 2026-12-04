// 최근 타수에 맞춘 속도 신호. 반응형이 아니고, 화면의 매 프레임 루프가 paceRate() 를 읽는다.
// 입력 간격의 지수이동평균(약 최근 7타)을 쓰고, 입력이 멈추면 느린 기본 속도로 천천히 돌아간다.

const ALPHA = 0.25;
const MAX_GAP = 2000; // 이보다 긴 간격은 쉬는 것으로 보고 2초로 본다
export const MIN_RATE = 0.6; // 초당 바퀴 수
export const MAX_RATE = 3;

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

/** 지금 목표 속도(초당 바퀴 수). 마지막 입력 뒤로 간격보다 오래 쉬었으면 그 쉼도 평균에 반영한다. */
export function paceRate(now: number): number {
  if (!ema) return MIN_RATE;
  const gap = Math.max(ema, now - last);
  const kps = 1000 / Math.min(gap, MAX_GAP * 2);
  return Math.min(MAX_RATE, Math.max(MIN_RATE, 0.4 + kps * 0.3));
}
