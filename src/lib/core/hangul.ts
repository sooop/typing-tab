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

// ---------- 화면용: 낱자모를 글자로 합치기 ----------
// 한글 조합이 끊기면(포커스를 잃거나 입력칸을 눌렀을 때) 입력칸에 'ㅎㅏ' 처럼 낱자모가 남는다. 판정은 이것을 같은 키 순서로 보지만,
// 화면에는 갈라져 보이고 글자 위치도 어긋나므로, 보여 줄 때만 이어진 낱자모를 글자로 합친다. 판정과 집계에는 쓰지 않는다.
const COMBO_V: Record<string, string> = { 'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ' };
const COMBO_F: Record<string, string> = { 'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ' };
const isCons = (c: string) => CHO.includes(c) || JONG.includes(c);
const isVow = (c: string) => JUNG.includes(c);
const isJamo = (c: string) => c >= 'ㄱ' && c <= 'ㅣ';
// 토큰(낱자모) 이 모음인지, 자음인지. 판정용 토큰은 겹모음·겹받침을 이미 나눈 낱자모다.
export const isVowelToken = (t: string | undefined): boolean => !!t && JUNG.includes(t);
export const isConsonantToken = (t: string | undefined): boolean => !!t && (CHO.includes(t) || JONG.includes(t));

export function composeJamo(str: string): string {
  const chars = Array.from(str);
  let out = '';
  let cho = '', jung = '', jong = '';
  const syl = (): string => {
    if (!cho) return jung + jong;
    if (!jung) return cho + jong;
    return String.fromCharCode(0xac00 + (CHO.indexOf(cho) * 21 + JUNG.indexOf(jung)) * 28 + JONG.indexOf(jong));
  };
  const flush = () => { out += syl(); cho = jung = jong = ''; };
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (!isJamo(c) || (!isCons(c) && !isVow(c))) { flush(); out += c; continue; }
    if (isVow(c)) {
      if (!cho) { flush(); jung = c; continue; }
      if (!jung) { jung = c; continue; }
      if (!jong) {
        const m = COMBO_V[jung + c];
        if (m) { jung = m; continue; }
        flush(); jung = c; continue;
      }
      // 받침이 있는데 모음이 오면 받침(겹받침이면 뒤쪽)이 다음 글자의 초성이 된다
      const compound = Object.entries(COMBO_F).find(([, v]) => v === jong);
      let carry = jong;
      if (compound) { jong = compound[0][0]; carry = compound[0][1]; } else jong = '';
      flush();
      cho = carry; jung = c;
      continue;
    }
    // 자음
    if (!cho && !jung) { if (CHO.includes(c)) cho = c; else { flush(); out += c; } continue; }
    if (cho && !jung) { flush(); if (CHO.includes(c)) cho = c; else out += c; continue; }
    if (!jong) {
      if (JONG.includes(c)) jong = c; else { flush(); cho = c; }
      continue;
    }
    const m = COMBO_F[jong + c];
    if (m) { jong = m; continue; }
    flush();
    if (CHO.includes(c)) cho = c; else out += c;
  }
  flush();
  return out;
}
