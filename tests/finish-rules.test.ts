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
