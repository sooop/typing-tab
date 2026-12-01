// 분석 화면의 순수 계산. 기대값은 원본(legacy/typings.html lineChart·niceStep, 3914~3942행)의 수식을 손으로 계산한 것이다.
import { describe, expect, it } from 'vitest';
import type { SessionRecord } from '../src/lib/core';
import {
  CHART, chartX, chartY, filterSessions, heatKeys, heatLevel, heatMax, heatSize, navKey, nearestIndex, niceStep, stepIndex, trendPoints, trendScale,
} from '../src/lib/views/analysis/chart';

describe('niceStep', () => {
  it.each([
    [10 / 3, 5], [1, 1], [0, 1], [2, 2], [7, 10], [12, 20], [45, 50], [100, 100], [115, 200], [0.5, 0.5],
  ])('niceStep(%d) = %d', (raw, want) => expect(niceStep(raw)).toBeCloseTo(want, 10));
});

describe('trendScale: 타속(0 에서 시작)', () => {
  it('100·200·300 → hi 345 → step 200 → 400', () => {
    const s = trendScale([100, 200, 300], false);
    expect([s.lo, s.hi, s.step, s.ticks]).toEqual([0, 400, 200, [0, 200, 400]]);
  });
  it('전부 0 이면 hi 는 10, 눈금 0·5·10', () => {
    const s = trendScale([0, 0], false);
    expect([s.lo, s.hi, s.step, s.ticks]).toEqual([0, 10, 5, [0, 5, 10]]);
  });
  it('한 점 250 → hi 287.5 → step 100 → 300', () => {
    const s = trendScale([250], false);
    expect([s.hi, s.step, s.ticks]).toEqual([300, 100, [0, 100, 200, 300]]);
  });
  it('40·60 → hi 69 → step 50 → 100', () => {
    const s = trendScale([40, 60], false);
    expect([s.hi, s.step, s.ticks]).toEqual([100, 50, [0, 50, 100]]);
  });
  it('작은 값 8 → hi 는 최소 10', () => {
    const s = trendScale([8], false);
    expect([s.hi, s.ticks]).toEqual([10, [0, 5, 10]]);
  });
});

describe('trendScale: 정확도(상한 100)', () => {
  it('98.2·99.1 → lo 95 인데 범위가 5 라 lo 90', () => {
    const s = trendScale([98.2, 99.1], true);
    expect([s.lo, s.hi, s.step, s.ticks]).toEqual([90, 100, 5, [90, 95, 100]]);
  });
  it('60·80 → lo 55, step 20, 눈금은 lo 위의 20 배수', () => {
    const s = trendScale([60, 80], true);
    expect([s.lo, s.hi, s.step, s.ticks]).toEqual([55, 100, 20, [60, 80, 100]]);
  });
  it('0·50 → lo 는 0 아래로 내려가지 않는다', () => {
    const s = trendScale([0, 50], true);
    expect([s.lo, s.step, s.ticks]).toEqual([0, 50, [0, 50, 100]]);
  });
  it('전부 100 → lo 90', () => {
    const s = trendScale([100, 100], true);
    expect([s.lo, s.ticks]).toEqual([90, [90, 95, 100]]);
  });
  it('85.5 → lo 80, step 10', () => {
    const s = trendScale([85.5], true);
    expect([s.lo, s.step, s.ticks]).toEqual([80, 10, [80, 90, 100]]);
  });
  it('70 → lo 65, step 20, 눈금 80·100', () => {
    const s = trendScale([70], true);
    expect([s.lo, s.step, s.ticks]).toEqual([65, 20, [80, 100]]);
  });
});

describe('차트 좌표', () => {
  it('점이 하나면 가운데, 여럿이면 양끝이 L 과 W-R', () => {
    expect(chartX(0, 1)).toBe(256);
    expect([chartX(0, 3), chartX(1, 3), chartX(2, 3)]).toEqual([46, 256, 466]);
    expect(chartX(19, 20)).toBe(CHART.W - CHART.R);
  });
  it('y: lo 는 아래(162), hi 는 위(14), 가운데는 88', () => {
    expect([chartY(0, 0, 100), chartY(100, 0, 100), chartY(50, 0, 100)]).toEqual([162, 14, 88]);
  });
  it('가장 가까운 점의 번호', () => {
    expect([nearestIndex(3, 0), nearestIndex(3, 0.5), nearestIndex(3, 1), nearestIndex(1, 0.9)]).toEqual([0, 1, 2, 0]);
  });
  it('방향키·Home/End 는 끝에서 멈춘다', () => {
    expect([stepIndex(0, 5, 'ArrowLeft'), stepIndex(4, 5, 'ArrowRight'), stepIndex(2, 5, 'ArrowRight'), stepIndex(2, 5, 'Home'), stepIndex(2, 5, 'End'), stepIndex(2, 5, 'a')])
      .toEqual([0, 4, 3, 0, 4, null]);
  });
});

