import { describe, it, expect, beforeEach } from 'vitest';
import { noteKey, paceRate, resetPace, MIN_RATE, MAX_RATE } from '../src/lib/state/pace';

describe('타수 속도 신호', () => {
  beforeEach(() => resetPace());
  it('입력이 없으면 기본(최저) 속도', () => {
    expect(paceRate(1000)).toBe(MIN_RATE);
  });
  it('빨리 칠수록 빨라지고 상한을 넘지 않는다', () => {
    let t = 1000;
    for (let i = 0; i < 12; i++) { noteKey(t); t += 120; }
    const fast = paceRate(t - 120);
    resetPace(); t = 1000;
    for (let i = 0; i < 12; i++) { noteKey(t); t += 600; }
    const slow = paceRate(t - 600);
    expect(fast).toBeGreaterThan(slow);
    expect(fast).toBeLessThanOrEqual(MAX_RATE);
    expect(slow).toBeGreaterThanOrEqual(MIN_RATE);
  });
  it('쉬면 기본 속도로 돌아간다', () => {
    let t = 1000;
    for (let i = 0; i < 12; i++) { noteKey(t); t += 120; }
    expect(paceRate(t + 10000)).toBe(MIN_RATE);
  });
});
