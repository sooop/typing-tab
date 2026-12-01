<script lang="ts">
  import { tick } from 'svelte';
  import { flip } from 'svelte/animate';
  import IconButton from '$lib/components/IconButton.svelte';
  import Button from '$lib/components/Button.svelte';
  import { DEVICES, type SessionRecord } from '$lib/core';
  import { sessions, removeSessions, addSessions } from '$lib/store/sessions.svelte';
  import { fmtDate, fmtPct, fmtSpeed, speedUnit } from '$lib/format';
  import { toast } from '$lib/ui/toast.svelte';
  import { insertFx, removeFx, flipFx, LIST_FX_MAX } from '$lib/motion/motion.svelte';
  import { DRAWER } from '$lib/copy/drawer';
  import { C } from '$lib/copy/common';
  import { neighborId } from './logic';
  import { rowFx } from './fx';

  const H = DRAWER.history;
  const PAGE = 30;
  /** 열 때마다 새로 그리므로 30건으로 돌아간다 */
  let shown = $state(PAGE);
  const rows = $derived(sessions.list.slice(0, shown));
  const rest = $derived(Math.max(0, sessions.list.length - shown));
  let root: HTMLElement;
  let emptyEl = $state<HTMLElement>();

  const delBtn = (id: string) => root?.querySelector<HTMLElement>(`[data-del="${CSS.escape(id)}"]`) ?? null;

  // 연출: 돌아온 행·가져온 행에만 삽입, 행 삭제 단추로 지운 행에만 삭제. 그 밖의 변화(더 보기, 창 밖으로 밀림, 전체 삭제)는 연출 없이 바뀐다.
  const NONE = { duration: 0 };
  const rowIn = (n: Element, p: { id: string }) => (rowFx.freshIn(p.id) ? insertFx(n, { collapse: true }) : NONE);
  const rowOut = (n: Element, p: { id: string }) => (rowFx.removing(p.id) ? removeFx(n, { collapse: true }) : NONE);

  async function remove(s: SessionRecord) {
    const near = neighborId(rows.map((r) => r.id), s.id);
    rowFx.markRemoving([s.id]);
    const removed = await removeSessions([s.id]);
    if (!removed.length) return;
    toast(H.deleted, { action: { label: C.undo, run: () => void undo(removed) } });
    // 지운 단추가 사라지므로 이웃 행으로 포커스를 옮긴다(body 로 떨어지지 않게)
    await tick();
    const a = document.activeElement;
    if (a && a !== document.body && !a.closest('[inert]')) return; // 포커스가 이미 다른 곳에 있으면 건드리지 않는다
    const target = (near && delBtn(near)) || emptyEl || root?.closest<HTMLElement>('[role="dialog"]');
    target?.focus({ preventScroll: true });
  }

  async function undo(removed: SessionRecord[]) {
    rowFx.markFresh(removed.map((r) => r.id));
    await addSessions(removed);
    await tick();
    delBtn(removed[0].id)?.focus();
  }

  async function more() {
    const at = shown;
    shown += PAGE;
    await tick();
    // 더 보기 단추는 남은 것이 없으면 사라진다. 새로 보인 첫 행으로 포커스를 옮겨 이어서 읽게 한다.
    const first = sessions.list[at];
    if (first) delBtn(first.id)?.focus();
  }

  const sub = (s: SessionRecord) =>
    [fmtDate(s.ts), H.lang[s.lang], H.sentences(s.sentences), DEVICES[s.device]?.name ?? s.device].join(' · ');
</script>

<section bind:this={root} aria-labelledby="hist-h">
  <div class="head">
    <h3 id="hist-h">{H.heading}</h3>
    {#if sessions.list.length}<span class="count tnum">{H.count(sessions.list.length)}</span>{/if}
  </div>
  <ul class="hist">
    {#each rows as s (s.id)}
      <li
        data-id={s.id} animate:flip={flipFx(rows.length > LIST_FX_MAX)} in:rowIn={{ id: s.id }} out:rowOut={{ id: s.id }}
        onoutrostart={(e) => { (e.currentTarget as HTMLElement).inert = true; }}
      >
        <div class="t">
          <span class="main tnum">{fmtSpeed(s.speed)} {speedUnit(s.lang)} · {fmtPct(s.accuracy)}</span>
          <small class="tnum">{sub(s)}</small>
        </div>
        <span class="del"><IconButton icon="trash" label={H.deleteLabel(fmtDate(s.ts))} data-del={s.id} onclick={() => remove(s)} /></span>
      </li>
    {/each}
  </ul>
  {#if !sessions.list.length}
    <p class="empty" tabindex="-1" data-empty bind:this={emptyEl}>{sessions.ready ? H.empty : H.loading}</p>
  {/if}
  {#if rest}
    <div class="more"><Button onclick={more}>{H.more(rest)}</Button></div>
  {/if}
</section>

<style>
  section { padding: 14px 0; border-bottom: 1px solid var(--line); }
  .head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
  h3 { margin: 0; font-size: 14px; font-weight: 600; color: var(--ink-2); }
  .count { font-size: 13px; color: var(--ink-2); }
  .hist { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--line); }
  li:last-child { border-bottom: 0; }
  .t { flex: 1; min-width: 0; font-size: 14px; }
  .main, small { display: block; overflow-wrap: anywhere; }
  small { color: var(--ink-2); font-size: 12px; }
  .del { flex: none; display: inline-flex; }
  /* 삭제 단추: 평소 중립색, 호버에서 위험색. 호버에 기대지 않으므로 터치에서도 항상 보인다. */
  .del :global(.icon-btn) { color: var(--ink-2); }
  .del :global(.icon-btn:hover:not(:disabled)) { color: var(--danger); }
  .empty { margin: 0; padding: 4px 0; color: var(--ink-2); font-size: 14px; overflow-wrap: anywhere; }
  .more { margin-top: 10px; }
</style>
