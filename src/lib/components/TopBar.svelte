<script lang="ts">
  // 앱 껍데기의 상단 바: 화면 탭, 언어, 상태 칩, 기록과 설정 서랍 단추.
  // 넓은 화면은 한 줄, 좁은 화면(Split View 등)은 상태 칩이 아래 줄로 내려간다.
  import { MediaQuery } from 'svelte/reactivity';
  import Seg from './Seg.svelte';
  import IconButton from './IconButton.svelte';
  import StatusChips from './StatusChips.svelte';
  import { nav, openDrawer, setTab } from '$lib/state/nav.svelte';
  import type { Tab } from '$lib/state/nav.svelte';
  import { switchLang } from '$lib/state/practice.svelte';
  import { sessions } from '$lib/store/sessions.svelte';
  import { settings } from '$lib/store/settings.svelte';
  import type { Lang } from '$lib/core';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';

  const narrow = new MediaQuery('max-width: 639px');
  const count = $derived(sessions.list.length);
  const badge = $derived(count ? (count > 999 ? '999+' : String(count)) : undefined);
</script>

<header class="bar">
  <Seg
    variant="tab" label={T.nav.screens} small={narrow.current} value={nav.tab}
    options={[{ value: 'practice', label: T.nav.practice }, { value: 'analysis', label: T.nav.analysis }]}
    onchange={(v) => setTab(v as Tab)} tabId={(v) => `tab-${v}`} panelId={(v) => `view-${v}`}
  />
  <Seg
    label={T.nav.lang} small={narrow.current} value={settings.lang}
    options={[{ value: 'ko', label: T.nav.ko }, { value: 'en', label: T.nav.en }]}
    onchange={(v) => switchLang(v as Lang, nav.tab === 'practice')}
  />
  <div class="status"><StatusChips /></div>
  <IconButton id="btn-menu" icon="menu" label={T.nav.menu} {badge} aria-haspopup="dialog" aria-expanded={nav.drawer} onclick={openDrawer} />
</header>

<style>
  .bar {
    position: relative; z-index: var(--z-top); display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; flex: none; min-height: 52px;
    padding: calc(6px + env(safe-area-inset-top)) var(--safe-r) 6px var(--safe-l); border-bottom: 1px solid var(--line); background: var(--bg);
  }
  .status { flex: 1; min-width: 0; }
  .bar :global(#btn-menu) { margin-left: auto; }
  @media (max-width: 639px) {
    .bar { gap: 6px 8px; }
    .status { order: 9; flex: 1 0 100%; }
    .status:not(:has(.chip)) { display: none; }
  }
</style>
