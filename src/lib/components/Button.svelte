<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  type Props = HTMLButtonAttributes & { variant?: 'default' | 'primary' | 'danger'; children: Snippet };
  let { variant = 'default', children, type = 'button', ...rest }: Props = $props();
</script>

<button class="btn {variant}" {type} {...rest}>{@render children()}</button>

<style>
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: var(--hit); padding: 0 16px;
    border: 1px solid var(--line-2); border-radius: var(--radius); background: transparent; color: var(--ink);
    transition: background-color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out), opacity var(--dur-1) var(--ease-out);
  }
  .btn:hover:not(:disabled) { background: var(--accent-soft); }
  .btn:active:not(:disabled) { transform: scale(0.97); }
  .btn.primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
  .btn.primary:hover:not(:disabled) { background: var(--accent); opacity: 0.88; }
  .btn.danger { background: var(--danger); border-color: var(--danger); color: var(--on-danger); }
  .btn.danger:hover:not(:disabled) { background: var(--danger); opacity: 0.9; }
  .btn:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
