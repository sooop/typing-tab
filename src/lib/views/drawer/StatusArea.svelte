<script lang="ts">
  // 서랍 아래의 고정 안내 자리. 스크롤 영역 밖이라 어디를 보고 있든 보인다. 내용이 없을 때도 DOM 에 있어야 바뀐 내용을 읽어 준다.
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { sessions, retrySave } from '$lib/store/sessions.svelte';
  import { slideFx } from '$lib/motion/motion.svelte';
  import { STORAGE_COPY } from '$lib/copy/storage';
  import type { DrawerStatus } from './status';

  let { status, onstatus }: { status: DrawerStatus | null; onstatus: (s: DrawerStatus | null) => void } = $props();
  let retrying = $state(false);
  // 저장하지 못한 상태가 계속되는 동안, 또는 이번 가져오기에서 저장하지 못한 기록이 섞였을 때 원인별 안내와 다시 저장 단추를 둔다.
  const failed = $derived(sessions.saveFailed || !!status?.unsaved);

  async function retry() {
    onstatus(null);
    retrying = true;
    const ok = await retrySave();
    retrying = false;
    onstatus(ok ? { text: STORAGE_COPY.retryOk } : { text: STORAGE_COPY.retryFailed, error: true, unsaved: true });
  }
</script>

<div class="status" class:has={!!status || failed} role="status" aria-live="polite">
  {#if status}
    <div class="msgs" transition:slideFx>
      <p class="msg" class:err={status.error}>
        {#if status.error}<Icon name="alert" size={18} />{/if}<span>{status.text}</span>
      </p>
      {#each status.extra ?? [] as line (line)}<p class="msg"><span>{line}</span></p>{/each}
    </div>
  {/if}
  {#if failed}
    <div class="fail" transition:slideFx>
      <p class="msg err"><Icon name="alert" size={18} /><span>{STORAGE_COPY.fail[sessions.saveFailKind ?? 'other']}</span></p>
      <Button onclick={retry} disabled={retrying}><Icon name="refresh" size={18} />{STORAGE_COPY.retry}</Button>
    </div>
  {/if}
</div>

<style>
  .status.has { padding: 10px 16px; border-top: 1px solid var(--line); }
  .msg { display: flex; align-items: flex-start; gap: 8px; margin: 0; font-size: 14px; color: var(--ink-2); overflow-wrap: anywhere; }
  .msg + .msg { margin-top: 4px; }
  .msg.err { color: var(--danger); }
  .msg :global(svg) { margin-top: 2px; }
  .fail { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-top: 8px; }
  .msgs + .fail { padding-top: 8px; border-top: 1px solid var(--line); }
</style>
