<script lang="ts">
  import Seg from '$lib/components/Seg.svelte';
  import Switch from '$lib/components/Switch.svelte';
  import { DEVICES } from '$lib/core';
  import { settings, type Theme, type Device } from '$lib/store/settings.svelte';
  import { DRAWER } from '$lib/copy/drawer';

  const S = DRAWER.settings;
  const themes = [
    { value: 'system', label: S.theme.system },
    { value: 'light', label: S.theme.light },
    { value: 'dark', label: S.theme.dark },
  ];
  // 문장 수를 바꿀 때 아직 시작 전인 연습을 새 문장으로 다시 뽑는 일은 연습 화면이 settings.count 에 반응해서 한다.
  const counts = [5, 10, 20].map((v) => ({ value: String(v), label: String(v) }));
  const devices = (Object.keys(DEVICES) as Device[]).map((v) => ({ value: v, label: DEVICES[v].name }));
  const uid = $props.id();
</script>

<section aria-labelledby="{uid}-h">
  <h3 id="{uid}-h">{S.heading}</h3>
  <div class="field">
    <span class="name">{S.theme.label}</span>
    <Seg label={S.theme.label} small options={themes} value={settings.theme} onchange={(v) => (settings.theme = v as Theme)} />
  </div>
  <div class="field">
    <span class="name">{S.count.label}</span>
    <Seg label={S.count.label} small options={counts} value={String(settings.count)} onchange={(v) => (settings.count = Number(v) as 5 | 10 | 20)} />
  </div>
  <div class="field">
    <span class="name">{S.device.label}</span>
    <Seg label={S.device.label} small options={devices} value={settings.device} onchange={(v) => (settings.device = v as Device)} />
  </div>
  <Switch label={S.animations.label} hint={S.animations.hint} checked={settings.animations} onchange={(v) => (settings.animations = v)} />
</section>

<style>
  section { padding: 14px 0; border-bottom: 1px solid var(--line); }
  h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; color: var(--ink-2); }
  /* 좁으면 이름 아래로 컨트롤이 내려간다 */
  .field { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin-bottom: 10px; }
  .name { font-size: 15px; }
  /* 한 자리 숫자 단추도 누르는 영역이 --hit 폭을 갖게 한다(Seg 의 단추 폭은 글자에 맞춘다) */
</style>
