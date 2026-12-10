// 설정·기록·백업 서랍의 화면 문구. 코드 곳곳에 흩어 쓰지 않고 여기서만 가져온다. 수치는 상수에서 넣는다.
import { MAX_SESSIONS } from '$lib/store/sessions.svelte';
import { MAX_IMPORT_BYTES } from '$lib/workers/data-ops';

const n = (v: number) => v.toLocaleString('ko-KR');
/** 가져오기 파일 한 개의 상한(MB) */
const MAX_MB = Math.round(MAX_IMPORT_BYTES / (1024 * 1024));

/** 가져오기 결과 중 문구에 쓰는 값(ImportReport 의 부분) */
export interface ImportCounts { add: number; dup: number; bad: number; failed: number; notFound?: boolean }

const formatHint = `이전 앱이나 이 앱에서 내보낸 JSON 파일(${MAX_MB}MB 이하)인지 확인해 주세요.`;

export const DRAWER = {
  title: '기록과 설정',
  nav: { toAnalysis: '분석 보기' },
  settings: {
    heading: '설정',
    theme: { label: '화면 색', system: '시스템', light: '밝게', dark: '어둡게' },
    count: { label: '한 판의 문장 수' },
    composing: { label: '입력문 표시', orig: '원문', typed: '입력문' },
    showTyped: { label: '입력 줄 표시' },
    ignoreExtraSpaces: { label: '연속 공백 무시' },
    reduceMotion: { label: '동작 줄이기' },
    categories: { heading: '문장 카테고리', hint: '켜 둔 카테고리의 문장만 나옵니다. 하나는 켜 두어야 합니다.' },
  },
  history: {
    heading: '내역',
    count: (total: number) => (total >= MAX_SESSIONS ? `${n(total)}건 (상한)` : `${n(total)}건`),
    loading: '기록을 불러오는 중…',
    empty: '저장된 기록이 없습니다. 연습을 마치면 여기에 쌓입니다.',
    more: (rest: number) => `더 보기 (남은 ${n(rest)}건)`,
    deleteLabel: (date: string) => `${date} 기록 삭제`,
    deleted: '기록을 삭제했습니다.',
    lang: { ko: '한글', en: '영어' },
    sentences: (k: number) => `${k}문장`,
  },
  backup: {
    heading: '백업',
    export: '파일로 내보내기',
    copy: 'JSON 복사',
    pick: '파일 선택…',
    paste: 'JSON 붙여넣기',
    dropOver: `여기에 놓아 가져오기 · JSON 파일(${MAX_MB}MB 이하)`,
    emptyHint: '기록이 없어 내보낼 수 없습니다. 이전 앱에서 내보낸 JSON 파일을 가져올 수 있습니다.',
    exported: '내보냈습니다.',
    copied: 'JSON을 복사했습니다.',
    exportEmpty: '내보낼 기록이 없습니다.',
    copyEmpty: '복사할 기록이 없습니다.',
    exportFail: '파일로 저장하지 못했습니다. JSON 복사를 사용해 주세요.',
    copyFail: '복사하지 못했습니다. 파일로 내보내기를 사용해 주세요.',
    importing: '가져오는 중…',
    /** 붙여넣은 내용이 기록 형식이 아닐 때 */
    pasteNotFound: `붙여넣은 내용에서 연습 기록을 찾지 못했습니다. ${formatHint}`,
    allFailed: `가져오지 못했습니다. ${formatHint}`,
    /** 결과 한 줄: 추가·중복·제외(제외 = 형식이 맞지 않는 기록 + 읽지 못한 파일) */
    summary: (r: ImportCounts) => `추가 ${r.add}, 중복 ${r.dup}, 제외 ${r.bad + r.failed}`,
  },
  clear: {
    start: '기록 전체 삭제…',
    confirm: (total: number) => `기록 ${n(total)}건이 모두 삭제되며 되돌릴 수 없습니다.`,
    ok: '모두 삭제',
    done: '기록을 모두 삭제했습니다.',
  },
  discard: {
    text: '붙여넣기 칸에 입력한 내용이 있습니다. 버리고 닫을까요?',
    keep: '계속 입력',
    ok: '버리고 닫기',
  },
} as const;

/** 가져오기 결과를 안내 문구로. 전부 읽지 못했으면(추가·중복 없이 읽지 못한 파일만 있음) 오류로 본다. */
export function importMessage(r: ImportCounts): { text: string; error: boolean } {
  if (r.notFound) return { text: DRAWER.backup.pasteNotFound, error: true };
  if (r.failed && !r.add && !r.dup) return { text: DRAWER.backup.allFailed, error: true };
  return { text: DRAWER.backup.summary(r), error: false };
}
