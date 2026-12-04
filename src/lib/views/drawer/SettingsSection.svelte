<script lang="ts">
  import Seg from '$lib/components/Seg.svelte';
  import Switch from '$lib/components/Switch.svelte';
  import { nav } from '$lib/state/nav.svelte';
  import { switchLang } from '$lib/state/practice.svelte';
  import type { Lang } from '$lib/core';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';
  import { settings, COUNTS, type Theme, type Count } from '$lib/store/settings.svelte';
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
</script>

<section aria-labelledby="{uid}-h">
  <h3 id="{uid}-h">{S.heading}</h3>
  <div class="field">
    <span class="name">{T.nav.lang}</span>
    <Seg label={T.nav.lang} small options={langs} value={settings.lang} onchange={(v) => go(() => void switchLang(v as Lang, nav.tab === 'practice'))} />
  </div>
  <div class="field">
    <span class="name">{S.theme.label}</span>
    <Seg label={S.theme.label} small options={themes} value={settings.theme} onchange={(v) => (settings.theme = v as Theme)} />
  </div>
  <div class="field">
    <span class="name">{S.count.label}</span>
    <Seg label={S.count.label} small options={counts} value={String(settings.count)} onchange={(v) => (settings.count = Number(v) as Count)} />
  </div>
  <div class="field">
    <span class="name">{S.composing.label}</span>
    <Seg label={S.composing.label} small options={composing} value={settings.showComposing ? 'typed' : 'orig'} onchange={(v) => (settings.showComposing = v === 'typed')} />
  </div>
  <Switch label={S.showTyped.label} checked={settings.showTyped} onchange={(v) => (settings.showTyped = v)} />
  <Switch label={S.ignoreExtraSpaces.label} checked={settings.ignoreExtraSpaces} onchange={(v) => (settings.ignoreExtraSpaces = v)} />
  <Switch label={S.reduceMotion.label} checked={!settings.animations} onchange={(v) => (settings.animations = !v)} />
</section>

<style>
  section { padding: 14px 0; border-bottom: 1px solid var(--line); }
  h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; color: var(--ink-2); }
  /* 좁으면 이름 아래로 컨트롤이 내려간다 */
  .field { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin-bottom: 10px; }
  .name { font-size: 15px; }
  /* 한 자리 숫자 단추도 누르는 영역이 --hit 폭을 갖게 한다(Seg 의 단추 폭은 글자에 맞춘다) */
</style>
