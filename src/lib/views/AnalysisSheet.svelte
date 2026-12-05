<script lang="ts">
  // 분석 창: 넓은 화면에서는 가운데의 대형 모달, 좁은 화면·세로 화면에서는 아래에서 올라오는 바텀시트.
  // 설정 서랍과 같은 방식(직접 구현한 모달)이라 위에 겹치는 토스트는 막지 않는다. 닫는 길은 X, Esc, 바깥 클릭이다.
  import { untrack } from 'svelte';
  import IconButton from '$lib/components/IconButton.svelte';
  import { backdropFx, modalFx, panelFx } from '$lib/motion/motion.svelte';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';
  import { C } from '$lib/copy/common';
  import Analysis from './Analysis.svelte';
  import { FOCUSABLE, createBackdropGuard, inertOutside, isComposingKey, shouldRestoreFocus, trapTarget } from './drawer/logic';

  let { open, onclose }: { open: boolean; onclose: () => void } = $props();

  /** 막지 않는 것: 창 위에 겹치는 토스트·툴팁 */
  const SAFE = '.toasts, .tip, [data-modal-safe]';
  /** 분석 내부의 2열 → 1열 전환과 같은 기준 */
  const NARROW = '(max-width: 860px), (orientation: portrait)';

  let narrow = $state(typeof matchMedia === 'function' && matchMedia(NARROW).matches);
  $effect(() => {
    const mq = matchMedia(NARROW);
    const on = () => { narrow = mq.matches; };
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });

  let panelEl = $state<HTMLElement>();
  let scrimEl = $state<HTMLElement>();
  let opener: HTMLElement | null = null;
  let closedPanel: HTMLElement | null = null;
  let release: (() => void) | null = null;
  let wasOpen = false;

  // 열림·닫힘의 부수 효과: 배경 막기, 처음 포커스, 닫히면 연 요소로 포커스 복귀
  $effect(() => {
    const o = open;
    untrack(() => {
      if (o && !wasOpen) onOpened();
      else if (!o && wasOpen) onClosed();
      wasOpen = o;
    });
  });
  $effect(() => () => release?.());

  function onOpened() {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (panelEl && scrimEl) {
      closedPanel = panelEl;
      release?.();
      release = inertOutside([panelEl, scrimEl], SAFE);
      // 처음 포커스: 본문의 첫 상호작용 요소(X 단추 제외), 없으면 창 자신
      const first = panelEl.querySelector<HTMLElement>('.body')?.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? panelEl).focus({ preventScroll: true });
    }
  }
  function onClosed() {
    release?.();
    release = null;
    const active = document.activeElement;
    if (opener && shouldRestoreFocus({
      openerAlive: opener.isConnected,
      focusNowhere: !active || active === document.body,
      focusInsideClosed: !!closedPanel && !!active && closedPanel.contains(active),
    })) opener.focus({ preventScroll: true });
    opener = null;
  }

  // 바깥 클릭: 누른 지점과 뗀 지점이 둘 다 배경일 때만
  const guard = createBackdropGuard();

  function onkeydown(e: KeyboardEvent) {
    if (!open || isComposingKey(e)) return;
    if (e.key === 'Escape') {
      if (e.defaultPrevented) return;
      e.preventDefault();
      onclose();
    } else if (e.key === 'Tab' && panelEl) {
      const list = Array.from(panelEl.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[inert]') && el.getClientRects().length > 0);
      const at = trapTarget(list.length, list.indexOf(document.activeElement as HTMLElement), e.shiftKey);
      if (at === null) return;
      e.preventDefault();
      (at < 0 ? panelEl : list[at]).focus({ preventScroll: true });
    }
  }

  // 넓은 화면은 모달, 좁은 화면은 아래에서 올라오는 시트
  const sheetFx = (n: Element, _: unknown, o: { direction: 'in' | 'out' | 'both' }) =>
    narrow ? panelFx(n, { side: 'bottom' }, o) : modalFx(n, _, o);

  const titleId = 'analysis-title';
</script>

<svelte:window {onkeydown} onpointerdown={(e) => guard.down(open && e.target === scrimEl)} onblur={() => guard.cancel()} />

{#if open}
  <div
    class="scrim" bind:this={scrimEl} aria-hidden="true" transition:backdropFx
    onpointerup={(e) => { if (guard.up(e.target === scrimEl)) onclose(); }}
  ></div>
  <div
    id="analysis-sheet" class="win" class:narrow role="dialog" aria-modal="true" aria-labelledby={titleId} tabindex="-1"
    bind:this={panelEl} transition:sheetFx
    onoutrostart={(e) => { (e.currentTarget as HTMLElement).inert = true; }}
  >
    <header>
      <h2 id={titleId}>{T.nav.analysis}</h2>
      <IconButton icon="close" label={C.close} shortcut="Esc" onclick={onclose} />
    </header>
    <div class="body"><Analysis onpractice={onclose} /></div>
  </div>
{/if}

<style>
  .scrim { position: fixed; inset: 0; z-index: var(--z-scrim); background: var(--scrim); }
  /* 가운데 대형 모달: 필터를 바꿔도 크기가 흔들리지 않게 높이를 고정한다 */
  .win {
    position: fixed; inset: 0; margin: auto; z-index: var(--z-panel);
    width: min(1100px, calc(100vw - 48px)); height: min(860px, calc(100vh - 48px)); height: min(860px, calc(100dvh - 48px));
    display: flex; flex-direction: column; overflow: hidden;
    background: var(--bg); color: var(--ink); border: 1px solid var(--line); border-radius: 16px; box-shadow: var(--shadow);
  }
  /* 바텀시트: 아래에 붙고 위쪽만 둥글다 */
  .win.narrow {
    inset: auto 0 0 0; margin: 0; width: auto; height: calc(100vh - 24px); height: calc(100dvh - 24px); max-height: 94dvh;
    border-width: 1px 0 0; border-radius: 16px 16px 0 0;
    padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right);
  }
  header { flex: none; display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 6px 8px 6px 16px; border-bottom: 1px solid var(--line); }
  h2 { flex: 1; min-width: 0; margin: 0; font-size: 16px; }
  /* 긴 분석 내용은 본문만 스크롤한다 */
  .body { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding: 16px 16px 0; }
  .win.narrow .body { padding-bottom: env(safe-area-inset-bottom); }
</style>
