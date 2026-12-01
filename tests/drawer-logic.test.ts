import { describe, expect, it } from 'vitest';
import {
  FX_TTL, IMPORT_FX_MAX, createBackdropGuard, createRowFx, exportFilename, isComposingKey, neighborId, shouldRestoreFocus, trapTarget,
} from '$lib/views/drawer/logic';
import { DRAWER, importMessage } from '$lib/copy/drawer';
import { MAX_SESSIONS } from '$lib/store/sessions.svelte';
import { MAX_IMPORT_BYTES } from '$lib/workers/data-ops';

describe('trapTarget', () => {
  it('가장자리에서만 되돌린다', () => {
    expect(trapTarget(3, 2, false)).toBe(0);
    expect(trapTarget(3, 0, true)).toBe(2);
    expect(trapTarget(3, 1, false)).toBeNull();
    expect(trapTarget(3, 1, true)).toBeNull();
  });
  it('포커스가 서랍 밖(순번 -1)이면 끝에서 들어온다', () => {
    expect(trapTarget(3, -1, false)).toBe(0);
    expect(trapTarget(3, -1, true)).toBe(2);
  });
  it('포커스 가능한 요소가 없으면 서랍에 머문다', () => {
    expect(trapTarget(0, -1, false)).toBe(-1);
  });
  it('요소가 하나면 어느 방향이든 자기 자신', () => {
    expect(trapTarget(1, 0, false)).toBe(0);
    expect(trapTarget(1, 0, true)).toBe(0);
  });
});

describe('바깥 클릭', () => {
  it('누른 지점과 뗀 지점이 둘 다 배경일 때만 닫는다', () => {
    const g = createBackdropGuard();
    g.down(true);
    expect(g.up(true)).toBe(true);
  });
  it('입력창에서 누르고 배경에서 놓으면 닫지 않는다', () => {
    const g = createBackdropGuard();
    g.down(false);
    expect(g.up(true)).toBe(false);
  });
  it('배경에서 누르고 서랍 안에서 놓으면 닫지 않는다', () => {
    const g = createBackdropGuard();
    g.down(true);
    expect(g.up(false)).toBe(false);
  });
  it('한 번 쓰면 소모되고, cancel 하면 지워진다', () => {
    const g = createBackdropGuard();
    g.down(true); g.up(true);
    expect(g.up(true)).toBe(false);
    g.down(true); g.cancel();
    expect(g.up(true)).toBe(false);
  });
});

describe('포커스 복귀', () => {
  it('연 요소가 사라졌으면 건드리지 않는다', () => {
    expect(shouldRestoreFocus({ openerAlive: false, focusNowhere: true, focusInsideClosed: false })).toBe(false);
  });
  it('그사이 다른 곳으로 포커스가 옮겨 갔으면 건드리지 않는다', () => {
    expect(shouldRestoreFocus({ openerAlive: true, focusNowhere: false, focusInsideClosed: false })).toBe(false);
  });
  it('포커스가 서랍 안이거나 어디에도 없으면 돌려준다', () => {
    expect(shouldRestoreFocus({ openerAlive: true, focusNowhere: true, focusInsideClosed: false })).toBe(true);
    expect(shouldRestoreFocus({ openerAlive: true, focusNowhere: false, focusInsideClosed: true })).toBe(true);
  });
});

describe('작은 판정', () => {
  it('한글 조합 중의 키를 거른다', () => {
    expect(isComposingKey({ isComposing: true })).toBe(true);
    expect(isComposingKey({ keyCode: 229 })).toBe(true);
    expect(isComposingKey({ isComposing: false, keyCode: 13 })).toBe(false);
  });
  it('내보내기 파일 이름', () => {
    expect(exportFilename(new Date(2026, 0, 5))).toBe('typing-practice-20260105.json');
    expect(exportFilename(new Date(2026, 11, 31))).toBe('typing-practice-20261231.json');
  });
  it('지운 행의 이웃: 아래 우선, 없으면 위, 혼자면 null', () => {
    expect(neighborId(['a', 'b', 'c'], 'b')).toBe('c');
    expect(neighborId(['a', 'b', 'c'], 'c')).toBe('b');
    expect(neighborId(['a'], 'a')).toBeNull();
    expect(neighborId(['a'], 'x')).toBeNull();
  });
});

