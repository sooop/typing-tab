import { describe, it, expect } from 'vitest';
import { composeJamo } from '../src/lib/core';

describe('composeJamo (화면용 낱자모 합치기)', () => {
  it.each([
    ['ㅎㅏ', '하'],
    ['ㅎㅏ늘ㅎ', '하늘ㅎ'],
    ['ㅎㅏㄴ', '한'],
    ['ㅎㅏㄴㄱㅡㄹ', '한글'],
    ['ㅇㅗㅏㄴ', '완'],
    ['ㅇㅏㄹㄱ', '앍'],
    ['ㄱㅏㅂㅅㅇㅓ', '값어'],
    ['하늘', '하늘'],
    ['ㅋㅋ', 'ㅋㅋ'],
    ['ㅎ', 'ㅎ'],
    ['abc ㅎㅏ', 'abc 하'],
    ['', ''],
  ])('%s → %s', (a, b) => expect(composeJamo(a)).toBe(b));
});
