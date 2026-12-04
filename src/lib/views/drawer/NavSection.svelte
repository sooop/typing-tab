<script lang="ts">
  // 설정과 내역 사이: 분석 보기 ↔ 연습으로 돌아가기.
  import Button from '$lib/components/Button.svelte';
  import { nav, setTab } from '$lib/state/nav.svelte';
  import { DRAWER } from '$lib/copy/drawer';

  /** 서랍을 닫고(닫히면) fn 을 실행한다 */
  let { go }: { go: (fn: () => void) => void } = $props();
  const toAnalysis = $derived(nav.tab === 'practice');
</script>

<section>
  <Button onclick={() => go(() => setTab(toAnalysis ? 'analysis' : 'practice'))}>{toAnalysis ? DRAWER.nav.toAnalysis : DRAWER.nav.toPractice}</Button>
</section>

<style>
  section { padding: 14px 0; border-bottom: 1px solid var(--line); }
</style>
