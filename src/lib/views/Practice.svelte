<script lang="ts">
  // 연습 화면. 입력칸(textarea)은 화면에는 투명하고 비제어다: 한글 조합 중에는 값을 건드리지 않고, 문장이 끝났을 때만 비운다.
  import { onMount } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import { practice, handleInput, submitSentence, onStroke, registerInput, focusInput, retryLoad } from '$lib/state/practice.svelte';
  import { composeJamo } from '$lib/core';
  import { StageFx } from '$lib/fx/stage';
  import { fitViewport } from '$lib/viewport';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';
  import { C } from '$lib/copy/common';
  import { categoryLabel } from "$lib/data/categories";
  import { settings } from '$lib/store/settings.svelte';

  let { hidden = false }: { hidden?: boolean } = $props();

  let el = $state<HTMLTextAreaElement>();
  let focused = $state(false);
  let stageEl = $state<HTMLDivElement>();

  // 타속 반응 효과(점 격자·커서·문장 전환)는 StageFx 가 그린다.
  let canvasEl = $state<HTMLCanvasElement>();
  let wrapEl = $state<HTMLDivElement>();
  let barEl = $state<HTMLDivElement>();
  let fx: StageFx | undefined;
  onMount(() => {
    const f = new StageFx(stageEl!, canvasEl!, wrapEl!, barEl!);
    fx = f;
    const off = onStroke((s) => f.stroke(s));
    return () => { off(); f.destroy(); fx = undefined; };
  });
  $effect(() => { fx?.setFocused(focused && !hidden && practice.ready); });
  $effect(() => { void practice.epoch; fx?.reset(); });
  // 아래 두 효과는 화면이 다시 그려진 뒤에 돈다
  $effect(() => { void [practice.seq, practice.load]; fx?.sentenceShown(); });
  $effect(() => { void practice.view; fx?.charsShown(); });
  $effect(() => { void [practice.typed, settings.showTyped]; fx?.invalidate(); });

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
  // 문장을 낱말(뒤 공백 포함)로 묶는다. 낱말 단위로 줄이 바뀌고, 다음 문장은 낱말이 차례로 떠오른다.
  const words = $derived.by(() => {
    const out: number[][] = [];
    let open = false;
    practice.view?.chars.forEach((c, i) => {
      if (!open) out.push([]);
      out[out.length - 1].push(i);
      open = practice.text[i] !== ' ';
    });
    return out;
  });
</script>

