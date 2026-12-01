<script lang="ts">
  // 기록 전체 삭제: 되돌릴 수 없으므로 인라인 확인을 거친다(규모를 문구에 쓰고, 처음 포커스는 취소, 확정은 위험색 동사 단추).
  import { tick } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { sessions, clearSessions } from '$lib/store/sessions.svelte';
  import { slideFx } from '$lib/motion/motion.svelte';
  import { toast } from '$lib/ui/toast.svelte';
  import { DRAWER } from '$lib/copy/drawer';
  import { C } from '$lib/copy/common';

  let { ondone }: { ondone: () => void } = $props();
  const D = DRAWER.clear;
  const total = $derived(sessions.list.length);
  let asking = $state(false);
  let box: HTMLElement;
  const uid = $props.id();

  // 기록이 모두 사라지면(다른 경로로 지움) 확인할 대상이 없으므로 닫는다
  $effect(() => { if (total === 0) asking = false; });

  async function ask() {
    asking = true;
    await tick();
    box.querySelector<HTMLElement>('[data-cancel]')?.focus(); // 확인 상자가 화면 밖이면 스크롤해서 보인다
  }
  async function cancel() {
    asking = false;
    await tick();
    box.querySelector<HTMLElement>('[data-start]')?.focus({ preventScroll: true });
  }
  /** Esc 가 가장 안쪽부터 한 단계씩 풀리게: 확인 상자가 열려 있으면 그것만 닫는다. 닫았으면 true */
  export function dismiss(): boolean {
    if (!asking) return false;
    void cancel();
    return true;
  }
  async function commit() {
    asking = false;
    await clearSessions();
    toast(D.done);
    ondone();
  }
</script>

<!-- 지울 기록이 없으면 이 구역 자체가 필요 없다 -->
<section bind:this={box}>
  {#if total > 0 || asking}
    {#if asking}
      <div class="confirm" role="group" aria-label={D.start} transition:slideFx>
        <p id="{uid}-t">{D.confirm(total)}</p>
        <div class="row">
          <Button data-cancel aria-describedby="{uid}-t" onclick={cancel}>{C.cancel}</Button>
          <Button variant="danger" onclick={commit}><Icon name="trash" size={18} />{D.ok}</Button>
        </div>
      </div>
    {:else}
      <Button data-start onclick={ask}><Icon name="trash" size={18} />{D.start}</Button>
    {/if}
  {/if}
</section>

<style>
  section { padding: 14px 0; }
  section:empty { display: none; }
  .confirm { padding: 12px; border: 1px solid var(--danger); border-radius: var(--radius-lg); font-size: 14px; }
  p { margin: 0 0 10px; overflow-wrap: anywhere; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
