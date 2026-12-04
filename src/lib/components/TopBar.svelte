<script lang="ts">
  // 앱 껍데기의 상단 바(한 줄): 메뉴 단추(맨 왼쪽) · 연습 통계 · 상태 칩 · 끝내기.
  // 언어 선택과 분석 보기는 메뉴(설정 서랍)에 있다. 좁은 화면에서는 줄이 넘치면 아래로 내려간다.
  import IconButton from './IconButton.svelte';
  import Icon from './Icon.svelte';
  import StatusChips from './StatusChips.svelte';
  import { nav, openDrawer } from '$lib/state/nav.svelte';
  import { practice, endEarly } from '$lib/state/practice.svelte';
  import { sessions } from '$lib/store/sessions.svelte';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';

  const count = $derived(sessions.list.length);
  const badge = $derived(count ? (count > 999 ? '999+' : String(count)) : undefined);
  const showStats = $derived(nav.tab === 'practice' && practice.phase === 'practice');
  const endTip = $derived(practice.hasDone ? T.stats.endWithResult : T.stats.endRestart);
</script>

<header class="bar">
  <IconButton id="btn-menu" icon="menu" label={T.nav.menu} {badge} aria-haspopup="dialog" aria-expanded={nav.drawer} onclick={openDrawer} />
  {#if nav.tab === 'analysis'}<h1 class="title">{T.nav.analysis}</h1>{/if}
  {#if showStats}
    <div class="stats">
      <div class="stat"><span class="num">{practice.stats.speed}</span><span class="unit">{practice.stats.unit}</span></div>
      <div class="stat"><span class="num">{practice.stats.acc}</span><span class="unit">{T.stats.accuracy}</span></div>
      <div class="stat"><span class="num">{practice.stats.total ? practice.stats.done + '/' + practice.stats.total : '–'}</span><span class="unit">{T.stats.sentence}</span></div>
    </div>
  {/if}
  <div class="status"><StatusChips /></div>
  {#if showStats}
    <button type="button" class="end" disabled={!practice.ready} title={endTip} aria-label={endTip} onclick={() => void endEarly()}>
      <Icon name="stop" size={18} /><span>{T.stats.end}</span>
    </button>
  {/if}
</header>

<style>
  .bar {
    position: relative; z-index: var(--z-top); display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; flex: none; min-height: 52px;
    padding: calc(6px + env(safe-area-inset-top)) var(--safe-r) 6px var(--safe-l); border-bottom: 1px solid var(--line); background: var(--bg);
  }
  .title { margin: 0; font-size: 16px; font-weight: 600; }
  .stats { display: flex; align-items: center; gap: 20px; }
  .stat { display: flex; align-items: baseline; gap: 6px; }
  .stat .num { font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .stat .unit { font-size: 13px; color: var(--ink-2); }
  .status { flex: 1; min-width: 0; }
  .end {
    display: inline-flex; align-items: center; gap: 6px; min-height: var(--hit); padding: 0 14px; border: 1px solid var(--line-2); border-radius: var(--radius);
    background: transparent; color: var(--ink); transition: background-color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out);
  }
  .end:hover:not(:disabled) { background: var(--accent-soft); }
  .end:active:not(:disabled) { transform: scale(0.97); }
  .end:disabled { opacity: 0.45; cursor: not-allowed; }
  @media (max-width: 519px) {
    .bar { gap: 4px 10px; }
    .stats { gap: 12px; }
    .stat { flex-direction: column; align-items: flex-start; gap: 0; }
    .stat .num { line-height: 1.2; }
  }
</style>
