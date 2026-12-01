// 분석 화면 문구와, 문구에 들어가는 수치 상수. 로직과 문구가 같은 값을 쓴다.
import type { DeviceId, Lang } from '$lib/core';
import { DEVICES } from '$lib/core';

/** 키별 오타율을 보이는 최소 시도 횟수. 이보다 적으면 점선·"기록 부족"으로 다룬다. */
export const MIN_SAMPLE = 5;
/** 추이 차트에 그리는 최근 판 수 */
export const TREND_N = 20;
/** 추이 선이 그려지는 최소 판 수 */
export const TREND_MIN = 2;
/** 순위 표의 최대 행 수 */
export const WORST_LIMIT = 8;
export const CONF_LIMIT = 8;

export type DeviceFilterValue = 'all' | DeviceId;
export const DEVICE_OPTIONS: { value: DeviceFilterValue; label: string }[] = [
  { value: 'all', label: '모든 기기' },
  { value: 'air', label: DEVICES.air.name },
  { value: 'mini', label: DEVICES.mini.name },
];
const deviceName = (d: DeviceFilterValue) => DEVICE_OPTIONS.find((o) => o.value === d)!.label;
const langName = (l: Lang) => (l === 'ko' ? '한글' : '영어');
const other = (l: Lang): Lang => (l === 'ko' ? 'en' : 'ko');

export const A = {
  filterLabel: '기기',
  loading: '기록을 불러오는 중입니다…',
  /** 저장소를 읽지 못함. 빈 목록으로 오인하지 않게 따로 안내한다(저장된 기록은 지워지지 않는다). */
  loadFailed: { text: '저장된 기록을 불러오지 못했습니다. 저장된 기록은 지워지지 않았습니다. 다시 불러와 주세요.', action: '다시 불러오기' },

  /** 기록이 하나도 없음 / 조건 때문에 비어 있음 */
  emptyAll: { text: '아직 기록이 없습니다. 연습을 한 판 마치면 분석이 표시됩니다.', action: '연습하기' },
  emptyLang: (lang: Lang) => ({
    text: `${langName(lang)} 연습 기록이 없습니다. ${langName(other(lang))} 기록만 있습니다. ${langName(lang)}로 연습을 한 판 마치면 분석이 표시됩니다.`,
    action: '연습하기',
  }),
  emptyDevice: (dev: DeviceFilterValue, lang: Lang) => ({
    text: `${deviceName(dev)}에서 연습한 ${langName(lang)} 기록이 없습니다. 다른 기기를 고르거나 모든 기기로 바꿔 보세요.`,
    action: '모든 기기 보기',
  }),

  cards: { count: '연습 횟수', countUnit: '판', speed: '평균 타속', accuracy: '평균 정확도', keys: '입력한 키', keysUnit: '회' },

  heat: {
    title: '키별 오타율',
    group: '키보드 배치별 오타율',
    hint: '키를 누르면 시도 횟수와 오타율을 볼 수 있습니다.',
    legendLow: '0%',
    legendNote: `시도 ${MIN_SAMPLE}회 미만인 키는 점선`,
    spaceLabel: '스페이스',
    noRecord: (name: string) => `${name} · 입력 기록이 없습니다.`,
    few: (name: string, n: number) => `${name} · 시도 ${n}회 (${MIN_SAMPLE}회 미만이라 오타율은 표시하지 않습니다)`,
    full: (name: string, n: number, miss: number, pct: string, dir: string) =>
      `${name} · 시도 ${n}회 · 틀림 ${miss}회 (${pct})` + (dir ? ` · ${dir} 키로 치우침` : ''),
  },

  worst: {
    title: '자주 틀리는 키',
    cols: { key: '키', miss: '틀림', rate: '오타율', bias: '치우침' },
    biasNone: '–',
    /** 시도 MIN_SAMPLE 회 이상인 키가 하나도 없음 */
    noEnough: `아직 시도 ${MIN_SAMPLE}회 이상인 키가 없습니다. 연습을 더 하면 자주 틀리는 키가 표시됩니다.`,
    /** 시도 MIN_SAMPLE 회 이상인 키는 있으나 틀린 키가 없음 */
    noMiss: `시도 ${MIN_SAMPLE}회 이상인 키 중 틀린 키가 없습니다.`,
    caption: '시도 횟수 대비 틀린 횟수가 많은 키 순서',
  },
  conf: {
    title: '자주 헷갈리는 키',
    cols: { pair: '쳐야 할 키 → 실제로 친 키', count: '횟수' },
    near: '이웃 키',
    none: '헷갈린 키가 아직 없습니다.',
    caption: '쳐야 할 키 대신 다른 키를 친 횟수가 많은 순서',
    arrow: '→',
    arrowSr: '대신',
  },

  shift: {
    title: '쉬프트',
    missed: (n: number, need: number, pct: string) => `쉬프트를 눌러야 하는데 놓친 경우: ${n}회 (눌러야 한 ${need}회 중 ${pct})`,
    wrong: (n: number, plain: number, pct: string) => `쉬프트를 누르면 안 되는데 누른 경우: ${n}회 (${plain}회 중 ${pct})`,
  },

  trend: {
    title: (n: number) => `연습별 추이 (최근 ${n}판)`,
    speed: (unit: string) => `타속 (${unit})`,
    accuracy: '정확도 (%)',
    chartSuffix: '추이',
    /** 판 수가 TREND_MIN 미만 */
    few: `${TREND_MIN}판 이상 연습하면 추이 선이 그려집니다.`,
    summaryOne: (n: number, v: string) => `최근 ${n}판: ${v}`,
    summary: (n: number, a: string, b: string) => `최근 ${n}판: ${a} → ${b}`,
  },
} as const;
