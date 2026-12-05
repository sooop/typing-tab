<script lang="ts">
  // 설정과 내역 사이: 분석 보기(분석 창을 연다).
  import Button from '$lib/components/Button.svelte';
  import { openAnalysis } from '$lib/state/nav.svelte';
  import { DRAWER } from '$lib/copy/drawer';

  /** 서랍을 닫고(닫히면) fn 을 실행한다 */
  let { go }: { go: (fn: () => void) => void } = $props();
</script>

<section>
  <Button onclick={() => go(openAnalysis)}>{DRAWER.nav.toAnalysis}</Button>
</section>

<style>
  section { padding: 14px 0; border-bottom: 1px solid var(--line); }
</style>
