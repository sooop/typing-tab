import { describe, it, expect } from 'vitest';
import { Session } from '../src/lib/core';

const mk = () => new Session({ lang: 'ko', sentences: ['가나.', '다라.'], now: 0 });
describe('문장 마침 규칙', () => {
  it('구두점으로는 끝나지 않고 스페이스로 끝난다', () => {
    const s = mk();
    s.input('가나', 0.5);
    expect(s.input('가나.', 1).kind).toBe('key');
    expect(s.idx).toBe(0);
    expect(s.input('가나. ', 2).kind).toBe('complete');
    expect(s.idx).toBe(1);
    expect(s.agg.errors).toBe(0);
  });
  it('스페이스 두 번이 구두점이 된다', () => {
    const s = mk();
    s.input('가나', 1);
    s.input('가나 ', 2);
    s.input('가나  ', 3);
    expect(s.value).toBe('가나.');
    expect(s.input(s.value + ' ', 4).kind).toBe('complete');
  });
  it('앞 스페이스는 무시한다', () => {
    const s = mk();
    s.input('  ', 0.5);
    s.input('  가', 1);
    expect(s.value).toBe('가');
    expect(s.input('', 2).kind).toBe('back');
    expect(s.input(' ', 3).kind).toBe('none');
    expect(s.agg.errors).toBe(0);
  });
});

describe('예측 입력 집계', () => {
  it('한 낱말 안의 자동 수정은 키로 집계한다', () => {
    const s = new Session({ lang: 'en', sentences: ['hello world.'], now: 0 });
    s.input('h', 1);
    expect(s.input('hello', 2).kind).toBe('auto');
    expect(s.agg.autoFixes).toBe(1);
    expect(s.agg.keystrokes).toBe(5);
  });
  it('여러 낱말을 한꺼번에 넣으면 집계하지 않는다', () => {
    const s = new Session({ lang: 'en', sentences: ['hello world.'], now: 0 });
    expect(s.input('hello world', 1).kind).toBe('auto');
    expect(s.agg.keystrokes).toBe(0);
  });
});

describe('스페이스 두 번 구두점', () => {
  it('첫 스페이스를 오타로 세지 않는다 (직접 변환)', () => {
    const s = mk();
    s.input('가나', 1); s.input('가나 ', 2); s.input('가나  ', 3);
    expect(s.input(s.value + ' ', 4).kind).toBe('complete');
    expect(s.agg.errors).toBe(0);
  });
  it('입력기가 "가나. " 로 바꿔 보내도 오타가 아니다', () => {
    const s = mk();
    s.input('가나', 1); s.input('가나 ', 2);
    expect(s.input('가나. ', 3).kind).toBe('complete');
    expect(s.agg.errors).toBe(0);
    expect(s.agg.keystrokes).toBe(5);
  });
});

describe('오타가 있어도 마칠 수 있다', () => {
  it('길이가 같고 오타가 있어도 스페이스로 넘어간다', () => {
    const s = new Session({ lang: 'en', sentences: ['abc def.', 'xyz.'], now: 0 });
    for (const v of ['a', 'ab', 'abc', 'abc ', 'abc d', 'abc dx', 'abc dxf', 'abc dxf.']) s.input(v, 1);
    expect(s.idx).toBe(0);
    expect(s.input('abc dxf. ', 2).kind).toBe('complete');
    expect(s.idx).toBe(1);
    expect(s.agg.errors).toBe(1);
  });
  it('아직 덜 쳤을 때의 스페이스는 마치지 않는다', () => {
    const s = new Session({ lang: 'en', sentences: ['abc def.'], now: 0 });
    s.input('abc', 1);
    expect(s.input('abc ', 2).kind).toBe('key');
    expect(s.idx).toBe(0);
  });
});

describe('자동 수정으로 고쳐진 오타', () => {
  it('입력기가 고친 오타는 오타 집계에서 뺀다', () => {
    const s = new Session({ lang: 'en', sentences: ['hello world.'], now: 0 });
    for (const v of ['h', 'he', 'hel', 'helk']) s.input(v, 1);
    expect(s.agg.errors).toBe(1);
    expect(s.input('hello', 2).kind).toBe('auto');
    expect(s.agg.errors).toBe(0);
    expect(Object.values(s.agg.byType).reduce((x, y) => x + y, 0)).toBe(0);
    expect(s.agg.keystrokes).toBe(5);
  });
  it('직접 지운 오타는 오타로 남는다', () => {
    const s = new Session({ lang: 'en', sentences: ['hello world.'], now: 0 });
    for (const v of ['h', 'he', 'hel', 'helk', 'hel', 'hell']) s.input(v, 1);
    expect(s.agg.errors).toBe(1);
  });
});

describe('연속 공백 무시', () => {
  const mk2 = () => new Session({ lang: 'ko', sentences: ['가 나.'], now: 0 });
  it('켜 두면(기본) 연속 스페이스가 하나로 보이고 오타로 세지 않는다', () => {
    const s = mk2();
    s.input('가', 1);
    s.input('가 ', 2);
    s.input('가  ', 3);
    expect(s.value).toBe('가 ');
    s.input('가   나', 4);
    expect(s.value).toBe('가 나');
    expect(s.agg.errors).toBe(0);
  });
  it('끄면 연속 스페이스를 입력한 그대로 본다', () => {
    const s = mk2();
    s.ignoreExtraSpaces = false;
    s.input('가 ', 1);
    s.input('가  ', 2);
    expect(s.value).toBe('가  ');
    expect(s.agg.errors).toBe(1);
  });
});
