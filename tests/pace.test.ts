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

import { paceHeat } from '../src/lib/state/pace';
describe('속도에 따른 색', () => {
  beforeEach(() => resetPace());
  it('쉬면 0, 빠르면 1 에 가깝다', () => {
    expect(paceHeat(1000)).toBe(0);
    let t = 1000;
    for (let i = 0; i < 20; i++) { noteKey(t); t += 100; }
    expect(paceHeat(t - 100)).toBeGreaterThan(0.9);
  });
  it('분당 500타 근처에서 한 바퀴가 0.2초 안쪽으로 돈다', () => {
    let t = 1000;
    for (let i = 0; i < 20; i++) { noteKey(t); t += 120; }
    expect(paceRate(t - 120)).toBeGreaterThan(5);
  });
});
