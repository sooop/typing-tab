<script lang="ts">
  import { flip } from 'svelte/animate';
  import Icon from '$lib/components/Icon.svelte';
  import { toastFx, flipFx } from '$lib/motion/motion.svelte';
  import { toasts, dismissToast, holdToast, releaseToast } from './toast.svelte';
  import { C } from '$lib/copy/common';
</script>

<!-- 영역은 내용이 없을 때도 DOM 에 있어야 스크린 리더가 바뀐 내용을 읽는다. -->
<div class="toasts" role="status" aria-live="polite">
  {#each toasts.list as t (t.id)}
    <div class="toast" role="presentation" transition:toastFx animate:flip={flipFx()} onpointerenter={() => holdToast(t.id)} onpointerleave={() => releaseToast(t.id)}>
      <span class="msg">{t.msg}</span>
      {#if t.action}
        <button type="button" class="act" onclick={() => { t.action?.run(); dismissToast(t.id); }}>{t.action.label}</button>
      {/if}
      <button type="button" class="x" aria-label={C.close} title={C.close} onclick={() => dismissToast(t.id)}><Icon name="close" size={16} /></button>
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed; top: calc(env(safe-area-inset-top) + 60px); left: 50%; transform: translateX(-50%); z-index: var(--z-toast);
    display: flex; flex-direction: column; gap: 8px; align-items: center; pointer-events: none; width: min(560px, calc(100vw - 32px));
  }
  .toast {
    pointer-events: auto; max-width: 100%; display: flex; align-items: center; gap: 4px; padding: 4px 4px 4px 16px;
    border-radius: var(--radius-lg); background: var(--accent); color: var(--on-accent); font-size: 14px; box-shadow: var(--shadow);
  }
  .msg { padding: 8px 8px 8px 0; overflow-wrap: anywhere; min-width: 0; }
  .act, .x {
    position: relative; flex: none; border: 0; border-radius: 8px; background: transparent; color: inherit;
    transition: background-color var(--dur-1) var(--ease-out);
  }
  .act { min-height: 36px; padding: 0 12px; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  .x { display: grid; place-items: center; width: 32px; height: 32px; }
  @media (pointer: coarse) { .act { min-height: var(--hit); } .x::after { content: ''; position: absolute; inset: -6px; } }
  .act:hover, .x:hover { background: color-mix(in srgb, var(--on-accent) 16%, transparent); }
  .toast :global(:focus-visible) { box-shadow: 0 0 0 2px var(--accent), 0 0 0 4px var(--on-accent); }
</style>
