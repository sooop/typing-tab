<script lang="ts">
  // '자주 틀리는 키'와 '자주 헷갈리는 키' 표. 비어 있으면 표 대신 이유와 다음 행동이 있는 한 줄.
  import { confusions, dirName, keyStats, worstKeys } from '$lib/core';
  import type { Agg, DeviceId, Lang } from '$lib/core';
  import { fmtPct, shortLab } from '$lib/format';
  import { A, CONF_LIMIT, MIN_SAMPLE, WORST_LIMIT } from '$lib/copy/analysis';

  let { agg, lang, device }: { agg: Agg; lang: Lang; device: DeviceId } = $props();

  const worst = $derived(worstKeys(agg, WORST_LIMIT, MIN_SAMPLE));
  const anyEnough = $derived(keyStats(agg, MIN_SAMPLE).some((k) => k.enough));
  const conf = $derived(confusions(agg, device, CONF_LIMIT));
</script>

<section aria-labelledby="an-worst">
  <h2 id="an-worst">{A.worst.title}</h2>
  {#if worst.length}
    <table>
      <caption class="sr-only">{A.worst.caption}</caption>
      <thead><tr>
        <th scope="col">{A.worst.cols.key}</th><th scope="col">{A.worst.cols.miss}</th><th scope="col">{A.worst.cols.rate}</th><th scope="col">{A.worst.cols.bias}</th>
      </tr></thead>
      <tbody>
        {#each worst as k (k.code)}
          <tr>
            <td><span class="keytag">{shortLab(k.code, lang)}</span></td>
            <td class="num">{k.miss}/{k.n}</td>
            <td class="num">{fmtPct(k.rate * 100)}</td>
            <td>{dirName(agg.dirs[k.code]) || A.worst.biasNone}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <p class="line">{anyEnough ? A.worst.noMiss : A.worst.noEnough}</p>
  {/if}
</section>

<section aria-labelledby="an-conf" class="second">
  <h2 id="an-conf">{A.conf.title}</h2>
  {#if conf.length}
    <table>
      <caption class="sr-only">{A.conf.caption}</caption>
      <thead><tr><th scope="col">{A.conf.cols.pair}</th><th scope="col">{A.conf.cols.count}</th></tr></thead>
      <tbody>
        {#each conf as c (c.from + '>' + c.to)}
          <tr>
            <td>
              <span class="keytag">{shortLab(c.from, lang)}</span>
              <span aria-hidden="true"> {A.conf.arrow} </span><span class="sr-only">{A.conf.arrowSr}</span>
              <span class="keytag">{shortLab(c.to, lang)}</span>
              {#if c.near}<span class="tag">{A.conf.near}</span>{/if}
            </td>
            <td class="num">{c.count}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <p class="line">{A.conf.none}</p>
  {/if}
</section>

<style>
  section { min-width: 0; }
  .second { margin-top: 20px; }
  h2 { margin: 0 0 8px; font-size: 16px; font-weight: 600; }
  .line { margin: 0; color: var(--ink-2); font-size: 14px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { padding: 7px 8px; text-align: right; border-bottom: 1px solid var(--line); }
  th { font-weight: 500; color: var(--ink-2); font-size: 13px; }
  th:first-child, td:first-child { text-align: left; }
  .keytag { display: inline-block; min-width: 28px; padding: 1px 6px; border: 1px solid var(--line-2); border-radius: 6px; text-align: center; background: var(--bg-2); }
  .tag { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: 999px; border: 1px solid var(--line-2); font-size: 11px; color: var(--ink-2); }
</style>
