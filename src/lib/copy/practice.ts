// 앱 껍데기·연습·결과 화면의 문구. 코드 곳곳에 흩어 쓰지 않고 여기서만 고친다(수치는 상수에서 가져온다).
import type { Lang } from '$lib/core';

/** 입력이 비어 있어도 이 시간(ms)을 넘기기 전에는 '불러오는 중' 을 보이지 않는다 */
export const LOADING_DELAY_MS = 150;

export const APP_NAME = '타자 연습';

export const PRACTICE_COPY = {
  // ---- 상단 바 ----
  nav: {
    screens: '화면',
    practice: '연습',
    analysis: '분석',
    lang: '언어',
    ko: '한글',
    en: 'English',
    menu: '기록과 설정',
    /** 기록이 1건 이상일 때 단추 뒤에 붙는 설명(스크린 리더용) */
    menuCount: (n: number) => `기록 ${n.toLocaleString('ko-KR')}건`,
  },
  // ---- 상태 칩 ----
  update: {
    chip: '새 버전이 있습니다',
    apply: '새로 고침',
    blocked: '연습을 마치면 새로 고칠 수 있습니다',
  },
  offlineReady: '오프라인에서도 쓸 수 있습니다.',
  saveFail: {
    /** 칩을 누르면 열리는 안내의 이름(스크린 리더용) */
    popoverLabel: '기록 저장 안내',
    retrying: '저장하는 중…',
  },
  // ---- 연습 ----
  stats: {
    accuracy: '정확도',
    sentence: '문장',
    /** 단추 라벨: 완료한 문장이 있으면 결과로 가고, 없으면 새 문장으로 다시 시작한다 */
    endWithResult: '그만하고 결과 보기',
    endRestart: '새 문장으로 다시 시작',
  },
  inputLabel: '입력',
  inputAria: '연습 입력',
  idle: '화면을 눌러 입력하기',
  loading: '문장을 불러오는 중…',
  loadFail: '문장을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.',
  langMismatch: {
    ko: '한글 문장인데 영어로 입력되고 있습니다. 키보드를 한글로 바꿔 주세요.',
    en: '영어 문장인데 한글로 입력되고 있습니다. 키보드를 영어로 바꿔 주세요.',
  } satisfies Record<Lang, string>,
  over: '입력이 문장보다 깁니다. 지워서 맞춰 주세요.',
  auto: '자동 수정이나 예측 입력이 적용됐습니다. 한 낱말 안의 변경만 집계합니다.',
  /** 자동 수정 안내 뒤에 붙는 직전·현재 글자 */
  autoDetail: (before: string, now: string) => ` (‘${before}’ → ‘${now}’)`,
  // ---- 결과 ----
  result: {
    title: '연습 결과',
    speed: '타속',
    accuracy: '정확도',
    time: '걸린 시간',
    wrong: '틀린 키',
    wrongOf: (n: number) => `/ ${n.toLocaleString('ko-KR')}회`,
    worstKeys: '자주 틀린 키',
    worstKeyCount: (miss: number, n: number) => `${miss}/${n}회`,
    shiftMissed: (n: number) => `쉬프트 누락 ${n}회`,
    shiftWrong: (n: number) => `쉬프트 오작동 ${n}회`,
    langSlips: (n: number) => `입력 언어가 달라 집계하지 않은 입력 ${n}회`,
    autoFixes: (n: number) => `자동 수정이나 예측 입력이 ${n}건 있었습니다. 한 낱말 안의 변경만 집계했습니다.`,
    again: '다시 시작',
    toAnalysis: '분석 보기',
  },
} as const;