<div class="view" {hidden}>
  <!-- 이 칸의 눌림은 입력칸으로 포커스를 옮길 뿐이다. 키보드로는 입력칸(textarea)에 직접 닿는다. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="stage" bind:this={stageEl} class:focused onmousedown={stagedown} onclick={stageclick}>
    <canvas bind:this={canvasEl} aria-hidden="true"></canvas>
    <div class="body">
      {#if practice.load === 'ready' && practice.view && practice.category}<div class="cat" aria-hidden="true">{categoryLabel(practice.category)}</div>{/if}
      <div class="wrap" bind:this={wrapEl}>
        {#if practice.load === 'ready' && practice.view}
          {@const v = practice.view}
          {#key practice.seq}
            <div class="sentence" aria-hidden="true">{#each words as word}<span class="w">{#each word as i}{@const c = v.chars[i]}{#if c}<span class="ch {c.state}" class:cur={i === v.cur} class:em={!!practice.emph && i >= practice.emph[0] && i < practice.emph[1]} style={c.state === 'part' ? `--p:${shade(i)}` : undefined}>{(c.typedBad || c.state === 'part' || c.state === 'wrong') && typedChars[i] ? typedChars[i] : c.ch}</span>{/if}{/each}</span>{/each}</div>
          {/key}
        {/if}
        <div class="caret" class:wrong={practice.view?.chars[practice.view.cur]?.state === 'wrong'} bind:this={barEl} hidden={practice.load !== 'ready'} aria-hidden="true"></div>
      </div>
      {#if practice.load === 'ready' && practice.view}
        {@const v = practice.view}
        <span class="sr-only" id="sentence-text">{practice.text}</span>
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
  }
  .stage.focused { border-color: var(--ink); box-shadow: 0 0 0 2px var(--accent-soft); animation: ring-breath 2.4s ease-in-out infinite; }
  @keyframes ring-breath { 0%, 100% { box-shadow: 0 0 0 2px var(--accent-soft); } 50% { box-shadow: 0 0 0 8px transparent; } }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  /* 내용은 칸의 가운데에 놓는다(내용이 칸보다 길면 자동 여백이 0 이 되어 위에서부터 채워진다) */
  .body { position: relative; margin: auto; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 0; }
  .wrap { position: relative; max-width: 100%; }
  .w { display: inline-block; max-width: 100%; white-space: pre-wrap; }
  /* 지난 문장의 복사본(StageFx 가 붙인다) */
  .wrap > :global(.sentence.old) { position: absolute; inset: 0; }
  .sentence {
    max-width: 100%; text-align: center; white-space: pre-wrap; word-break: keep-all; overflow-wrap: anywhere;
    font-size: clamp(22px, 3.6vw + 4px, 34px); line-height: 1.75; pointer-events: none; user-select: none; -webkit-user-select: none;
  }
  /* 글자는 하나씩 옮길 수 있게 상자로 둔다. 조합 중에는 조금 떠 있고(--lift), 완성되면 StageFx 가 내려앉힌다. */
  .ch { display: inline-block; line-height: 1.3; white-space: pre; border-radius: 4px; transition: translate 80ms var(--ease-out); }
  .ch.part { translate: 0 calc(var(--lift, 0) * -1px); }
  .ch.em { font-weight: 700; }
  .cat { padding: 2px 10px; border: 1px solid var(--line); border-radius: 999px; font-size: 12px; color: var(--ink-2); pointer-events: none; user-select: none; -webkit-user-select: none; }
  /* 칠 글자는 연하게 깔려 있고, 치는 대로 진하게 채워진다 */
  .ch { color: var(--ink-pending); }
  .ch.done { color: var(--ink); }
  /* 아직 조합 중인 맞는 글자: 별색 없이 진하기만 한 단계 연하게 */
  /* 입력 중인 글자: 완성에 필요한 키 수(받침 없으면 2, 받침 있으면 3, 겹받침 4…) 중 친 비율만큼 안 친 색(--ink-3)에서 완성 색(--ink)으로 진해진다 */
  .ch.part { color: color-mix(in oklab, var(--ink) calc(var(--p, 0.5) * 100%), var(--ink-pending)); }
  .ch.wrong { color: var(--danger); text-decoration: underline wavy var(--danger); text-underline-offset: 6px; }
  /* 현재 글자 밑줄(커서). 위치와 폭은 StageFx 가 옮긴다. 타속에 따른 세 색(--c0~2) 위로 빛이 흐른다. */
  .caret {
    --w: calc(var(--pace-w, 0) * 100%);
    --a: color-mix(in oklab, var(--ink), var(--c0, var(--ink)) var(--w));
    --b: color-mix(in oklab, var(--ink), var(--c1, var(--ink)) var(--w));
    --c: color-mix(in oklab, var(--ink), var(--c2, var(--ink)) var(--w));
    position: absolute; left: 0; top: 0; width: 1px; height: 3px; border-radius: 2px; opacity: 0; pointer-events: none;
    background: linear-gradient(90deg, var(--a), var(--b), color-mix(in oklab, var(--c), var(--bg-2) 45%), var(--a)) 0 0 / 200% 100%;
    background-position: calc(var(--flow, 0) * -200%) 0;
  }
  .stage.focused .caret { opacity: 1; }
  .stage.focused .caret.wrong { background: var(--danger); }
  /* 애니메이션을 끄거나 동작 줄이기를 켜면 정적인 링만 남긴다 */
  :global(:root[data-anim='off']) .stage.focused { animation: none; box-shadow: var(--focus); }
  @media (prefers-reduced-motion: reduce) {
    .stage.focused { animation: none; box-shadow: var(--focus); }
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
