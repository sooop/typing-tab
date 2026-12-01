// ---------- 한글 자모 분해 ----------
const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
const JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
// 겹모음과 겹받침은 실제로 누르는 두 키로 나눈다.
const SPLIT: Record<string, string[]> = {
  'ㅘ': ['ㅗ','ㅏ'], 'ㅙ': ['ㅗ','ㅐ'], 'ㅚ': ['ㅗ','ㅣ'], 'ㅝ': ['ㅜ','ㅓ'], 'ㅞ': ['ㅜ','ㅔ'], 'ㅟ': ['ㅜ','ㅣ'], 'ㅢ': ['ㅡ','ㅣ'],
  'ㄳ': ['ㄱ','ㅅ'], 'ㄵ': ['ㄴ','ㅈ'], 'ㄶ': ['ㄴ','ㅎ'], 'ㄺ': ['ㄹ','ㄱ'], 'ㄻ': ['ㄹ','ㅁ'], 'ㄼ': ['ㄹ','ㅂ'],
  'ㄽ': ['ㄹ','ㅅ'], 'ㄾ': ['ㄹ','ㅌ'], 'ㄿ': ['ㄹ','ㅍ'], 'ㅀ': ['ㄹ','ㅎ'], 'ㅄ': ['ㅂ','ㅅ'],
};

// 받침 ㄲ, ㅆ 은 Shift 로 한 번에 치든 같은 키를 두 번 치든 화면에서는 같으므로 두 번 누른 것으로 본다.
export const MAX_BURST = 3;
const FINAL_SPLIT: Record<string, string[]> = { 'ㄲ': ['ㄱ','ㄱ'], 'ㅆ': ['ㅅ','ㅅ'] };
function pushChar(c: string, out: string[]): void {
  const code = c.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const idx = code - 0xac00;
    out.push(CHO[(idx / 588) | 0]);
    const jung = JUNG[((idx % 588) / 28) | 0];
    if (SPLIT[jung]) out.push(...SPLIT[jung]); else out.push(jung);
    const jong = JONG[idx % 28];
    if (jong) { const f = FINAL_SPLIT[jong] || SPLIT[jong]; if (f) out.push(...f); else out.push(jong); }
  } else if (code >= 0x3131 && code <= 0x3163) {
    if (SPLIT[c]) out.push(...SPLIT[c]); else out.push(c);
  } else out.push(c);
}
// iOS 의 스마트 문장부호가 바꾼 따옴표와 줄표를 직선 부호로 되돌려 비교한다.
export function normalizeValue(v: unknown): string {
  return String(v).replace(/[\u2018\u2019\u02BC\u2032]/g, "'").replace(/[\u201C\u201D\u2033]/g, '"').replace(/[\u2010-\u2014\u2212]/g, '-');
}
export function tokenize(str: string): string[] {
  const out: string[] = [];
  for (const c of Array.from(str)) pushChar(c, out);
  return out;
}
// 글자마다 토큰 구간 [시작, 끝)을 함께 돌려준다.
export function tokenizeWithMap(str: string): { tokens: string[]; ranges: [number, number][] } {
  const tokens: string[] = [], ranges: [number, number][] = [];
  for (const c of Array.from(str)) {
    const s = tokens.length;
    pushChar(c, tokens);
    ranges.push([s, tokens.length]);
  }
  return { tokens, ranges };
}
