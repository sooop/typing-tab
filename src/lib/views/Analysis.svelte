<script lang="ts">
  // 분석 내용(분석 창 안에 들어간다): 기기 필터, 숫자 카드, 키별 오타율 히트맵과 순위 표, 쉬프트 요약, 최근 판 추이.
  // 현재 언어(settings.lang)의 기록만 다룬다. 계산은 core 가 하고, 이 화면은 호출만 한다.
  import { aggregate } from '$lib/core';
  import type { DeviceId } from '$lib/core';
  import { sessions, retryLoad } from '$lib/store/sessions.svelte';
  import { settings } from '$lib/store/settings.svelte';
  import { fmtPct, fmtSpeed, speedUnit } from '$lib/format';
  import { A, DEVICE_OPTIONS, TREND_N } from '$lib/copy/analysis';
  import type { DeviceFilterValue } from '$lib/copy/analysis';
  import Seg from '$lib/components/Seg.svelte';
  import Button from '$lib/components/Button.svelte';
  import StatCards from './analysis/StatCards.svelte';
  import Heatmap from './analysis/Heatmap.svelte';
  import RankTables from './analysis/RankTables.svelte';
  import LineChart from './analysis/LineChart.svelte';
  import { filterSessions, trendPoints } from './analysis/chart';

  let { onpractice }: { onpractice: () => void } = $props();

  // 기기 필터는 이 화면의 지역 상태다. epoch 는 사용자가 필터를 바꿨을 때만 올라 결과 영역을 짧게 페이드시킨다.
  let devF = $state<DeviceFilterValue>('all');
  let epoch = $state(0);
  function setDevice(v: string) {
    if (v === devF) return;
    devF = v as DeviceFilterValue;
    epoch++;
  }

  const lang = $derived(settings.lang);
  // sessions.list·언어·필터가 바뀔 때만 다시 계산한다(1000판에서 약 10ms).
  const list = $derived(filterSessions(sessions.list, lang, devF));
  const g = $derived(list.length ? aggregate(list, lang) : null);
  const layoutDev = $derived<DeviceId>(devF === 'all' ? settings.device : devF);
  const pts = $derived(trendPoints(list, TREND_N));
  const unit = $derived(speedUnit(lang));

  // 비어 있는 이유에 따라 문장과 단추가 다르다.
  const empty = $derived.by(() => {
    if (list.length) return null;
    if (!sessions.list.length) return { ...A.emptyAll, act: onpractice };
    if (devF === 'all') return { ...A.emptyLang(lang), act: onpractice };
    return { ...A.emptyDevice(devF, lang), act: () => setDevice('all') };
  });
  const emptyPrimary = $derived(!sessions.list.length || devF === 'all');

  const a = $derived(g?.agg);
</script>

<div class="an">
  <div class="filters">
    <Seg label={A.filterLabel} options={DEVICE_OPTIONS} value={devF} onchange={setDevice} small />
  </div>

  {#key `${epoch}`}
    <div class="body" class:mo-soft-in={epoch > 0}>
      {#if !sessions.ready}
        <p class="loading" role="status">{A.loading}</p>
      {:else if sessions.loadFailed}
        <div class="empty">
          <p role="alert">{A.loadFailed.text}</p>
          <Button variant="primary" onclick={() => void retryLoad()}>{A.loadFailed.action}</Button>
        </div>
      {:else if empty}
        <div class="empty">
          <p>{empty.text}</p>
          <Button variant={emptyPrimary ? 'primary' : 'default'} onclick={empty.act}>{empty.action}</Button>
        </div>
      {:else if g && a}
        <StatCards {lang} count={g.count} speed={g.speed} accuracy={g.accuracy} keystrokes={a.keystrokes} />

        <div class="grid2">
          <section class="left" aria-labelledby="an-heat">
            <h2 id="an-heat">{A.heat.title}</h2>
            <Heatmap agg={a} {lang} device={layoutDev} />
          </section>
          <div class="right"><RankTables agg={a} {lang} device={layoutDev} /></div>
        </div>

        {#if a.shiftNeeded || a.shiftPlain}
          <section aria-labelledby="an-shift">
            <h2 id="an-shift">{A.shift.title}</h2>
            {#if a.shiftNeeded}<p class="line">{A.shift.missed(a.byType.shiftMissed, a.shiftNeeded, fmtPct((a.byType.shiftMissed / a.shiftNeeded) * 100))}</p>{/if}
            {#if a.shiftPlain}<p class="line">{A.shift.wrong(a.byType.shiftWrong, a.shiftPlain, fmtPct((a.byType.shiftWrong / a.shiftPlain) * 100))}</p>{/if}
          </section>
        {/if}

        <section aria-labelledby="an-trend">
          <h2 id="an-trend">{A.trend.title(pts.length)}</h2>
          <div class="charts">
            <LineChart title={A.trend.speed(unit)} pts={pts.map((s) => ({ ts: s.ts, v: s.speed }))} fmt={fmtSpeed} />
            <LineChart title={A.trend.accuracy} pts={pts.map((s) => ({ ts: s.ts, v: s.accuracy }))} fmt={fmtPct} pct />
          </div>
        </section>
      {/if}
    </div>
  {/key}
</div>

<style>
  /* 가로 폭과 스크롤은 분석 창(AnalysisSheet)이 정한다. 여기는 하단 여백만 둔다. */
  .an { width: min(1100px, 100%); min-width: 0; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; padding-bottom: 32px; }
  .body { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
  h2 { margin: 0 0 8px; font-size: 16px; font-weight: 600; }
  .filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  .grid2 { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 20px; }
  .left, .right { min-width: 0; }
  @media (max-width: 860px), (orientation: portrait) { .grid2 { grid-template-columns: minmax(0, 1fr); } }
  .line { margin: 4px 0; color: var(--ink-2); font-size: 14px; }
  .charts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
  @media (max-width: 860px), (orientation: portrait) { .charts { grid-template-columns: minmax(0, 1fr); } }
  .empty { margin: 48px auto 0; max-width: 420px; text-align: center; color: var(--ink-2); display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .loading { margin: 48px 0 0; text-align: center; color: var(--ink-2); }
  .empty p { margin: 0; overflow-wrap: anywhere; }
</style>
