<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { sessions, exportJson, importFiles, importText, type ImportReport } from '$lib/store/sessions.svelte';
  import { overlayFx } from '$lib/motion/motion.svelte';
  import { DRAWER, importMessage } from '$lib/copy/drawer';
  import { STORAGE_COPY } from '$lib/copy/storage';
  import { exportFilename, idsOf } from './logic';
  import { rowFx } from './fx';
  import type { DrawerStatus } from './status';

  let { draft = $bindable(''), onstatus }: { draft?: string; onstatus: (s: DrawerStatus | null) => void } = $props();
  const B = DRAWER.backup;
  const empty = $derived(sessions.list.length === 0);

  let pasteEl: HTMLTextAreaElement;
  let fileEl: HTMLInputElement;
  export function focusPaste() { pasteEl?.focus({ preventScroll: true }); }

  // ---- 성공 확인은 누른 단추 위에서: 아이콘이 1.5초 동안 체크로 바뀐다(크기·라벨 불변). 스크린 리더에는 화면 밖 글자로 전한다. ----
  const OK_MS = 1500;
  let ok = $state<'export' | 'copy' | null>(null);
  let okTimer: ReturnType<typeof setTimeout> | undefined;
  function confirmOn(kind: 'export' | 'copy') {
    ok = kind;
    clearTimeout(okTimer);
    okTimer = setTimeout(() => (ok = null), OK_MS);
  }
  $effect(() => () => clearTimeout(okTimer));

  // ---- 내보내기 ----
  async function exportFile() {
    onstatus(null);
    ok = null;
    if (!sessions.list.length) { onstatus({ text: B.exportEmpty, error: true }); return; }
    try {
      const text = await exportJson();
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = exportFilename(new Date());
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      confirmOn('export');
    } catch {
      onstatus({ text: B.exportFail, error: true });
    }
  }

  // ---- JSON 복사: 누른 직후(제스처 안)에 클립보드 쓰기를 시작한다. 안 되면 writeText, 그다음 textarea + execCommand ----
  function legacyCopy(text: string): boolean {
    const prev = document.activeElement as HTMLElement | null;
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('aria-hidden', 'true');
    ta.style.cssText = 'position:fixed;opacity:0;left:-1000px';
    document.body.append(ta); ta.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch { /* 폴백도 실패 */ }
    ta.remove();
    prev?.focus({ preventScroll: true });
    return done;
  }
  async function copyJson() {
    onstatus(null);
    ok = null;
    if (!sessions.list.length) { onstatus({ text: B.copyEmpty, error: true }); return; }
    const textP = exportJson();
    textP.catch(() => {});
    let done = false;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': textP.then((t) => new Blob([t], { type: 'text/plain' })) })]);
        done = true;
      }
    } catch { /* 아래 폴백으로 */ }
    if (!done) {
      let text: string;
      try { text = await textP; } catch { onstatus({ text: B.copyFail, error: true }); return; }
      try { await navigator.clipboard.writeText(text); done = true; } catch { /* 아래 폴백으로 */ }
      if (!done) done = legacyCopy(text);
    }
    if (done) confirmOn('copy'); else onstatus({ text: B.copyFail, error: true });
  }

  // ---- 가져오기: 파일 선택·끌어 놓기·붙여넣기가 모두 여기로 들어온다. 한 번에 하나씩 차례로 처리한다. ----
  let queue: Promise<unknown> = Promise.resolve();
  function enqueue(job: () => Promise<ImportReport>) {
    queue = queue.then(() => run(job));
  }
  async function run(job: () => Promise<ImportReport>) {
    onstatus(null);
    ok = null;
    // 금방 끝나면 진행 안내를 띄우지 않는다(150ms 를 넘길 때만)
    const slow = setTimeout(() => onstatus({ text: B.importing }), 150);
    rowFx.openImport(idsOf(sessions.list));
    try {
      const r = await job();
      clearTimeout(slow);
      const m = importMessage(r);
      const extra = r.dropped > 0 ? [STORAGE_COPY.dropped(r.dropped)] : undefined;
      onstatus({ text: m.text, error: m.error, extra, unsaved: !r.saved });
    } catch {
      clearTimeout(slow);
      onstatus({ text: B.allFailed, error: true });
    } finally {
      rowFx.closeImport();
    }
  }
  function acceptFiles(files: File[]) { if (files.length) enqueue(() => importFiles(files)); }

  function onpick() {
    const files = Array.from(fileEl.files ?? []);
    fileEl.value = ''; // 같은 파일을 다시 고를 수 있게
    acceptFiles(files);
  }
  function onpaste(e: ClipboardEvent) {
    const txt = e.clipboardData?.getData('text') ?? '';
    if (!txt.trim()) return;
    e.preventDefault();
    enqueue(() => importText(txt));
  }

  // ---- 파일 끌어 놓기: 파일을 끌어 온 경우에만 반응한다(글자 선택 끌기는 무시). 자식을 지날 때 깜빡이지 않게 깊이를 센다. ----
  const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  let depth = 0;
  let over = $state(false);
  function dragenter(e: DragEvent) { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); depth++; over = true; }
  function dragover(e: DragEvent) { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer!.dropEffect = 'copy'; }
  function dragleave(e: DragEvent) { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) over = false; }
  function drop(e: DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault(); e.stopPropagation();
    depth = 0; over = false;
    acceptFiles(Array.from(e.dataTransfer!.files)); // await 전에 복사해 둔다
  }
