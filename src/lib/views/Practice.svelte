<script lang="ts">
  // 연습 화면. 입력칸(textarea)은 화면에는 투명하고 비제어다: 한글 조합 중에는 값을 건드리지 않고, 문장이 끝났을 때만 비운다.
  import { onMount } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import { practice, handleInput, submitSentence, registerInput, focusInput, retryLoad } from '$lib/state/practice.svelte';
  import { composeJamo } from '$lib/core';
  import { paceRate, paceHeat } from '$lib/state/pace';
  import { fitViewport } from '$lib/viewport';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';
  import { C } from '$lib/copy/common';
  import { categoryLabel } from "$lib/data/categories";
  import { settings } from '$lib/store/settings.svelte';

  let { hidden = false }: { hidden?: boolean } = $props();

  let el = $state<HTMLTextAreaElement>();
  let focused = $state(false);
  let stageEl = $state<HTMLDivElement>();

  // 현재 글자 밑줄의 빛이 흐르는 속도를 최근 타수에 맞춘다. CSS 애니메이션은 주기를 바꾸면 위치가 튀므로 프레임마다 위치(--flow, 0~1 바퀴)를 직접 옮긴다.
  // 입력이 멈추면 느린 기본 속도로 천천히 돌아온다. 애니메이션을 끄거나 동작 줄이기를 켜면 돌리지 않는다.
  $effect(() => {
    if (hidden || !focused || !stageEl || !practice.ready || !settings.animations || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = stageEl;
    let raf = 0, t0 = performance.now(), pos = 0, dx = 0, rate = paceRate(t0), heat = 0;
    const frame = (t: number) => {
      const dt = Math.min(t - t0, 100) / 1000;
      t0 = t;
      rate += (paceRate(t) - rate) * (1 - Math.exp(-dt / 0.3));
      heat += (paceHeat(t) - heat) * (1 - Math.exp(-dt / 0.6));
      pos = (pos + rate * dt) % 1;
      box.style.setProperty('--flow', pos.toFixed(4));
      // 빨라질수록 점 사이가 넓어진다(14px → 26px). 위치는 칸 단위(0~1)로 모아 두어 간격이 바뀌어도 튀지 않는다.
      const gap = 14 + heat * 12;
      dx = (dx + (2.3 + heat * 40) * dt / gap) % 1;
      box.style.setProperty('--gap', gap.toFixed(2) + 'px');
      // 점 격자의 기준을 칸의 가운데에 둔다. 간격이 바뀔 때 점이 가운데를 중심으로 퍼지고 왼쪽 위로 쏠리지 않는다.
      box.style.setProperty('--ox', (box.clientWidth / 2 + dx * gap).toFixed(2) + 'px');
      box.style.setProperty('--oy', (box.clientHeight / 2 + dx * gap).toFixed(2) + 'px');
      box.style.setProperty('--pace', heat.toFixed(3));
      box.style.setProperty('--pace-c', rampColor(heat));
      box.style.setProperty('--pace-w', Math.min(1, heat * 4).toFixed(3));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); for (const k of ['--pace', '--pace-c', '--pace-w', '--ox', '--oy', '--gap']) box.style.removeProperty(k); };
  });

  // 속도 색의 단계: 파랑 → 녹색 → 노랑 → 주황
  const RAMP = [[59, 130, 246], [34, 197, 94], [252, 211, 28], [255, 138, 30]];
  function rampColor(h: number): string {
    const x = Math.min(0.9999, Math.max(0, h)) * (RAMP.length - 1), i = Math.floor(x), f = x - i;
    return `rgb(${RAMP[i].map((v, k) => Math.round(v + (RAMP[i + 1][k] - v) * f)).join(' ')})`;
  }

  onMount(() => { registerInput(el ?? null); return () => registerInput(null); });

  // 새 판이 시작되면 입력칸을 비운다(문장 완료 때는 handleInput 이 'clear' 를 돌려줘서 비운다).
  $effect(() => {
    void practice.epoch;
    if (el) el.value = '';
  });

  // 입력칸이 잠기면(불러오는 중·결과) 브라우저가 blur 를 알리지 않을 수 있어 표시를 직접 푼다
  $effect(() => { if (!practice.ready) focused = false; });

  function apply(r: ReturnType<typeof handleInput>) {
    if (!el) return;
    if (r === 'clear') el.value = '';
    else if (r !== 'keep') el.value = r.set;
  }
  function oninput() {
    if (!el) return;
    apply(handleInput(el.value));
    fitViewport();
  }
  // Enter 는 막고 문장을 마친다. 한글 조합 중(isComposing, keyCode 229)의 Enter 는 먼저 조합을 확정하므로 건드리지 않고,
  // 확정된 값이 반영된 뒤(compositionend 다음 틱)에 마친다. 조합 중인 마지막 글자 때문에 Enter 를 두 번 누르게 되지 않도록 한다.
  let enterPending = false;
  function finishAfterCommit() {
    if (!enterPending) return;
    enterPending = false;
    apply(submitSentence());
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Enter') return;
    if (e.isComposing || e.keyCode === 229) {
      enterPending = true;
      // 조합 종료 이벤트가 오지 않는 입력기를 위한 보험
      setTimeout(finishAfterCommit, 80);
      return;
    }
    e.preventDefault();
    apply(submitSentence());
  }
  function oncompositionend() { if (enterPending) setTimeout(finishAfterCommit, 0); }
  function onbeforeinput(e: InputEvent) {
    if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') e.preventDefault();
  }
  const toEnd = () => { try { el?.setSelectionRange(el.value.length, el.value.length); } catch { /* 선택 범위를 못 정하는 상태 */ } };
  function onfocus() { focused = true; toEnd(); }

  // 문장칸 어디를 눌러도 입력칸에 포커스가 간다(키보드 사용자는 입력칸 자체에 Tab 으로 닿는다).
  // 입력칸이 이미 포커스를 가졌을 때 칸을 눌러도 포커스가 빠졌다 돌아오지 않게(소프트 키보드가 깜빡이지 않게) 눌림 기본 동작을 막는다.
  function stagedown(e: MouseEvent) {
    if (e.target !== el && (e.target as Element).closest('button') === null) e.preventDefault();
  }
  function stageclick(e: MouseEvent) {
    if ((e.target as Element).closest('button') === null) focusInput();
  }

  // 입력 중인 글자의 진하기: 완성 비율을 거듭제곱으로 눌러 첫 타는 안 친 글자에 가깝게 옅게 시작하고, 완성에 가까울수록 빨리 진해진다.
  const SHADE_CURVE = 1.7;
  const shade = (i: number) => Math.pow(practice.prog[i] ?? 0.5, SHADE_CURVE).toFixed(3);
  // 조합이 끊겨 낱자모(ㅎㅏ)로 남은 입력은 글자(하)로 합쳐 보인다. 판정은 그대로이고 화면과 글자 위치만 맞춘다.
  const typedChars = $derived(Array.from(composeJamo(practice.typed)));
