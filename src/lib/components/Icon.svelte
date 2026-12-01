<script lang="ts">
  import { ICON, type IconName } from './icons';
  let { name, size = 20 }: { name: IconName; size?: number } = $props();
</script>

<!-- ICON 은 이 저장소에 고정된 문자열이다(사용자 입력이 아니다). -->
<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">{@html ICON[name]}</svg>

<style>
  svg { flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
</style>
