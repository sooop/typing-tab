// 저장·정리 관련 문구. 상단 바의 저장 실패 표시(연습 화면 담당)와 서랍(가져오기·삭제)이 함께 쓴다.
import { MAX_SESSIONS } from '$lib/store/sessions.svelte';
import type { SaveFailKind } from '$lib/store/sessions.svelte';

export const STORAGE_COPY = {
  /** 상단 바 칩의 짧은 글자 */
  failChip: '기록이 저장되지 않았습니다',
  /** 원인별 안내: 결과 + 원인 + 할 일. 앱을 닫으면 메모리에만 있는 기록이 사라진다. */
  fail: {
    quota: '저장 공간이 가득 차서 저장하지 못했습니다. 불필요한 기록을 삭제하거나 JSON으로 내보내 보관해 주세요. 앱을 닫으면 저장되지 않은 기록은 사라집니다.',
    unavailable: '이 브라우저에서는 기록을 저장할 수 없습니다. 앱을 닫으면 방금 기록은 사라지니 JSON으로 내보내 보관해 주세요.',
    other: '기록을 저장하지 못했습니다. 다시 저장하거나 JSON으로 내보내 보관해 주세요. 앱을 닫으면 저장되지 않은 기록은 사라집니다.',
  } satisfies Record<SaveFailKind, string>,
  retry: '다시 저장',
  retryFailed: '아직 저장하지 못했습니다. 저장 공간을 확인한 뒤 다시 시도해 주세요.',
  retryOk: '기록을 저장했습니다.',
  openBackup: '내보내기',
  /** 기록이 상한을 넘어 오래된 것을 정리했을 때 */
  dropped: (n: number) => `기록이 ${MAX_SESSIONS.toLocaleString('ko-KR')}건을 넘어 오래된 ${n.toLocaleString('ko-KR')}건을 정리했습니다.`,
} as const;