describe('행 연출 표시', () => {
  const clock = () => { let t = 0; return { now: () => t, tick: (ms: number) => (t += ms) }; };
  it('삭제 표시는 한 번만 쓰이고, 표시하지 않은 행에는 재생하지 않는다', () => {
    const c = clock(), fx = createRowFx(c.now);
    fx.markRemoving(['a']);
    expect(fx.removing('a')).toBe(true);
    expect(fx.removing('a')).toBe(false);
    expect(fx.removing('b')).toBe(false); // 전체 삭제·창 밖으로 밀림
  });
  it('되돌린 행에만 삽입 연출', () => {
    const c = clock(), fx = createRowFx(c.now);
    fx.markFresh(['a']);
    expect(fx.freshIn('a')).toBe(true);
    expect(fx.freshIn('a')).toBe(false);
    expect(fx.freshIn('z')).toBe(false); // 더 보기로 나타난 행
  });
  it('표시는 시간이 지나면 무효: 나중에 더 보기로 나타나도 재생하지 않는다', () => {
    const c = clock(), fx = createRowFx(c.now);
    fx.markFresh(['a']); fx.markRemoving(['b']);
    c.tick(FX_TTL + 1);
    expect(fx.freshIn('a')).toBe(false);
    expect(fx.removing('b')).toBe(false);
  });
  it('가져오기: 이전에 없던 행에만, 최대 IMPORT_FX_MAX 개까지, 끝난 뒤 잠깐만', () => {
    const c = clock(), fx = createRowFx(c.now);
    fx.openImport(new Set(['old']));
    expect(fx.freshIn('old')).toBe(false);
    let n = 0;
    for (let i = 0; i < 20; i++) if (fx.freshIn('n' + i)) n++;
    expect(n).toBe(IMPORT_FX_MAX);
    fx.closeImport();
    c.tick(1000);
    expect(fx.freshIn('late')).toBe(false);
  });
});

describe('가져오기 문구', () => {
  it('추가·중복·제외(제외 = 형식 불일치 + 읽지 못한 파일)', () => {
    expect(importMessage({ add: 3, dup: 1, bad: 1, failed: 1 })).toEqual({ text: '추가 3, 중복 1, 제외 2', error: false });
  });
  it('추가·중복 없이 읽지 못한 파일만 있으면 오류', () => {
    const m = importMessage({ add: 0, dup: 0, bad: 0, failed: 2 });
    expect(m.error).toBe(true);
    expect(m.text).toContain('가져오지 못했습니다');
    expect(m.text).toContain(`${MAX_IMPORT_BYTES / 1024 / 1024}MB`);
  });
  it('일부 파일만 실패하면 건수로 알린다(오류 아님)', () => {
    expect(importMessage({ add: 2, dup: 0, bad: 0, failed: 1 })).toEqual({ text: '추가 2, 중복 0, 제외 1', error: false });
  });
  it('붙여넣은 내용에서 기록을 못 찾으면 안내', () => {
    const m = importMessage({ add: 0, dup: 0, bad: 0, failed: 0, notFound: true });
    expect(m.error).toBe(true);
    expect(m.text).toContain('붙여넣은 내용에서 연습 기록을 찾지 못했습니다');
  });
});

describe('문구의 수치는 상수에서 온다', () => {
  it('상한 표시와 전체 삭제 규모', () => {
    expect(DRAWER.history.count(MAX_SESSIONS)).toContain('(상한)');
    expect(DRAWER.history.count(MAX_SESSIONS - 1)).not.toContain('(상한)');
    expect(DRAWER.clear.confirm(1234)).toBe('기록 1,234건이 모두 삭제되며 되돌릴 수 없습니다.');
    expect(DRAWER.backup.dropOver).toContain(`${MAX_IMPORT_BYTES / 1024 / 1024}MB`);
  });
});