describe('히트맵 배치와 방향키', () => {
  const air = heatKeys('air');
  const mini = heatKeys('mini');
  it('배치 크기와 대표 키 위치', () => {
    expect(heatSize('air')).toEqual({ W: 468, H: 192 });
    expect(heatSize('mini')).toEqual({ W: 468, H: 192 });
    expect(air).toHaveLength(29);
    const q = air.find((k) => k.code === 'KeyQ')!, sp = air.find((k) => k.code === 'Space')!;
    expect([q.x, q.y, q.cx]).toEqual([4, 4, 24]);
    expect([sp.x, sp.y, sp.w, sp.cx, sp.row]).toEqual([119, 142, 270, 254, 3]);
  });
  it('기기에 따라 들여쓰기가 다르다', () => {
    expect(air.find((k) => k.code === 'KeyA')!.x).toBeCloseTo(4 + 0.3 * 46, 10);
    expect(mini.find((k) => k.code === 'KeyA')!.x).toBeCloseTo(4 + 0.4 * 46, 10);
  });
  it('좌우는 줄 안에서 이웃으로, 끝에서는 멈춘다', () => {
    expect(navKey(air, 'KeyG', 'ArrowRight')).toBe('KeyH');
    expect(navKey(air, 'KeyG', 'ArrowLeft')).toBe('KeyF');
    expect(navKey(air, 'KeyQ', 'ArrowLeft')).toBeNull();
    expect(navKey(air, 'Space', 'ArrowRight')).toBeNull();
  });
  it('위아래는 배치 좌표상 가장 가까운 키(기기별로 다르다)', () => {
    expect(navKey(air, 'KeyQ', 'ArrowDown')).toBe('KeyA');
    expect(navKey(air, 'KeyQ', 'ArrowUp')).toBeNull();
    expect(navKey(air, 'KeyP', 'ArrowDown')).toBe('KeyL');
    expect(navKey(air, 'KeyL', 'ArrowDown')).toBe('Period');
    expect(navKey(air, 'KeyF', 'ArrowDown')).toBe('KeyV');
    expect(navKey(air, 'Space', 'ArrowUp')).toBe('KeyB');
    expect(navKey(air, 'KeyB', 'ArrowDown')).toBe('Space');
  });
  it('Home/End 는 줄의 처음·끝, Ctrl 이면 전체의 처음·끝', () => {
    expect(navKey(air, 'KeyG', 'Home')).toBe('KeyA');
    expect(navKey(air, 'KeyG', 'End')).toBe('KeyL');
    expect(navKey(air, 'KeyG', 'Home', true)).toBe('KeyQ');
    expect(navKey(air, 'KeyG', 'End', true)).toBe('Space');
    expect(navKey(air, 'KeyA', 'Home')).toBeNull();
  });
  it('처리하지 않는 키·없는 키는 null', () => {
    expect(navKey(air, 'KeyG', 'x')).toBeNull();
    expect(navKey(air, 'Nope', 'ArrowRight')).toBeNull();
  });
});

describe('히트맵 색 농도', () => {
  it('오타율 / 최댓값, 1 로 자르고, 표본 부족이면 0', () => {
    expect(heatLevel(0.2, 0.4, true)).toBe(0.5);
    expect(heatLevel(0.9, 0.4, true)).toBe(1);
    expect(heatLevel(0.2, 0.4, false)).toBe(0);
  });
  it('최댓값은 최소 0.1', () => {
    expect([heatMax([]), heatMax([0.05]), heatMax([0.3, 0.1])]).toEqual([0.1, 0.1, 0.3]);
  });
});

describe('필터와 추이 점', () => {
  const rec = (id: string, ts: number, lang: 'ko' | 'en', device: 'air' | 'mini') => ({ id, ts, lang, device }) as unknown as SessionRecord;
  const list = [rec('a', 5, 'ko', 'air'), rec('b', 4, 'en', 'air'), rec('c', 3, 'ko', 'mini'), rec('d', 2, 'ko', 'air'), rec('e', 1, 'ko', 'mini')];
  it('언어와 기기로 거른다', () => {
    expect(filterSessions(list, 'ko', 'all').map((s) => s.id)).toEqual(['a', 'c', 'd', 'e']);
    expect(filterSessions(list, 'ko', 'mini').map((s) => s.id)).toEqual(['c', 'e']);
    expect(filterSessions(list, 'en', 'mini')).toEqual([]);
  });
  it('최근 n판을 오래된 순으로, 원본 배열은 건드리지 않는다', () => {
    expect(trendPoints(list, 3).map((s) => s.id)).toEqual(['c', 'b', 'a']);
    expect(list[0].id).toBe('a');
  });
});
