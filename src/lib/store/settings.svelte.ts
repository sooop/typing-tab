// 화면 설정. 조작이 끝나는 순간 저장하고, 저장소를 쓸 수 없어도 메모리로 계속 동작한다.
export type Lang = 'ko' | 'en';
export type Theme = 'system' | 'light' | 'dark';
export type Device = 'air' | 'mini';

export interface Settings {
  lang: Lang;
  count: 5 | 10 | 20;
  theme: Theme;
  device: Device;
  /** 애니메이션 켜짐. <html data-anim="off"> 에 연결된다. */
  animations: boolean;
}

const KEY = 'tp.settings'; // 이전 단일 파일 앱과 같은 키(같은 출처에서 열면 설정이 이어진다)

function read(): Partial<Settings> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}; } catch { return {}; }
}

function load(): Settings {
  const o = read();
  const d: Settings = {
    lang: 'ko', count: 10, theme: 'system', animations: true,
    device: typeof window !== 'undefined' && window.innerWidth >= 1156 ? 'air' : 'mini',
  };
  if (o.lang === 'ko' || o.lang === 'en') d.lang = o.lang;
  if (o.count === 5 || o.count === 10 || o.count === 20) d.count = o.count;
  if (o.theme === 'system' || o.theme === 'light' || o.theme === 'dark') d.theme = o.theme;
  if (o.device === 'air' || o.device === 'mini') d.device = o.device;
  if (typeof o.animations === 'boolean') d.animations = o.animations;
  return d;
}

export const settings: Settings = $state(load());

function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ ...settings })); } catch { /* 저장소 불가: 메모리로만 동작 */ }
}

function apply() {
  const r = document.documentElement;
  if (settings.theme === 'light' || settings.theme === 'dark') r.setAttribute('data-theme', settings.theme);
  else r.removeAttribute('data-theme');
  if (settings.animations) r.removeAttribute('data-anim'); else r.setAttribute('data-anim', 'off');
}

/** 앱 시작 때 한 번 부른다. 값이 바뀔 때마다 저장하고 <html> 에 반영한다. */
export function initSettings(): void {
  $effect.root(() => {
    $effect(() => {
      void [settings.lang, settings.count, settings.theme, settings.device, settings.animations];
      save();
      apply();
    });
  });
}
