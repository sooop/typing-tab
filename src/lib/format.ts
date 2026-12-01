// 숫자·시각 서식과 키 이름. 원본(legacy/typings.html 3530~3540, 3741~3749행)에서 옮겼다.
import { keyLabel } from './core';
import type { Lang } from './core';

export const p2 = (n: number) => String(n).padStart(2, '0');
export function fmtDate(ts: number) {
  const d = new Date(ts), n = new Date(), hm = p2(d.getHours()) + ':' + p2(d.getMinutes());
  if (d.toDateString() === n.toDateString()) return '오늘 ' + hm;
  if (d.getFullYear() === n.getFullYear()) return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
  return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
}
export const fmtShort = (ts: number) => { const d = new Date(ts); return d.getMonth() + 1 + '/' + d.getDate(); };
export function fmtDur(ms: number) { const s = Math.round(ms / 1000); return s >= 60 ? Math.floor(s / 60) + '분 ' + (s % 60) + '초' : s + '초'; }
export const fmtPct = (v: number) => (Math.round(v * 10) / 10).toFixed(v >= 99.95 || v === 0 ? 0 : 1) + '%';
export const fmtSpeed = (v: number) => String(Math.round(v));

// ---------- 키 이름 ----------
export function lab(code: string, lang: Lang) {
  if (code === 'Space') return '스페이스';
  if (code === 'Comma') return ',';
  if (code === 'Period') return '.';
  const L = code.slice(3);
  return lang === 'ko' ? keyLabel(code, 'ko') + '(' + L + ')' : L;
}
export function shortLab(code: string, lang: Lang) { return code === 'Space' ? '스페이스' : keyLabel(code, lang) || code; }

/** 속도 단위: 한글은 분당 타수, 영어는 WPM */
export const speedUnit = (lang: Lang) => (lang === 'ko' ? '분당 타수' : 'WPM');
