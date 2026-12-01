<script lang="ts">
  // 숫자 카드 4개: 연습 횟수·평균 타속·평균 정확도·입력한 키
  import type { Lang } from '$lib/core';
  import { fmtPct, fmtSpeed, speedUnit } from '$lib/format';
  import { A } from '$lib/copy/analysis';

  let { lang, count, speed, accuracy, keystrokes }: { lang: Lang; count: number; speed: number; accuracy: number; keystrokes: number } = $props();
</script>

<dl class="cards">
  <div class="card"><dt>{A.cards.count}</dt><dd><span class="big">{count.toLocaleString('ko-KR')}</span><small>{A.cards.countUnit}</small></dd></div>
  <div class="card"><dt>{A.cards.speed}</dt><dd><span class="big">{fmtSpeed(speed)}</span><small>{speedUnit(lang)}</small></dd></div>
  <div class="card"><dt>{A.cards.accuracy}</dt><dd><span class="big">{fmtPct(accuracy)}</span></dd></div>
  <div class="card"><dt>{A.cards.keys}</dt><dd><span class="big">{keystrokes.toLocaleString('ko-KR')}</span><small>{A.cards.keysUnit}</small></dd></div>
</dl>

<style>
  .cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 0; }
  @media (max-width: 640px) { .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .card { min-width: 0; padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg-2); }
  dt { font-size: 13px; color: var(--ink-2); }
  dd { margin: 2px 0 0; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .big { font-size: 30px; font-weight: 600; line-height: 1.2; }
  small { font-size: 14px; font-weight: 400; color: var(--ink-2); margin-left: 4px; }
</style>
