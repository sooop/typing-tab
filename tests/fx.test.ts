import { describe, it, expect } from 'vitest';
import { FX, RAINBOW, rainbowAt, speedColor } from '../src/lib/fx/values';

describe('타속 색', () => {
  it('느리면 노랑, 이어서 파랑, 녹색, 500타부터 보라', () => {
    expect(speedColor(0)).toEqual([234, 179, 8]);
    expect(speedColor(280)).toEqual([37, 99, 235]);
    expect(speedColor(420)).toEqual([34, 197, 94]);
    expect(speedColor(500)).toEqual([139, 92, 246]);
    expect(speedColor(2000)).toEqual([139, 92, 246]);
  });
  it('무지개에는 오타와 헷갈리는 빨강이 없다', () => {
    for (const [r, g, b] of RAINBOW) expect(r > 180 && g < 80 && b < 80).toBe(false);
    expect(rainbowAt(-0.01)).toBe(RAINBOW.length - 1);
  });
  it('값은 타속을 따라 양 끝이 정해져 있다', () => {
    expect([FX.gap(0), FX.gap(1)]).toEqual([14, 26]);
    expect(FX.out(1)).toBeLessThan(FX.out(0));
  });
});
