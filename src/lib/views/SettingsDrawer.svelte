<script lang="ts">
  // 설정·기록·백업 서랍. 메뉴 단추가 있는 왼쪽에서 밀려 나오는 모달 서랍이다.
  // 네이티브 <dialog> 대신 직접 구현한 이유: showModal() 은 top layer 로 올라가 App 의 토스트(되돌리기 단추가 있는 토스트)를 서랍 뒤로 보내고
  // 밖의 요소를 전부 inert 로 만들어 토스트를 누를 수 없게 한다. 서랍 위에 겹친 토스트는 막지 않는 것이 요구라 배경 막기(inert)를 직접 한다.
  import { tick, untrack } from 'svelte';
  import IconButton from '$lib/components/IconButton.svelte';
  import Button from '$lib/components/Button.svelte';
  import { panelFx, backdropFx, slideFx } from '$lib/motion/motion.svelte';
  import { DRAWER } from '$lib/copy/drawer';
  import { C } from '$lib/copy/common';
  import NavSection from './drawer/NavSection.svelte';
  import SettingsSection from './drawer/SettingsSection.svelte';
  import HistoryList from './drawer/HistoryList.svelte';
  import BackupSection from './drawer/BackupSection.svelte';
  import ClearAll from './drawer/ClearAll.svelte';
  import StatusArea from './drawer/StatusArea.svelte';
  import type { DrawerStatus } from './drawer/status';
  import { FOCUSABLE, createBackdropGuard, inertOutside, isComposingKey, shouldRestoreFocus, trapTarget } from './drawer/logic';

  let { open, onclose }: { open: boolean; onclose: () => void } = $props();

  /** 막지 않는 것: 서랍 위에 겹치는 토스트·툴팁 */
  const SAFE = '.toasts, .tip, [data-modal-safe]';

  let panelEl = $state<HTMLElement>();
  let scrimEl = $state<HTMLElement>();
  let backup = $state<ReturnType<typeof BackupSection>>();
  let clear = $state<ReturnType<typeof ClearAll>>();
  let keepBtn = $state<HTMLElement>();
  let draft = $state('');
  let askDiscard = $state(false);
  let status = $state<DrawerStatus | null>(null);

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
  $effect(() => () => release?.()); // 열린 채 사라져도 막은 것을 푼다

  function onOpened() {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    askDiscard = false;
    status = null;
    if (panelEl && scrimEl) {
      closedPanel = panelEl;
      release?.();
      release = inertOutside([panelEl, scrimEl], SAFE);
      // 처음 포커스: 첫 상호작용 요소(X 단추 제외)
      const first = panelEl.querySelector<HTMLElement>('.body')?.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? panelEl).focus({ preventScroll: true });
    }
  }

  function onClosed() {
    release?.();
    release = null;
    const active = document.activeElement;
    // 열었던 요소가 사라졌거나, 그사이 사용자가 다른 곳을 눌러 포커스가 옮겨 갔으면 건드리지 않는다
    if (opener && shouldRestoreFocus({
      openerAlive: opener.isConnected,
      focusNowhere: !active || active === document.body,
      focusInsideClosed: !!closedPanel && !!active && closedPanel.contains(active),
    })) opener.focus({ preventScroll: true });
    opener = null;
  }

  // ---- 닫는 길: X, Esc, 바깥 클릭이 모두 requestClose 를 거친다 ----
  function requestClose() {
    if (askDiscard) return;
    if (draft.trim()) {
      askDiscard = true;
      void tick().then(() => keepBtn?.querySelector('button')?.focus({ preventScroll: true }));
      return;
    }
    finishClose();
  }
  function finishClose() {
    draft = '';
    askDiscard = false;
    onclose();
  }
  /** 메뉴 안의 화면 이동·언어 전환: 서랍을 닫은 뒤 실행한다. 붙여넣던 내용이 있으면 먼저 버릴지 묻고, 이동은 하지 않는다. */
  function go(fn: () => void) {
    if (draft.trim()) { requestClose(); return; }
    finishClose();
    void tick().then(fn);
  }
  async function keepEditing() {
    askDiscard = false;
    await tick();
    backup?.focusPaste();
  }

  // 바깥 클릭: 누른 지점과 뗀 지점이 둘 다 배경일 때만
  const guard = createBackdropGuard();

  // 서랍이 가장 위의 창이므로 Esc·Tab 은 여기서만 받는다
  function onkeydown(e: KeyboardEvent) {
    if (!open || isComposingKey(e)) return;
    if (e.key === 'Escape') {
      if (e.defaultPrevented) return;
      e.preventDefault();
      // Esc 는 가장 안쪽 것부터 한 단계씩: 버릴지 묻는 상자 → 전체 삭제 확인 → 서랍
      if (askDiscard) void keepEditing();
      else if (!clear?.dismiss()) requestClose();
    } else if (e.key === 'Tab' && panelEl) {
      const list = Array.from(panelEl.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[inert]') && el.getClientRects().length > 0);
      const at = trapTarget(list.length, list.indexOf(document.activeElement as HTMLElement), e.shiftKey);
      if (at === null) return;
      e.preventDefault();
      (at < 0 ? panelEl : list[at]).focus({ preventScroll: true });
    }
  }

  // 파일을 영역 밖에 놓았을 때 브라우저가 그 파일로 이동하지 않게 한다(앱이 사라지는 것을 막는다). 영역 안은 BackupSection 이 먼저 받는다.
  const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  function stray(e: DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (e.type === 'dragover') e.dataTransfer!.dropEffect = 'none';
  }

  const titleId = 'drawer-title';
</script>

<svelte:window {onkeydown} ondragover={stray} ondrop={stray} onpointerdown={(e) => guard.down(open && e.target === scrimEl)} onblur={() => guard.cancel()} />

{#if open}
  <div
    class="scrim" bind:this={scrimEl} aria-hidden="true" transition:backdropFx
    onpointerup={(e) => { if (guard.up(e.target === scrimEl)) requestClose(); }}
  ></div>
  <div
    id="panel" class="panel" role="dialog" aria-modal="true" aria-labelledby={titleId} tabindex="-1"
    bind:this={panelEl} transition:panelFx={{ side: 'left' }}
    onoutrostart={(e) => { (e.currentTarget as HTMLElement).inert = true; }}
  >
    <header>
      <h2 id={titleId}>{DRAWER.title}</h2>
      <IconButton icon="close" label={C.close} shortcut="Esc" onclick={requestClose} />
    </header>
    <div class="body">
      <SettingsSection {go} />
      <NavSection {go} />
      <HistoryList />
      <BackupSection bind:this={backup} bind:draft onstatus={(s) => (status = s)} />
      <ClearAll bind:this={clear} ondone={async () => { await tick(); panelEl?.querySelector<HTMLElement>('[data-empty]')?.focus({ preventScroll: true }); }} />
    </div>
    <footer>
      <StatusArea {status} onstatus={(s) => (status = s)} />
      {#if askDiscard}
        <div class="discard" role="group" aria-label={DRAWER.discard.text} transition:slideFx>
          <p>{DRAWER.discard.text}</p>
          <div class="row">
            <span class="keep" bind:this={keepBtn}><Button onclick={keepEditing}>{DRAWER.discard.keep}</Button></span>
            <Button variant="danger" onclick={finishClose}>{DRAWER.discard.ok}</Button>
          </div>
        </div>
      {/if}
    </footer>
  </div>
{/if}

<style>
  .scrim { position: fixed; inset: 0; z-index: var(--z-scrim); background: var(--scrim); }
  .panel {
    position: fixed; top: 0; left: 0; bottom: 0; z-index: var(--z-panel); width: min(440px, calc(100vw - 32px));
    display: flex; flex-direction: column; background: var(--bg); color: var(--ink); border-right: 1px solid var(--line); box-shadow: var(--shadow);
    padding-left: env(safe-area-inset-left);
  }
  header {
    display: flex; align-items: center; gap: 8px; min-height: 52px; padding: calc(6px + env(safe-area-inset-top)) 8px 6px 16px;
    border-bottom: 1px solid var(--line);
  }
  h2 { flex: 1; min-width: 0; margin: 0; font-size: 16px; }
  /* 긴 목록은 서랍 본문만 스크롤한다 */
  .body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding: 8px 16px 24px; }
  .body > :global(section:last-child) { border-bottom: 0; }
  footer { flex: none; background: var(--bg-2); }
  .discard { padding: 10px 16px; border-top: 1px solid var(--line); }
  .discard p { margin: 0 0 10px; font-size: 14px; overflow-wrap: anywhere; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  .keep { display: contents; }
  /* 아래 가장자리(홈 막대) 여백은 맨 아래 요소가 아니라 서랍 바닥에 한 번만 더한다 */
  footer::after { content: ''; display: block; height: env(safe-area-inset-bottom); }
</style>