</script>

<section aria-labelledby="bk-h">
  <h3 id="bk-h">{B.heading}</h3>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="zone" class:dragging={over} ondragenter={dragenter} ondragover={dragover} ondragleave={dragleave} ondrop={drop}>
    {#if over}<div class="over" aria-hidden="true" transition:overlayFx>{B.dropOver}</div>{/if}
    <div class="row">
      <Button onclick={exportFile} disabled={empty}><Icon name={ok === 'export' ? 'check' : 'download'} size={18} />{B.export}</Button>
      <Button onclick={copyJson} disabled={empty}><Icon name={ok === 'copy' ? 'check' : 'copy'} size={18} />{B.copy}</Button>
      <Button onclick={() => fileEl.click()}><Icon name="file" size={18} />{B.pick}</Button>
      <input bind:this={fileEl} type="file" accept=".json,application/json" multiple class="sr-only" tabindex="-1" aria-hidden="true" onchange={onpick} />
    </div>
    <textarea
      class="paste" bind:this={pasteEl} bind:value={draft} placeholder={B.paste} aria-label={B.paste}
      autocomplete="off" autocapitalize="off" spellcheck="false" {onpaste}
    ></textarea>
    {#if empty}<p class="hint">{B.emptyHint}</p>{/if}
    <span class="sr-only" role="status">{ok === 'export' ? B.exported : ok === 'copy' ? B.copied : ''}</span>
  </div>
</section>

<style>
  section { padding: 14px 0; border-bottom: 1px solid var(--line); }
  h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; color: var(--ink-2); }
  .zone { position: relative; padding: 12px; margin: 0 -12px; border: 1px dashed transparent; border-radius: var(--radius-lg); }
  .zone.dragging { border-color: var(--ink); background: var(--accent-soft); }
  /* 놓을 곳 안내는 위에 겹쳐 띄운다(레이아웃을 밀지 않는다) */
  .over {
    position: absolute; inset: 0; z-index: 1; display: grid; place-items: center; padding: 12px; text-align: center; font-size: 14px;
    border-radius: inherit; background: color-mix(in srgb, var(--bg) 88%, transparent); pointer-events: none; overflow-wrap: anywhere;
  }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  .paste {
    display: block; width: 100%; min-height: 56px; margin-top: 10px; padding: 8px 10px; border: 1px solid var(--line-2);
    border-radius: var(--radius); background: var(--bg-2); resize: vertical; font-size: 16px;
  }
  .paste:focus-visible { border-color: var(--ink); }
  .hint { margin: 10px 0 0; font-size: 14px; color: var(--ink-2); overflow-wrap: anywhere; }
</style>
