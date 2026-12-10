<script lang="ts">
  import Seg from '$lib/components/Seg.svelte';
  import Switch from '$lib/components/Switch.svelte';
  import { switchLang, practice, rerollIfIdle } from '$lib/state/practice.svelte';
  import type { Lang } from '$lib/core';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';
  import { settings, COUNTS, type Theme, type Count } from '$lib/store/settings.svelte';
  import { CATEGORIES } from '$lib/data/categories';
  import { DRAWER } from '$lib/copy/drawer';

  const S = DRAWER.settings;
  const themes = [
    { value: 'system', label: S.theme.system },
    { value: 'light', label: S.theme.light },
    { value: 'dark', label: S.theme.dark },
  ];
  // 문장 수를 바꿀 때 아직 시작 전인 연습을 새 문장으로 다시 뽑는 일은 연습 화면이 settings.count 에 반응해서 한다.
  const counts = COUNTS.map((v) => ({ value: String(v), label: String(v) }));
  const langs = [{ value: 'ko', label: T.nav.ko }, { value: 'en', label: T.nav.en }];
  const composing = [{ value: 'orig', label: S.composing.orig }, { value: 'typed', label: S.composing.typed }];
  /** 서랍을 닫고(닫히면) fn 을 실행한다 */
  let { go }: { go: (fn: () => void) => void } = $props();
  const uid = $props.id();
  /** 현재 언어에 있는 카테고리(표시 순서대로)와 켜짐 여부 */
  const cats = $derived(CATEGORIES.filter((c) => practice.cats.includes(c.id)).map((c) => ({ ...c, on: !settings.offCats.includes(c.id) })));
  const onCount = $derived(cats.filter((c) => c.on).length);
  function toggleCat(id: string, on: boolean) {
    const off = new Set(settings.offCats);
    if (on) off.delete(id); else off.add(id);
    settings.offCats = [...off];
    rerollIfIdle();
  }
</script>

<section aria-labelledby="{uid}-h">
  <h3 id="{uid}-h">{S.heading}</h3>
  <div class="field">
    <span class="name">{T.nav.lang}</span>
    <Seg label={T.nav.lang} small options={langs} value={settings.lang} onchange={(v) => go(() => void switchLang(v as Lang))} />
  </div>
  <div class="field">
    <span class="name">{S.theme.label}</span>
    <Seg label={S.theme.label} small options={themes} value={settings.theme} onchange={(v) => (settings.theme = v as Theme)} />
  </div>
  <div class="field">
    <span class="name">{S.count.label}</span>
    <Seg label={S.count.label} small options={counts} value={String(settings.count)} onchange={(v) => { settings.count = Number(v) as Count; rerollIfIdle(); }} />
  </div>
  <div class="field">
    <span class="name">{S.composing.label}</span>
    <Seg label={S.composing.label} small options={composing} value={settings.showComposing ? 'typed' : 'orig'} onchange={(v) => (settings.showComposing = v === 'typed')} />
  </div>
  <Switch label={S.showTyped.label} checked={settings.showTyped} onchange={(v) => (settings.showTyped = v)} />
  <Switch label={S.ignoreExtraSpaces.label} checked={settings.ignoreExtraSpaces} onchange={(v) => (settings.ignoreExtraSpaces = v)} />
  <Switch label={S.reduceMotion.label} checked={!settings.animations} onchange={(v) => (settings.animations = !v)} />
</section>

{#if cats.length}
  <section aria-labelledby="{uid}-c">
    <h3 id="{uid}-c">{S.categories.heading}</h3>
    <p class="note">{S.categories.hint}</p>
    {#each cats as c (c.id)}
      <Switch label={c.label} checked={c.on} disabled={c.on && onCount === 1} onchange={(v) => toggleCat(c.id, v)} />
    {/each}
  </section>
{/if}

<style>
  section { padding: 14px 0; border-bottom: 1px solid var(--line); }
  h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; color: var(--ink-2); }
  /* 좁으면 이름 아래로 컨트롤이 내려간다 */
  .field { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin-bottom: 10px; }
  .name { font-size: 15px; }
  .note { margin: 0 0 8px; font-size: 13px; color: var(--ink-2); }
  /* 한 자리 숫자 단추도 누르는 영역이 --hit 폭을 갖게 한다(Seg 의 단추 폭은 글자에 맞춘다) */
</style>
