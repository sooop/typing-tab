<script lang="ts">
  // 상단 바의 상태 표시: 저장 실패 칩(+조치 팝오버), 새 버전 칩. 해결될 때까지 사라지지 않는다.
  // 저장 실패는 색만으로 알리지 않는다(아이콘 + 글자). 팝오버는 비모달이다(바깥을 누르거나 Esc 로 닫는다).
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import Button from './Button.svelte';
  import { sessions, retrySave } from '$lib/store/sessions.svelte';
  import { pwa, applyUpdate } from '$lib/pwa.svelte';
  import { practice } from '$lib/state/practice.svelte';
  import { openDrawer } from '$lib/state/nav.svelte';
  import { MOTION, popFx, slideFx, flash } from '$lib/motion/motion.svelte';
  import { toast } from '$lib/ui/toast.svelte';
  import { STORAGE_COPY } from '$lib/copy/storage';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';

  let open = $state(false);
  let retrying = $state(false);
  let retryMsg = $state('');
  let chipEl = $state<HTMLButtonElement>();
  let popEl = $state<HTMLDivElement>();

  // 저장이 다시 성공하면 팝오버도 닫는다. 새로 실패했을 때만 칩을 한 번 비춘다(내용이 달라졌을 때만 주의를 끈다).
  let wasFailed = false;
  $effect(() => {
    const f = sessions.saveFailed;
    if (!f) { open = false; retryMsg = ''; }
    else if (!wasFailed) setTimeout(() => flash(chipEl, 'conflict'), MOTION.panel.ms);
    wasFailed = f;
  });

  async function toggle() {
    open = !open;
    if (open) { retryMsg = ''; await tick(); popEl?.querySelector('button')?.focus(); }
  }
  function close(refocus: boolean) {
    open = false;
    if (refocus) chipEl?.focus();
  }

  async function retry() {
    retrying = true; retryMsg = '';
    const ok = await retrySave();
    retrying = false;
    if (ok) {
      open = false;
      toast(STORAGE_COPY.retryOk); // 칩이 사라지므로 성공은 토스트로 확인한다
      document.getElementById('btn-menu')?.focus();
    } else retryMsg = STORAGE_COPY.retryFailed;
  }
  function backup() { open = false; openDrawer(); }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing || e.keyCode === 229) return;
    if (open && e.key === 'Escape') { e.preventDefault(); close(true); }
  }
  function onpointerdown(e: PointerEvent) {
    if (!open) return;
    const t = e.target as Node;
    if (popEl?.contains(t) || chipEl?.contains(t)) return;
    close(false);
  }
  function onfocusout(e: FocusEvent) {
    const to = e.relatedTarget as Node | null;
    if (to && !popEl?.contains(to) && to !== chipEl) open = false; // Tab 으로 벗어나면 닫는다
  }
</script>

<svelte:window {onkeydown} {onpointerdown} />

<div class="chips">
  {#if sessions.saveFailed}
    <button
      bind:this={chipEl} type="button" class="chip fail" transition:slideFx
      aria-haspopup="dialog" aria-expanded={open} aria-controls="save-pop" onclick={toggle}
    >
      <Icon name="alert" size={18} /><span>{STORAGE_COPY.failChip}</span>
    </button>
  {/if}
  {#if pwa.needRefresh}
    <div class="upd" transition:slideFx>
      <div class="chip note">
        <Icon name="refresh" size={18} /><span>{T.update.chip}</span>
        <button
          type="button" class="act" disabled={practice.dirty} onclick={applyUpdate}
          aria-describedby={practice.dirty ? 'upd-why' : undefined} title={practice.dirty ? T.update.blocked : undefined}
        >{T.update.apply}</button>
      </div>
      {#if practice.dirty}<span id="upd-why" class="why">{T.update.blocked}</span>{/if}
    </div>
  {/if}
  <!-- 영역은 내용이 없을 때도 DOM 에 있어야 스크린 리더가 바뀐 내용을 읽는다. -->
  <div class="sr-only" role="alert">{sessions.saveFailed ? STORAGE_COPY.failChip : ''}</div>
  <div class="sr-only" role="status">{pwa.needRefresh ? T.update.chip : ''}</div>

  {#if open && sessions.saveFailed}
    <div
      bind:this={popEl} id="save-pop" class="pop" role="dialog" aria-modal="false" aria-label={T.saveFail.popoverLabel}
      transition:popFx {onfocusout}
    >
      <p class="msg">{STORAGE_COPY.fail[sessions.saveFailKind ?? 'other']}</p>
      <p class="retry-msg" role="status">{retryMsg}</p>
      <div class="acts">
        <Button onclick={retry} disabled={retrying}>{retrying ? T.saveFail.retrying : STORAGE_COPY.retry}</Button>
        <Button onclick={backup}>{STORAGE_COPY.openBackup}</Button>
      </div>
    </div>
  {/if}
</div>

<style>
  .chips { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; min-width: 0; }
  .chip {
    display: inline-flex; align-items: center; gap: 8px; min-height: var(--hit); padding: 0 14px; max-width: 100%;
    border: 1px solid var(--line-2); border-radius: 999px; background: var(--bg-2); color: var(--ink); font-size: 14px;
  }
  .chip span { min-width: 0; overflow-wrap: anywhere; }
  .chip.fail { border-color: var(--danger); color: var(--danger); }
  .chip.fail:hover { background: var(--accent-soft); }
  .chip.note { padding: 0 0 0 14px; }
  .act {
    align-self: stretch; margin: -1px -1px -1px 0; padding: 0 14px; border: 0; border-radius: 0 999px 999px 0; background: transparent; color: inherit;
    font-weight: 600; text-decoration: underline; text-underline-offset: 3px;
  }
  .act:hover:not(:disabled) { background: var(--accent-soft); }
  .act:disabled { opacity: 0.45; cursor: not-allowed; text-decoration: none; }
  .upd { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .why { padding-left: 14px; font-size: 13px; color: var(--ink-2); }

  .pop {
    position: absolute; top: calc(100% + 6px); left: var(--safe-l); z-index: var(--z-feedback);
    width: min(400px, calc(100% - var(--safe-l) - var(--safe-r))); padding: 14px 16px;
    border: 1px solid var(--line-2); border-radius: var(--radius-lg); background: var(--bg); box-shadow: var(--shadow); transform-origin: top left;
  }
  .msg { margin: 0; font-size: 14px; overflow-wrap: anywhere; }
  .retry-msg { margin: 8px 0 0; font-size: 14px; color: var(--danger); overflow-wrap: anywhere; }
  .retry-msg:empty { display: none; }
  .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
</style>