</script>

<div class="view" {hidden}>
  <!-- 이 칸의 눌림은 입력칸으로 포커스를 옮길 뿐이다. 키보드로는 입력칸(textarea)에 직접 닿는다. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="stage" bind:this={stageEl} class:focused onmousedown={stagedown} onclick={stageclick}>
    <div class="body">
      {#if practice.load === 'ready' && practice.view}
        {@const v = practice.view}
        <span class="sr-only" id="sentence-text">{practice.text}</span>
        {#if practice.category}<div class="cat" aria-hidden="true">{categoryLabel(practice.category)}</div>{/if}
        {#key practice.seq}
          <div class="sentence mo-soft-in" aria-hidden="true">{#each v.chars as c, i}<span class="ch {c.state}" class:cur={i === v.cur} class:em={!!practice.emph && i >= practice.emph[0] && i < practice.emph[1]} style={c.state === 'part' ? `--p:${shade(i)}` : undefined}>{(c.typedBad || c.state === 'part' || c.state === 'wrong') && typedChars[i] ? typedChars[i] : c.ch}</span>{/each}</div>
        {/key}
        {#if settings.showTyped}<div class="typed" aria-hidden="true">
          <span class="tag">{T.inputLabel}</span>
          <span class="line">{#each typedChars as c, i}{@const st = v.chars[i]?.state}{@const bad = st ? st === 'wrong' : true}<span class="tc" class:wrong={bad} class:part={st === 'part'} style={st === 'part' ? `--p:${shade(i)}` : undefined}>{bad && c === ' ' ? '␣' : c}</span>{/each}</span>
        </div>{/if}
      {:else if practice.load === 'error'}
        <div class="fail" role="alert">
          <p>{T.loadFail}</p>
          <Button variant="primary" onclick={retryLoad}>{C.retry}</Button>
        </div>
      {:else}
        <p class="loading" role="status">{practice.slow ? T.loading : ''}</p>
      {/if}
    </div>
    <textarea
      bind:this={el} rows="1" disabled={!practice.ready} name="practice-input" autocorrect="on" autocapitalize="sentences"
      spellcheck="true" aria-label={T.inputAria} aria-describedby="sentence-text" enterkeyhint="done"
      {oninput} {onkeydown} {oncompositionend} {onbeforeinput} {onfocus} onblur={() => (focused = false)} onclick={toEnd}
    ></textarea>
  </div>

</div>

<style>
  .view { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 12px var(--safe-r) 12px var(--safe-l); }
  .stage {
    position: relative; flex: 1 1 auto; min-height: 168px; margin: 8px 0; display: flex; flex-direction: column;
    padding: 28px 20px 36px; border: 1px solid var(--line); border-radius: var(--radius-lg); background: var(--bg-2); overflow: hidden; cursor: text;
    transition: border-color var(--dur-1) var(--ease-out), box-shadow var(--dur-1) var(--ease-out);
    /* 최근 타수(--pace 0~1)에 따라 회색 → 파랑 → 녹색 → 노랑 → 주황으로 변하는 색(--pace-c). 점 격자와 현재 글자 밑줄이 쓴다. */
    /* 점은 색을 바꾸지 않고 흐르는 빠르기로만 속도를 나타낸다. 밑줄은 양끝을 배경 쪽으로 많이 옅게, 가운데 빛을 온전한 색으로 해서 색이 변해도 빛이 흐르는 모양이 남는다. */
    --pace-end: color-mix(in oklab, color-mix(in oklab, var(--ink-3), var(--pace-c, var(--ink-3)) calc(var(--pace-w, 0) * 100%)), var(--bg-2) calc(var(--pace-w, 0) * 65%));
    --pace-bar: color-mix(in oklch, var(--ink), var(--pace-c, var(--ink)) calc(var(--pace-w, 0) * 100%));
  }
  .stage.focused { border-color: var(--ink); box-shadow: 0 0 0 2px var(--accent-soft); animation: ring-breath 2.4s ease-in-out infinite; }
  @keyframes ring-breath { 0%, 100% { box-shadow: 0 0 0 2px var(--accent-soft); } 50% { box-shadow: 0 0 0 8px transparent; } }
  /* 포커스를 받으면 배경에 점 격자가 나타나 비스듬히 흐른다(가운데가 짙다) */
  .stage::before {
    content: ''; position: absolute; inset: 0; opacity: 0; pointer-events: none; transition: opacity var(--dur-2) var(--ease-out);
    background-image: radial-gradient(var(--ink-3) 1px, transparent 1.5px); background-size: var(--gap, 14px) var(--gap, 14px); background-position: var(--ox, 0px) var(--oy, 0px);
    -webkit-mask-image: radial-gradient(circle at 50% 50%, #000, transparent 75%); mask-image: radial-gradient(circle at 50% 50%, #000, transparent 75%);
  }
  .stage.focused::before { opacity: 0.5; }
  /* 내용은 칸의 가운데에 놓는다(내용이 칸보다 길면 자동 여백이 0 이 되어 위에서부터 채워진다) */
  .body { position: relative; margin: auto; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 0; }
  .sentence {
    max-width: 100%; text-align: center; white-space: pre-wrap; word-break: keep-all; overflow-wrap: anywhere;
    font-size: clamp(22px, 3.6vw + 4px, 34px); line-height: 1.75; pointer-events: none; user-select: none; -webkit-user-select: none;
  }
  .ch { border-radius: 4px; }
  .ch.em { font-weight: 700; }
  .cat { padding: 2px 10px; border: 1px solid var(--line); border-radius: 999px; font-size: 12px; color: var(--ink-2); pointer-events: none; user-select: none; -webkit-user-select: none; }
  /* 칠 글자는 연하게 깔려 있고, 치는 대로 진하게 채워진다 */
  .ch { color: var(--ink-3); }
  .ch.done { color: var(--ink); }
  /* 아직 조합 중인 맞는 글자: 별색 없이 진하기만 한 단계 연하게 */
  /* 입력 중인 글자: 완성에 필요한 키 수(받침 없으면 2, 받침 있으면 3, 겹받침 4…) 중 친 비율만큼 안 친 색(--ink-3)에서 완성 색(--ink)으로 진해진다 */
  .ch.part { color: color-mix(in oklab, var(--ink) calc(var(--p, 0.5) * 100%), var(--ink-3)); }
  .ch.wrong { color: var(--danger); text-decoration: underline wavy var(--danger); text-underline-offset: 6px; }
  /* 현재 글자: 배경 없이 밑줄만. 밑줄 위로 밝은 빛이 흐른다 */
  .ch.cur { position: relative; }
  .stage.focused .ch.cur::after {
    content: ''; position: absolute; left: 4%; right: 4%; bottom: -5px; height: 3px; border-radius: 2px;
    background: linear-gradient(90deg, var(--pace-end), var(--pace-bar), var(--pace-end)); background-size: 200% 100%; background-position: calc(var(--flow, 0) * -200%) 0;
  }
  .stage.focused .ch.cur.wrong::after { background: var(--danger); }
  /* 애니메이션을 끄거나 동작 줄이기를 켜면 움직임 없이 정적인 링·밑줄만 남긴다 */
  :global(:root[data-anim='off']) .stage.focused, :global(:root[data-anim='off']) .stage.focused::before, :global(:root[data-anim='off']) .ch.cur::after { animation: none; }
  :global(:root[data-anim='off']) .stage.focused { box-shadow: var(--focus); }
  @media (prefers-reduced-motion: reduce) {
    .stage.focused, .stage.focused::before, .ch.cur::after { animation: none; }
    .stage.focused { box-shadow: var(--focus); }
  }
  /* 16px 미만이면 iOS 가 입력 때 화면을 확대한다. 화면에는 투명하다. */
  textarea {
    position: absolute; left: 0; top: 0; width: 100%; height: 22px; margin: 0; padding: 0; border: 0; resize: none; opacity: 0;
    overflow: hidden; white-space: pre; line-height: 22px; font-size: 16px; caret-color: transparent; background: transparent; pointer-events: none;
  }
  .typed {
    display: flex; align-items: baseline; gap: 10px; min-height: 36px; max-width: 100%; font-size: 20px; line-height: 1.6; color: var(--ink-2);
    pointer-events: none; user-select: none; -webkit-user-select: none;
  }
  .tag { font-size: 13px; color: var(--ink-3); flex: none; }
  .line { white-space: pre-wrap; overflow-wrap: anywhere; word-break: keep-all; min-width: 0; }
  .tc { color: var(--ink); }
  .tc.part { color: color-mix(in oklab, var(--ink) calc(var(--p, 0.5) * 100%), var(--ink-3)); }
  .tc.wrong { color: var(--danger); text-decoration: underline wavy var(--danger); text-underline-offset: 5px; }
  .loading { margin: 0; min-height: 28px; color: var(--ink-2); text-align: center; }
  .fail { display: flex; flex-direction: column; align-items: center; gap: 14px; max-width: 420px; text-align: center; }
  .fail p { margin: 0; overflow-wrap: anywhere; }

  @media (max-width: 519px) {
    .stage { padding: 20px 14px 32px; }
  }
</style>
