<script lang="ts">
  // 키보드 배치 히트맵(SVG). 키별 오타율을 색 농도와 % 숫자로, 표본 부족은 점선으로 나타낸다.
  // 누르거나(pointerdown) 포커스하면 아래 설명줄(role=status)에 자세한 내용이 나온다. 롤빙 tabindex + 방향키.
  import { dirName, keyLabel, keyStats } from '$lib/core';
  import type { Agg, DeviceId, KeyStat, Lang } from '$lib/core';
  import { fmtPct, lab, shortLab } from '$lib/format';
  import { A, MIN_SAMPLE } from '$lib/copy/analysis';
  import { HEAT, HEAT_HOT, heatKeys, heatLevel, heatMax, heatSize, navKey } from './chart';

  let { agg, lang, device }: { agg: Agg; lang: Lang; device: DeviceId } = $props();

  const stats = $derived.by(() => {
    const m = new Map<string, KeyStat>();
    for (const k of keyStats(agg, MIN_SAMPLE)) m.set(k.code, k);
    return m;
  });
  // 원본과 같게, 배치에 없는 키(숫자·기호)도 최댓값에 포함한다.
  const maxRate = $derived(heatMax([...stats.values()].filter((k) => k.enough).map((k) => k.rate)));
  const keys = $derived(heatKeys(device));
  const size = $derived(heatSize(device));

  let selected = $state<string | null>(null);
  const tabCode = $derived(selected && keys.some((k) => k.code === selected) ? selected : keys[0].code);

  const name = (code: string) => (code === 'Space' ? A.heat.spaceLabel : lab(code, lang));
  function describe(code: string): string {
    const st = stats.get(code), nm = name(code);
    if (!st) return A.heat.noRecord(nm);
    if (!st.enough) return A.heat.few(nm, st.n);
    return A.heat.full(nm, st.n, st.miss, fmtPct(st.rate * 100), dirName(agg.dirs[code]));
  }
  const readout = $derived(selected ? describe(selected) : A.heat.hint);

  let svg: SVGSVGElement;
  const pick = (code: string) => { selected = code; };
  function onkeydown(e: KeyboardEvent, code: string) {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.altKey || e.metaKey) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(code); return; }
    const next = navKey(keys, code, e.key, e.ctrlKey);
    if (next === null) return;
    e.preventDefault();
    svg.querySelector<SVGGElement>(`[data-code="${CSS.escape(next)}"]`)?.focus();
  }
</script>

<div class="heatmap">
  <svg bind:this={svg} viewBox="0 0 {size.W} {size.H}" role="group" aria-label={A.heat.group}>
    {#each keys as k (k.code)}
      {@const st = stats.get(k.code)}
      {@const enough = !!st?.enough}
      {@const t = st ? heatLevel(st.rate, maxRate, st.enough) : 0}
      <g
        class="key" class:none={!enough} class:hot={t > HEAT_HOT} class:sel={selected === k.code}
        data-code={k.code} role="button" tabindex={tabCode === k.code ? 0 : -1}
        aria-label={describe(k.code)} aria-pressed={selected === k.code}
        transform="translate({k.x} {k.y})"
        onpointerdown={() => pick(k.code)} onclick={() => pick(k.code)} onfocus={() => pick(k.code)}
        onkeydown={(e) => onkeydown(e, k.code)}
      >
        <rect class="hit" x="-3" y="-3" width={k.w + 6} height={HEAT.K + 6} />
        <rect class="cap" width={k.w} height={HEAT.K} rx="8" style="fill: color-mix(in srgb, var(--heat) {Math.round(t * 100)}%, var(--key))" />
        <text class="k" class:sp={k.code === 'Space'} x={k.w / 2} y={enough ? 19 : 26}>{k.code === 'Space' ? shortLab(k.code, lang) : keyLabel(k.code, lang)}</text>
        {#if enough && st}<text class="p" x={k.w / 2} y="34">{fmtPct(st.rate * 100)}</text>{/if}
      </g>
    {/each}
  </svg>
  <div class="legend" aria-hidden="true">
    <span>{A.heat.legendLow}</span><i></i><span class="num">{fmtPct(maxRate * 100)}</span><span class="note">{A.heat.legendNote}</span>
  </div>
  <p class="readout" role="status">{readout}</p>
</div>

<style>
  .heatmap { min-width: 0; }
  svg { display: block; width: 100%; max-width: 680px; height: auto; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  .key { cursor: pointer; outline: none; }
  .key:focus-visible { box-shadow: none; }
  .hit { fill: transparent; }
  .cap { stroke: var(--line-2); stroke-width: 1; transition: stroke var(--dur-1) var(--ease-out), stroke-width var(--dur-1) var(--ease-out); }
  .none .cap { stroke-dasharray: 3 3; }
  .sel .cap, .key:focus-visible .cap { stroke: var(--ink); stroke-width: 2.5; }
  text { fill: var(--ink); text-anchor: middle; pointer-events: none; }
  .k { font-size: 17px; font-weight: 500; }
  .k.sp { font-size: 13px; font-weight: 400; }
  .p { font-size: 11px; font-variant-numeric: tabular-nums; }
  .none text { fill: var(--ink-3); }
  .hot text { fill: var(--on-heat); }
  .legend { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 8px; font-size: 12px; color: var(--ink-2); }
  .legend i { display: block; width: 120px; height: 8px; border-radius: 4px; background: linear-gradient(90deg, var(--key), var(--heat)); border: 1px solid var(--line-2); }
  .note { margin-left: 4px; }
  .readout { min-height: 3em; margin: 8px 0 0; font-size: 14px; color: var(--ink-2); overflow-wrap: anywhere; }
</style>
