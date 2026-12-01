<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';

  type Props = HTMLButtonAttributes & {
    icon: IconName;
    /** aria-label 과 툴팁 글자. 행 안의 단추는 대상 이름을 넣는다("보고서 메뉴"). */
    label: string;
    /** 툴팁에만 병기하는 단축키. 예: "Esc" → "닫기 (Esc)" */
    shortcut?: string;
    size?: 'md' | 'sm';
    /** 단추 오른쪽 위의 개수 표시. 뜻이 있으므로 화면 밖 글자로도 전한다. */
    badge?: string;
  };
  let { icon, label, shortcut, size = 'md', badge, type = 'button', ...rest }: Props = $props();
  const tip = $derived(shortcut ? `${label} (${shortcut})` : label);
</script>

<button class="icon-btn {size}" {type} aria-label={badge ? `${label}, ${badge}` : tip} title={tip} {...rest}>
  <Icon name={icon} size={size === 'sm' ? 17 : 20} />
  {#if badge}<span class="badge" aria-hidden="true">{badge}</span>{/if}
</button>

<style>
  .icon-btn {
    position: relative; display: inline-grid; place-items: center; width: var(--hit); height: var(--hit); padding: 0;
    border: 1px solid transparent; border-radius: var(--radius); background: transparent; color: var(--ink);
    transition: background-color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out);
  }
  .icon-btn.sm { width: 32px; height: 32px; }
  /* 작은 단추도 터치에서는 누르는 영역을 44px 로 키운다(모양은 그대로) */
  @media (pointer: coarse) { .icon-btn.sm::after { content: ''; position: absolute; inset: -6px; } }
  .icon-btn:hover:not(:disabled) { background: var(--accent-soft); }
  .icon-btn:active:not(:disabled) { transform: scale(0.92); }
  .icon-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .badge {
    position: absolute; top: 1px; right: 0; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px;
    background: var(--accent); color: var(--on-accent); font-size: 11px; line-height: 18px; text-align: center; pointer-events: none;
    font-variant-numeric: tabular-nums;
  }
</style>
