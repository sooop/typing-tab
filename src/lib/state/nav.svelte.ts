// 화면 이동 상태: 탭과 설정 서랍. 연습 화면이냐 결과 화면이냐는 practice.svelte.ts 가 갖는다.
import { blurInput, resumePractice } from './practice.svelte';

export type Tab = 'practice' | 'analysis';

export const nav = $state<{ tab: Tab; drawer: boolean }>({ tab: 'practice', drawer: false });

export function openDrawer(): void { nav.drawer = true; }
export function closeDrawer(): void { nav.drawer = false; }

/** 탭 전환: 분석으로 가면 입력칸을 풀고, 연습으로 돌아오면(연습 화면일 때) 입력칸에 포커스를 준다. */
export function setTab(tab: Tab): void {
  nav.tab = tab;
  if (tab === 'analysis') blurInput();
  else void resumePractice();
}
