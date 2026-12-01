import type { Classified, DeviceId, KeyInfo, Lang } from './types';

// ---------- 키 배치 ----------
export const ROWS: string[][] = [
  ['KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP'],
  ['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL'],
  ['KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM','Comma','Period'],
];
// 스크린샷에서 잰 줄별 들여쓰기(키 한 칸 = 1)
export const DEVICES: Record<DeviceId, { name: string; offs: number[] }> = {
  air: { name: 'iPad Air', offs: [0, 0.30, 0.75] },
  mini: { name: 'iPad mini', offs: [0, 0.40, 1.0] },
};
export const SPACE = { x0: 2.5, x1: 7.5, y: 3 };

export function keyPos(code: string, device: DeviceId): { x: number; y: number } | null {
  const d = DEVICES[device] || DEVICES.air;
  for (let r = 0; r < ROWS.length; r++) {
    const c = ROWS[r].indexOf(code);
    if (c >= 0) return { x: d.offs[r] + c, y: r };
  }
  return null;
}

const KO_BASE: Record<string, string> = {
  'ㅂ': 'KeyQ', 'ㅈ': 'KeyW', 'ㄷ': 'KeyE', 'ㄱ': 'KeyR', 'ㅅ': 'KeyT', 'ㅛ': 'KeyY', 'ㅕ': 'KeyU', 'ㅑ': 'KeyI', 'ㅐ': 'KeyO', 'ㅔ': 'KeyP',
  'ㅁ': 'KeyA', 'ㄴ': 'KeyS', 'ㅇ': 'KeyD', 'ㄹ': 'KeyF', 'ㅎ': 'KeyG', 'ㅗ': 'KeyH', 'ㅓ': 'KeyJ', 'ㅏ': 'KeyK', 'ㅣ': 'KeyL',
  'ㅋ': 'KeyZ', 'ㅌ': 'KeyX', 'ㅊ': 'KeyC', 'ㅍ': 'KeyV', 'ㅠ': 'KeyB', 'ㅜ': 'KeyN', 'ㅡ': 'KeyM',
};
const KO_SHIFT: Record<string, string> = { 'ㅃ': 'KeyQ', 'ㅉ': 'KeyW', 'ㄸ': 'KeyE', 'ㄲ': 'KeyR', 'ㅆ': 'KeyT', 'ㅒ': 'KeyO', 'ㅖ': 'KeyP' };
const KO_LABEL: Record<string, string> = {};
for (const j in KO_BASE) KO_LABEL[KO_BASE[j]] = j;

// 토큰 하나가 어느 키를 어떻게 눌러야 나오는지
export function keyOf(tok: string): KeyInfo | null {
  if (typeof tok !== 'string' || !tok) return null;
  if (/^[a-z]$/i.test(tok)) return { code: 'Key' + tok.toUpperCase(), shift: tok !== tok.toLowerCase(), script: 'en' };
  if (tok === ' ') return { code: 'Space', shift: false, script: 'sym' };
  if (tok === ',') return { code: 'Comma', shift: false, script: 'sym' };
  if (tok === '.') return { code: 'Period', shift: false, script: 'sym' };
  if (tok === '!') return { code: 'Comma', shift: true, script: 'sym' };
  if (tok === '?') return { code: 'Period', shift: true, script: 'sym' };
  if (/^[0-9'"\-:;$%@_()\/&+=#*]$/.test(tok)) return { code: 'Sym:' + tok, shift: false, script: 'sym' };   // 숫자·기호 층의 키. 배치 좌표는 아직 없다.
  if (KO_BASE[tok]) return { code: KO_BASE[tok], shift: false, script: 'ko' };
  if (KO_SHIFT[tok]) return { code: KO_SHIFT[tok], shift: true, script: 'ko' };
  return null;
}
export function keyLabel(code: string, lang: Lang): string {
  if (code === 'Space') return '';
  if (code === 'Comma') return ',';
  if (code === 'Period') return '.';
  if (code.slice(0, 4) === 'Sym:') return code.slice(4);
  if (lang === 'ko') return KO_LABEL[code] || '';
  return code.slice(3);
}

// 두 키가 맞닿아 있으면 b가 a에서 어느 쪽에 있는지(dx, dy: 오른쪽·아래가 양수)를 돌려준다.
export function neighborInfo(a: string, b: string, device: DeviceId): { dx: number; dy: number } | null {
  if (a === b) return null;
  let pa = keyPos(a, device), pb = keyPos(b, device);
  if (a === 'Space' && pb) pa = { x: Math.min(Math.max(pb.x, SPACE.x0), SPACE.x1), y: SPACE.y };
  else if (b === 'Space' && pa) pb = { x: Math.min(Math.max(pa.x, SPACE.x0), SPACE.x1), y: SPACE.y };
  if (!pa || !pb) return null;
  const dx = pb.x - pa.x, dy = pb.y - pa.y;
  if (Math.abs(dy) > 1.01) return null;
  if (dy === 0 ? Math.abs(dx) <= 1.05 : Math.abs(dx) <= 0.95) return { dx, dy };
  return null;
}

// 기대한 토큰과 실제 친 토큰을 비교해 오류 유형을 나눈다.
export function classify(exp: string, typ: string, device: DeviceId): Classified {
  const ke = keyOf(exp), kt = keyOf(typ);
  if (!ke || !kt) return { type: 'other', ke, kt };
  if (ke.script !== kt.script && ke.script !== 'sym' && kt.script !== 'sym') return { type: 'lang', ke, kt };
  if (ke.code === kt.code) {
    if (ke.shift && !kt.shift) return { type: 'shiftMissed', ke, kt };
    if (!ke.shift && kt.shift) return { type: 'shiftWrong', ke, kt };
  }
  const nb = neighborInfo(ke.code, kt.code, device);
  if (nb) return { type: 'neighbor', ke, kt, dx: nb.dx, dy: nb.dy };
  return { type: 'other', ke, kt };
}
