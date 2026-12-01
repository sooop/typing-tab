<script lang="ts">
  // 추이 꺾은선. 점은 누르거나 끌어서(pointer 이벤트, 세로 스크롤은 유지) 고르고, 포커스에서는 방향키로 옮긴다.
  // 고른 점의 날짜·값은 설명줄(role=status)에 글자로 나온다. 요약 한 줄(처음→마지막)은 화면에 항상 보인다.
  import { fmtDate, fmtShort } from '$lib/format';
  import { A, TREND_MIN } from '$lib/copy/analysis';
  import { CHART, chartX, chartY, nearestIndex, stepIndex, trendScale } from './chart';

  let { title, pts, fmt, pct = false }: { title: string; pts: { ts: number; v: number }[]; fmt: (v: number) => string; pct?: boolean } = $props();

  const n = $derived(pts.length);
  const sc = $derived(trendScale(pts.map((p) => p.v), pct));
  const xy = $derived(pts.map((p, i) => [chartX(i, n), chartY(p.v, sc.lo, sc.hi)] as const));
  const line = $derived(xy.map(([x, y]) => `${x},${y}`).join(' '));

  let picked = $state<number | null>(null);
  const on = $derived(picked !== null && picked < n ? picked : n - 1);
  const readout = $derived(`${fmtDate(pts[on].ts)} · ${fmt(pts[on].v)}`);
  const summary = $derived(n === 1 ? A.trend.summaryOne(n, fmt(pts[0].v)) : A.trend.summary(n, fmt(pts[0].v), fmt(pts[n - 1].v)));

  let svg: SVGSVGElement;
  function near(e: PointerEvent) {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    picked = nearestIndex(n, (e.clientX - r.left) / r.width);
  }
  // 마우스는 포인터가 올라가는 것만으로, 손가락은 누르고 있는 동안만 따라간다.
  function onpointermove(e: PointerEvent) {
    if (e.pointerType === 'mouse' || e.buttons) near(e);
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const next = stepIndex(on, n, e.key);
    if (next === null) return;
    e.preventDefault();
    picked = next;
  }
</script>

<div class="chart">
  <div class="head"><span class="title">{title}</span><span class="sum num">{summary}</span></div>
  <!-- 한 점을 고르는 슬라이더. 안의 그림은 같은 내용을 role=img 로도 설명한다. -->
  <div
    class="plot" role="slider" tabindex="0" aria-label="{title} {A.trend.chartSuffix}" aria-orientation="horizontal"
    aria-valuemin={1} aria-valuemax={n} aria-valuenow={on + 1} aria-valuetext={readout}
    {onkeydown}
  >
    <svg
      bind:this={svg} viewBox="0 0 {CHART.W} {CHART.H}" role="img" aria-label="{title} {A.trend.chartSuffix}. {summary}"
      onpointerdown={near} {onpointermove}
    >
      {#each sc.ticks as v (v)}
        <line class="grid" x1={CHART.L} x2={CHART.W - CHART.R} y1={chartY(v, sc.lo, sc.hi)} y2={chartY(v, sc.lo, sc.hi)} />
        <text class="axis" x={CHART.L - 8} y={chartY(v, sc.lo, sc.hi) + 4} text-anchor="end">{Math.round(v)}</text>
      {/each}
      <text class="axis" x={CHART.L} y={CHART.H - 8}>{fmtShort(pts[0].ts)}</text>
      {#if n > 1}<text class="axis" x={CHART.W - CHART.R} y={CHART.H - 8} text-anchor="end">{fmtShort(pts[n - 1].ts)}</text>{/if}
      {#if n >= TREND_MIN}<polyline class="ln" points={line} />{/if}
      {#each xy as [x, y], i (i)}
        <circle class="pt" class:on={i === on} cx={x} cy={y} r="4.5" />
      {/each}
      <!-- 선택한 점 위에 세로 안내선: 색이 아니라 위치로도 어느 점인지 보인다 -->
      <line class="cursor" x1={xy[on][0]} x2={xy[on][0]} y1={CHART.T0} y2={CHART.H - CHART.B} />
    </svg>
  </div>
  <p class="readout num" role="status">{readout}</p>
  {#if n < TREND_MIN}<p class="few">{A.trend.few}</p>{/if}
</div>

<style>
  .chart { min-width: 0; }
  .head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: 12px; }
  .title { color: var(--ink-2); font-size: 14px; }
  .sum { font-size: 13px; color: var(--ink-2); }
  .plot { border-radius: 8px; touch-action: pan-y; }
  svg { display: block; width: 100%; height: auto; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .grid { stroke: var(--line); stroke-width: 1; }
  .axis { fill: var(--ink-2); font-size: 11px; font-variant-numeric: tabular-nums; }
  .ln { fill: none; stroke: var(--ink); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
  .pt { fill: var(--ink); stroke: var(--bg); stroke-width: 2; }
  .pt.on { fill: var(--bg); stroke: var(--ink); stroke-width: 3; }
  .cursor { stroke: var(--ink-3); stroke-width: 1; stroke-dasharray: 3 3; pointer-events: none; }
  .readout { min-height: 24px; margin: 8px 0 0; font-size: 14px; color: var(--ink-2); }
  .few { margin: 4px 0 0; font-size: 13px; color: var(--ink-2); }
</style>
