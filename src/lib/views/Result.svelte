<script lang="ts">
  // 결과 화면. 채운 단추는 '다시 시작' 하나뿐이고, 처음 포커스도 거기에 둔다.
  import { onMount } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import { worstKeys } from '$lib/core';
  import type { SessionRecord } from '$lib/core';
  import { fmtDur, fmtPct, fmtSpeed, shortLab, speedUnit } from '$lib/format';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';
  import { nav } from '$lib/state/nav.svelte';
  import { listFx } from '$lib/motion/motion.svelte';

  let { rec, onagain, onanalysis }: { rec: SessionRecord; onagain: () => void; onanalysis: () => void } = $props();

  const R = T.result;
  const chips = $derived(worstKeys(rec, 4, 2));
  const shiftLine = $derived(
    [rec.byType.shiftMissed ? R.shiftMissed(rec.byType.shiftMissed) : '', rec.byType.shiftWrong ? R.shiftWrong(rec.byType.shiftWrong) : '']
      .filter(Boolean).join(' · '),
  );
  const cards = $derived([
    { label: R.speed, big: fmtSpeed(rec.speed), small: speedUnit(rec.lang) },
    { label: R.accuracy, big: fmtPct(rec.accuracy), small: '' },
    { label: R.time, big: fmtDur(rec.activeMs), small: '' },
    { label: R.wrong, big: String(rec.errors), small: R.wrongOf(rec.keystrokes) },
  ]);

  // 단축키: 다시 시작 = Tab · Ctrl+Alt+J, 분석 보기 = Esc · Ctrl+Alt+K.
  // 결과 화면이 보이고 서랍이 닫혀 있을 때만 동작한다. 한글 조합 중이거나 다른 곳(팝오버 등)이 이미 처리한 키는 건드리지 않는다.
  function onkeydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || nav.tab !== 'practice' || nav.drawer) return;
    const combo = e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey;
    const plain = !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey;
    let act: (() => void) | null = null;
    if ((plain && e.key === 'Tab') || (combo && e.code === 'KeyJ')) act = onagain;
    else if ((plain && e.key === 'Escape') || (combo && e.code === 'KeyK')) act = onanalysis;
    if (!act) return;
    e.preventDefault();
    act();
  }

  let again = $state<HTMLElement>();
  onMount(() => { again?.querySelector('button')?.focus(); });
</script>

<svelte:window {onkeydown} />

<div class="view" aria-labelledby="result-title" role="group">
  <div class="result">
    <h2 id="result-title" class="sr-only">{R.title}</h2>
    <div class="cards">
      {#each cards as c (c.label)}
        <div class="card" in:listFx|global>
          <div class="lbl">{c.label}</div>
          <div class="big">{c.big}{#if c.small}<small>{c.small}</small>{/if}</div>
        </div>
      {/each}
    </div>
    {#if chips.length}
      <div>
        <div class="line">{R.worstKeys}</div>
        <div class="chips">
          {#each chips as k (k.code)}
            <span class="chip"><b>{shortLab(k.code, rec.lang)}</b>{R.worstKeyCount(k.miss, k.n)}</span>
          {/each}
        </div>
      </div>
    {/if}
    {#if shiftLine}<div class="line">{shiftLine}</div>{/if}
    {#if rec.langSlips}<div class="line">{R.langSlips(rec.langSlips)}</div>{/if}
    {#if rec.autoFixes}<div class="line">{R.autoFixes(rec.autoFixes)}</div>{/if}
    <div class="row" bind:this={again}>
      <Button variant="primary" onclick={onagain} aria-keyshortcuts="Tab Control+Alt+J">{R.again}<kbd>{R.keyAgain}</kbd></Button>
      <Button onclick={onanalysis} aria-keyshortcuts="Escape Control+Alt+K">{R.toAnalysis}<kbd>{R.keyAnalysis}</kbd></Button>
    </div>
  </div>
</div>

<style>
  .view { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 12px var(--safe-r) 12px var(--safe-l); overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
  .result { margin: auto; width: min(720px, 100%); display: flex; flex-direction: column; gap: 16px; padding: 4px 0; }
  .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  @media (min-width: 640px) { .cards { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .card { padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg-2); min-width: 0; }
  .lbl { font-size: 13px; color: var(--ink-2); }
  .big { font-size: 30px; font-weight: 600; line-height: 1.2; margin-top: 2px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .big small { font-size: 14px; font-weight: 400; color: var(--ink-2); margin-left: 4px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  .chip { display: inline-flex; align-items: baseline; gap: 6px; padding: 4px 10px; border: 1px solid var(--line); border-radius: 999px; background: var(--bg-2); font-size: 14px; }
  .chip b { font-weight: 600; font-size: 16px; }
  .line { color: var(--ink-2); font-size: 14px; overflow-wrap: anywhere; }
  kbd { font: inherit; font-size: 12px; padding: 0 6px; border: 1px solid currentColor; border-radius: 5px; opacity: 0.6; }
  @media (pointer: coarse) { kbd { display: none; } }
  .row { display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap; }
</style>
