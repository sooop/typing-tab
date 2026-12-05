// 화면 이동 상태: 설정 서랍과 분석 창. 연습 화면이냐 결과 화면이냐는 practice.svelte.ts 가 갖는다.
// 분석은 화면 전환이 아니라 연습 위에 겹쳐 뜨는 창(넓은 화면은 대형 모달, 좁은 화면은 바텀시트)이다.
import { blurInput, resumePractice } from './practice.svelte';

export const nav = $state<{ analysis: boolean; drawer: boolean }>({ analysis: false, drawer: false });

export function openDrawer(): void { nav.drawer = true; }
export function closeDrawer(): void { nav.drawer = false; }

/** 분석 창을 연다: 입력칸을 풀어 글자가 새로 들어가지 않게 한다. */
export function openAnalysis(): void {
  if (nav.analysis) return;
  nav.analysis = true;
  blurInput();
}
/** 분석 창을 닫는다: 연습 화면이면 입력칸에 포커스를 주고, 그사이 언어가 바뀌었으면 새 판을 시작한다. */
export function closeAnalysis(): void {
  if (!nav.analysis) return;
  nav.analysis = false;
  void resumePractice();
}
