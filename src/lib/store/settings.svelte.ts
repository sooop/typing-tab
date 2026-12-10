// 화면 설정. 조작이 끝나는 순간 저장하고, 저장소를 쓸 수 없어도 메모리로 계속 동작한다.
export type Lang = 'ko' | 'en';
export type Theme = 'system' | 'light' | 'dark';
export type Device = 'air' | 'mini';
/** 한 판의 문장 수 선택지 */
export const COUNTS = [5, 10, 20, 50, 100] as const;
export type Count = (typeof COUNTS)[number];

export interface Settings {
  lang: Lang;
  count: Count;
  theme: Theme;
  device: Device;
  /** 애니메이션 켜짐. <html data-anim="off"> 에 연결된다. */
  animations: boolean;
  /** 아래쪽 입력 줄(친 글자) 표시 */
  showTyped: boolean;
  /** 예문에서 조합 중인 글자를 친 모양으로 보인다(입력 줄 표시와 무관) */
  showComposing: boolean;
  /** 연속으로 친 스페이스를 하나로 본다 */
  ignoreExtraSpaces: boolean;
  /** 끈 문장 카테고리 id. 목록에 없는 카테고리(새로 생긴 것 포함)는 켜진 것으로 본다. */
  offCats: string[];
}

const KEY = 'tp.settings'; // 이전 단일 파일 앱과 같은 키(같은 출처에서 열면 설정이 이어진다)

function read(): Partial<Settings> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}; } catch { return {}; }
}

function load(): Settings {
  const o = read();
  const d: Settings = {
    lang: 'ko', count: 10, theme: 'system', animations: true, showTyped: true, showComposing: true, ignoreExtraSpaces: true, offCats: [],
    device: typeof window !== 'undefined' && window.innerWidth >= 1156 ? 'air' : 'mini',
  };
  if (o.lang === 'ko' || o.lang === 'en') d.lang = o.lang;
  if (COUNTS.includes(o.count as Count)) d.count = o.count as Count;
  if (o.theme === 'system' || o.theme === 'light' || o.theme === 'dark') d.theme = o.theme;
  if (o.device === 'air' || o.device === 'mini') d.device = o.device;
  if (typeof o.animations === 'boolean') d.animations = o.animations;
  if (typeof o.showTyped === 'boolean') d.showTyped = o.showTyped;
  if (typeof o.ignoreExtraSpaces === 'boolean') d.ignoreExtraSpaces = o.ignoreExtraSpaces;
  if (typeof o.showComposing === 'boolean') d.showComposing = o.showComposing;
  if (Array.isArray(o.offCats)) d.offCats = o.offCats.filter((x): x is string => typeof x === "string");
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
      void [settings.lang, settings.count, settings.theme, settings.device, settings.animations, settings.showTyped, settings.showComposing, settings.ignoreExtraSpaces, settings.offCats.join()];
      save();
      apply();
    });
  });
}
