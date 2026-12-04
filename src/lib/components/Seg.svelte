<script lang="ts">
  // 분절 컨트롤(탭 줄·라디오 묶음 공용). Tab 정지점은 하나(롤빙 tabindex), 방향키·Home/End 로 옮기고 끝에서 돌아간다.
  // 선택 표시(잉크) 하나가 항목 사이를 미끄러진다. 처음 그릴 때는 전환 없이 제자리에 둔다.
  export interface SegOption { value: string; label: string; disabled?: boolean }

  let {
    label, options, value, onchange, variant = 'radio', small = false, tabId, panelId,
  }: {
    label: string;
    options: SegOption[];
    value: string;
    onchange: (value: string) => void;
    variant?: 'radio' | 'tab';
    small?: boolean;
    /** variant 가 tab 일 때 각 탭·패널의 id */
    tabId?: (value: string) => string;
    panelId?: (value: string) => string;
  } = $props();

  let box: HTMLDivElement;
  let ink: HTMLSpanElement;
  let ready = $state(false);

  function place() {
    const b = box?.querySelector<HTMLButtonElement>(`button[data-v="${CSS.escape(value)}"]`);
    if (!b || !ink) return;
    const t = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`, w = `${b.offsetWidth}px`, h = `${b.offsetHeight}px`;
    if (ink.style.transform !== t) ink.style.transform = t;
    if (ink.style.width !== w) ink.style.width = w;
    if (ink.style.height !== h) ink.style.height = h;
  }

  $effect(() => {
    void value; void options;
    place();
    if (!ready) requestAnimationFrame(() => (ready = true));
  });
  $effect(() => {
    const ro = new ResizeObserver(() => place());
    ro.observe(box);
    return () => ro.disconnect();
  });

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing || e.keyCode === 229) return;
    const btns = Array.from(box.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % btns.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + btns.length) % btns.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = btns.length - 1;
    if (n < 0) return;
    e.preventDefault();
    btns[n].focus();
    onchange(btns[n].dataset.v!);
  }
</script>

<div bind:this={box} class="seg" class:small class:ready role={variant === 'tab' ? 'tablist' : 'radiogroup'} aria-label={label} {onkeydown}>
  <span bind:this={ink} class="mo-ink ink" aria-hidden="true"></span>
  {#each options as o (o.value)}
    {@const on = o.value === value}
    <button
      type="button" data-v={o.value} disabled={o.disabled} tabindex={on ? 0 : -1}
      role={variant === 'tab' ? 'tab' : 'radio'}
      aria-selected={variant === 'tab' ? on : undefined}
      aria-checked={variant === 'radio' ? on : undefined}
      id={variant === 'tab' ? tabId?.(o.value) : undefined}
      aria-controls={variant === 'tab' ? panelId?.(o.value) : undefined}
      onclick={() => onchange(o.value)}
    >{o.label}</button>
  {/each}
</div>

<style>
  .seg { position: relative; display: inline-flex; padding: 3px; gap: 2px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--bg-2); }
  .ink { background: var(--accent); border-radius: 7px; transition: none; }
  .seg.ready .ink { transition: transform var(--spring-glide-dur) var(--spring-glide), width var(--spring-glide-dur) var(--spring-glide), height var(--spring-glide-dur) var(--spring-glide); }
  button {
    position: relative; z-index: 1; min-height: var(--hit); min-width: var(--hit); padding: 0 14px; border: 0; border-radius: 7px; background: transparent; color: var(--ink-2);
    transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out);
  }
  .small button { min-height: 36px; padding: 0 12px; font-size: 14px; }
  @media (pointer: coarse) { .small button { min-height: var(--hit); } }
  button:hover:not([aria-checked='true'], [aria-selected='true'], :disabled) { background: var(--accent-soft); color: var(--ink); }
  button[aria-checked='true'], button[aria-selected='true'] { color: var(--on-accent); }
  button:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
