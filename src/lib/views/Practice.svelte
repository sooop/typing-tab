<script lang="ts">
  // 연습 화면. 입력칸(textarea)은 화면에는 투명하고 비제어다: 한글 조합 중에는 값을 건드리지 않고, 문장이 끝났을 때만 비운다.
  import { onMount } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import IconButton from '$lib/components/IconButton.svelte';
  import { practice, handleInput, submitSentence, registerInput, focusInput, endEarly, retryLoad } from '$lib/state/practice.svelte';
  import { fitViewport } from '$lib/viewport';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';
  import { C } from '$lib/copy/common';

  let { hidden = false }: { hidden?: boolean } = $props();

  let el = $state<HTMLTextAreaElement>();
  let focused = $state(false);
  // 진단용: 주소 끝에 ?vis 를 붙이면 입력칸을 보이게 한다(키보드 후보 표시 원인 확인).
  const q = typeof location !== 'undefined' ? location.search : '';
  const dbgVisible = q.includes('vis');
  // 진단용: ?bare 는 입력 처리 코드를 끄고, ?attr 는 부가 속성을 뗀다.
  const dbgBare = q.includes('bare');

  onMount(() => {
    if (q.includes('attr') && el) for (const a of ['name', 'enterkeyhint', 'autocapitalize', 'aria-label', 'aria-describedby']) el.removeAttribute(a);
    registerInput(el ?? null); return () => registerInput(null); });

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
    if (!el || dbgBare) return;
    apply(handleInput(el.value));
    fitViewport();
  }
  // Enter 는 막는다. 한글 조합 중(isComposing, keyCode 229)에는 조합을 확정하는 키이므로 건드리지 않는다.
  function onkeydown(e: KeyboardEvent) {
    if (dbgBare) return;
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') { e.preventDefault(); apply(submitSentence()); }
  }
  function onbeforeinput(e: InputEvent) {
    if (dbgBare) return;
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

  const typedChars = $derived(Array.from(practice.typed));
  const endLabel = $derived(practice.hasDone ? T.stats.endWithResult : T.stats.endRestart);
</script>

<div class="view" {hidden}>
  <div class="stats">
    <div class="stat"><span class="num">{practice.stats.speed}</span><span class="unit">{practice.stats.unit}</span></div>
    <div class="stat"><span class="num">{practice.stats.acc}</span><span class="unit">{T.stats.accuracy}</span></div>
    <div class="stat"><span class="num">{practice.stats.total ? practice.stats.done + '/' + practice.stats.total : '–'}</span><span class="unit">{T.stats.sentence}</span></div>
    <div class="grow"></div>
    <IconButton icon="stop" label={endLabel} disabled={!practice.ready} onclick={() => void endEarly()} />
  </div>

  <!-- 이 칸의 눌림은 입력칸으로 포커스를 옮길 뿐이다. 키보드로는 입력칸(textarea)에 직접 닿는다. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="stage" class:focused onmousedown={stagedown} onclick={stageclick}>
    <div class="body">
      {#if practice.load === 'ready' && practice.view}
        {@const v = practice.view}
        <span class="sr-only" id="sentence-text">{practice.text}</span>
        {#key practice.seq}
          <div class="sentence mo-soft-in" aria-hidden="true">{#each v.chars as c, i}<span class="ch {c.state}" class:cur={i === v.cur}>{c.ch}</span>{/each}</div>
        {/key}
        <div class="typed" aria-hidden="true">
          <span class="tag">{T.inputLabel}</span>
          <span class="line">{#each typedChars as c, i}{@const bad = v.chars[i] ? v.chars[i].state === 'wrong' : true}<span class="tc" class:wrong={bad}>{bad && c === ' ' ? '␣' : c}</span>{/each}</span>
        </div>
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
      class:vis={dbgVisible}
      bind:this={el} rows="1" disabled={!practice.ready} name="practice-input" autocorrect="on" autocapitalize="sentences"
      spellcheck="true" aria-label={T.inputAria} aria-describedby="sentence-text" enterkeyhint="done"
      {oninput} {onkeydown} {onbeforeinput} {onfocus} onblur={() => (focused = false)} onclick={toEnd}
    ></textarea>
    {#if practice.ready && !focused}<div class="idle" aria-hidden="true">{T.idle}</div>{/if}
  </div>

  <div class="notice" role="status">{practice.notice.text}</div>
</div>

<style>
  .view { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 12px var(--safe-r) 12px var(--safe-l); }
  .stats { display: flex; align-items: center; gap: 24px; flex: none; min-height: var(--hit); }
  .stat { display: flex; align-items: baseline; gap: 6px; }
  .stat .num { font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .stat .unit { font-size: 13px; color: var(--ink-2); }
  .grow { flex: 1; }
  .stage {
    position: relative; flex: 1 1 auto; min-height: 168px; margin: 8px 0; display: flex; flex-direction: column;
    padding: 28px 20px 36px; border: 1px solid var(--line); border-radius: var(--radius-lg); background: var(--bg-2); overflow: hidden; cursor: text;
    transition: border-color var(--dur-1) var(--ease-out), box-shadow var(--dur-1) var(--ease-out);
  }
  .stage.focused { border-color: var(--ink); box-shadow: var(--focus); }
  /* 내용은 칸의 가운데에 놓는다(내용이 칸보다 길면 자동 여백이 0 이 되어 위에서부터 채워진다) */
  .body { margin: auto; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 0; }
  .sentence {
    max-width: 100%; text-align: center; white-space: pre-wrap; word-break: keep-all; overflow-wrap: anywhere;
    font-size: clamp(22px, 3.6vw + 4px, 34px); line-height: 1.75; pointer-events: none; user-select: none; -webkit-user-select: none;
  }
  .ch { border-radius: 4px; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out); }
  .ch.done { color: var(--ink-3); }
  .ch.part { background: var(--accent-soft); }
  .ch.wrong { color: var(--danger); text-decoration: underline wavy var(--danger); text-underline-offset: 6px; }
  .ch.cur { background: var(--accent-soft); box-shadow: inset 0 -3px 0 var(--ink); }
  .ch.cur.wrong { box-shadow: inset 0 -3px 0 var(--danger); }
  /* 16px 미만이면 iOS 가 입력 때 화면을 확대한다. 화면에는 투명하다. */
  textarea {
    position: absolute; left: 0; top: 0; width: 100%; height: 22px; margin: 0; padding: 0; border: 0; resize: none; opacity: 0.01;
    overflow: hidden; white-space: pre; line-height: 22px; font-size: 16px; caret-color: transparent; background: transparent; pointer-events: none;
  }
  textarea.vis { opacity: 1; pointer-events: auto; position: relative; height: 44px; margin-top: 8px; border: 1px solid var(--ink-3); padding: 0 8px; caret-color: auto; color: var(--ink); }
  .typed {
    display: flex; align-items: baseline; gap: 10px; min-height: 36px; max-width: 100%; font-size: 20px; line-height: 1.6; color: var(--ink-2);
    pointer-events: none; user-select: none; -webkit-user-select: none;
  }
  .tag { font-size: 13px; color: var(--ink-3); flex: none; }
  .line { white-space: pre-wrap; overflow-wrap: anywhere; word-break: keep-all; min-width: 0; }
  .tc.wrong { color: var(--danger); text-decoration: underline wavy var(--danger); text-underline-offset: 5px; }
  .idle { position: absolute; left: 0; right: 0; bottom: 8px; text-align: center; font-size: 13px; color: var(--ink-2); pointer-events: none; }
  .loading { margin: 0; min-height: 28px; color: var(--ink-2); text-align: center; }
  .fail { display: flex; flex-direction: column; align-items: center; gap: 14px; max-width: 420px; text-align: center; }
  .fail p { margin: 0; overflow-wrap: anywhere; }
  .notice { flex: none; min-height: 24px; font-size: 14px; color: var(--danger); text-align: center; overflow-wrap: anywhere; }
  .notice.info { color: var(--ink-2); }

  @media (max-width: 519px) {
    .stats { gap: 14px; }
    .stat { flex-direction: column; align-items: flex-start; gap: 0; }
    .stat .num { line-height: 1.2; }
    .stage { padding: 20px 14px 32px; }
  }
</style>
