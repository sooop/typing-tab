import { describe, it, expect } from 'vitest';
import { Session } from '../src/lib/core/session';

const mk = (text: string) => new Session({ lang: 'ko', sentences: [text], now: 0 });
const states = (s: Session) => s.view().chars.map((c) => c.ch + ':' + c.state).join(' ');

describe('받침 없는 글자 뒤에 잘못 붙은 받침', () => {
  it('뒤 글자가 공백인데 받침을 넣으면 앞 글자만 오타로 표시한다', () => {
    const s = mk('읽어 보고');
    s.input('읽업', 1);
    expect(states(s)).toBe('읽:done 어:wrong  :pending 보:pending 고:pending');
    expect(s.view().chars[1].typedBad).toBe(true);
    s.input('읽업 ', 2);
    expect(states(s)).toBe('읽:done 어:wrong  :done 보:pending 고:pending');
  });
  it('뒤 글자의 초성과 다른 받침도 앞 글자의 오타다', () => {
    const s = mk('아니다');
    s.input('알', 1);
    expect(states(s)).toBe('아:wrong 니:pending 다:pending');
  });
  it('뒤 글자의 초성과 같은 받침은 입력 중으로 본다', () => {
    const s = mk('아니다');
    s.input('안', 1);
    expect(states(s)).toBe('아:done 니:part 다:pending');
  });
  it('지우면 다시 정상으로 돌아온다', () => {
    const s = mk('읽어 보고');
    s.input('읽업', 1);
    s.input('읽어', 2);
    expect(states(s)).toBe('읽:done 어:done  :pending 보:pending 고:pending');
  });
});

describe('문장 끝까지 입력한 뒤의 시간', () => {
  it('끝까지 친 뒤 오래 기다렸다 스페이스를 눌러도 시간이 늘지 않는다', () => {
    const s = new Session({ lang: 'ko', sentences: ['가나', '다라'], now: 0 });
    s.input('가', 1000);
    s.input('가나', 1500);
    expect(s.input('가나 ', 31500).kind).toBe('complete');
    expect(s.agg.activeMs).toBe(500);
    expect(s.idx).toBe(1);
  });
  it('Enter(스페이스 입력)도 같다', () => {
    const s = new Session({ lang: 'ko', sentences: ['가나', '다라'], now: 0 });
    s.input('가', 1000);
    s.input('가나', 1500);
    expect(s.input(s.value + ' ', 99999).kind).toBe('complete');
    expect(s.agg.activeMs).toBe(500);
  });
  it('다음 문장의 첫 글자는 이전 문장과의 간격을 시간으로 세지 않는다', () => {
    const s = new Session({ lang: 'ko', sentences: ['가나', '다라'], now: 0 });
    s.input('가나', 1000);
    s.input('가나 ', 5000);
    s.input('다', 60000);
    s.input('다라', 60400);
    s.input('다라 ', 90000);
    expect(s.agg.activeMs).toBe(400);
  });
});

describe('받침이 빠진 글자', () => {
  it("'용언' 을 '요언' 으로 치면 '용' 만 틀리고 '언' 은 맞다", () => {
    const s = mk('용언');
    s.input('요', 1);
    expect(states(s)).toBe('용:part 언:pending');
    s.input('요언', 2);
    expect(states(s)).toBe('용:wrong 언:done');
    expect(s.view().chars[0].typedBad).toBe(true);
    expect(s.view().cur).toBe(2);
  });
  it('받침이 빠진 글자 뒤에 바로 이어 쳐도 뒤 글자는 맞다', () => {
    const s = mk('용언을');
    s.input('요언을', 1);
    expect(states(s)).toBe('용:wrong 언:done 을:done');
  });
});

describe('틀린 글자의 표시', () => {
  it('틀린 글자는 마지막 글자일 때도 이어 칠 때도 입력한 글자로 보인다', () => {
    const s = mk('성장한 것');
    for (const v of ['성', '성저', '성정']) s.input(v, 1);
    expect(s.view().chars[1]).toMatchObject({ state: 'wrong', typedBad: true });
    for (const v of ['성정ㅎ', '성정하', '성정한', '성정한 ']) {
      s.input(v, 2);
      expect(s.view().chars[1]).toMatchObject({ state: 'wrong', typedBad: true });
    }
  });
});
