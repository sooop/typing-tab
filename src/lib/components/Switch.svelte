<script lang="ts">
  // 켜짐/꺼짐 하나를 뜻하는 설정 스위치. 줄 전체를 눌러도 바뀐다. 설명은 "켜면 …" 문장으로 쓴다.
  let { checked, label, hint, onchange, disabled = false }: {
    checked: boolean;
    label: string;
    hint?: string;
    onchange: (checked: boolean) => void;
    disabled?: boolean;
  } = $props();
  const uid = $props.id();
</script>

<button
  type="button" class="sw" role="switch" aria-checked={checked} {disabled}
  aria-labelledby="{uid}-l" aria-describedby={hint ? `${uid}-h` : undefined}
  onclick={() => onchange(!checked)}
>
  <span class="text">
    <span class="lbl" id="{uid}-l">{label}</span>
    {#if hint}<span class="hint" id="{uid}-h">{hint}</span>{/if}
  </span>
  <span class="track" aria-hidden="true"><span class="knob"></span></span>
</button>

<style>
  .sw {
    display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: var(--hit);
    padding: 4px 0; border: 0; border-radius: var(--radius); background: transparent; color: var(--ink); text-align: left;
  }
  .text { display: flex; flex-direction: column; min-width: 0; }
  .lbl { font-size: 15px; }
  .hint { font-size: 13px; color: var(--ink-2); overflow-wrap: anywhere; }
  .track {
    position: relative; flex: none; width: 44px; height: 26px; border-radius: 13px;
    border: 1px solid var(--line-2); background: var(--bg-3);
    transition: background-color var(--dur-2) var(--ease-out), border-color var(--dur-2) var(--ease-out);
  }
  .knob {
    position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 9px; background: var(--ink-2);
    transition: transform var(--dur-2) var(--ease-spring), width var(--dur-1) var(--ease-out), background-color var(--dur-2) var(--ease-out);
  }
  .sw[aria-checked='true'] .track { background: var(--accent); border-color: var(--accent); }
  .sw[aria-checked='true'] .knob { transform: translateX(18px); background: var(--on-accent); }
  /* 누르는 동안 손잡이가 조금 늘어난다 */
  .sw:active:not(:disabled) .knob { width: 22px; }
  .sw[aria-checked='true']:active:not(:disabled) .knob { transform: translateX(14px); }
  .sw:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
