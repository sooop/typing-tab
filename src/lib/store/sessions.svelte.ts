// 연습 기록 반응형 저장소(모듈 전역). 화면은 이 파일의 공개 API 만 쓴다. 화면에 보이는 문구는 여기서 만들지 않는다.
import type { SessionRecord } from '$lib/core';
import { db } from './db';
import { exportInWorker, importFilesInWorker, importTextInWorker, validateInWorker } from '$lib/workers/data-client';

export const MAX_SESSIONS = 1000;

export type SaveFailKind = 'quota' | 'unavailable' | 'other';
export type StorageKind = 'idb' | 'ls' | 'mem';
export interface ImportReport { add: number; dup: number; bad: number; failed: number; notFound: boolean; dropped: number; saved: boolean }

// list 는 항상 새 배열로 바꿔 끼운다(불변 갱신). 항목이 plain 객체여야 워커로 복제되므로 깊은 반응성은 쓰지 않는다.
let list = $state.raw<SessionRecord[]>([]);
let ready = $state(false);
let storage = $state<StorageKind>('mem');
let saveFailed = $state(false);
let saveFailKind = $state<SaveFailKind | null>(null);
/** 저장된 기록을 읽지 못했다(빈 목록과 구분하려고 따로 둔다). 다음 읽기에 성공하면 꺼진다. */
let loadFailed = $state(false);

export const sessions = {
  get list() { return list; },
  get ready() { return ready; },
  get storage() { return storage; },
  get saveFailed() { return saveFailed; },
  get saveFailKind() { return saveFailKind; },
  get loadFailed() { return loadFailed; },
};

// ---------- 내부 ----------
// 저장 작업을 한 줄로 세운다(동시에 읽고 쓰다 서로 덮어쓰는 것을 막는다).
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const p = chain.then(fn, fn);
  chain = p.catch(() => {});
  return p;
}

const QUOTA = new Set(['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED']);
const UNAVAILABLE = new Set(['SecurityError', 'InvalidStateError', 'NotFoundError', 'NotAllowedError', 'AbortError', 'UnknownError']);
export function classifyError(e: unknown): SaveFailKind {
  const name = e && typeof e === 'object' && 'name' in e ? String((e as { name: unknown }).name) : '';
  if (QUOTA.has(name)) return 'quota';
  if (UNAVAILABLE.has(name)) return 'unavailable';
  return 'other';
}

function markFailed(kind: SaveFailKind) { saveFailed = true; saveFailKind = kind; storage = db.mode; }
function markSaved() { saveFailed = false; saveFailKind = null; storage = db.mode; }

/** 기록을 저장한다. 저장소가 메모리뿐이면 다시 열면 사라지므로 실패로 본다(kind 'unavailable'). */
async function persist(recs: SessionRecord[]): Promise<boolean> {
  try {
    await db.putMany(recs);
  } catch (e) {
    markFailed(classifyError(e));
    return false;
  }
  if (db.mode === 'mem') { markFailed('unavailable'); return false; }
  markSaved();
  return true;
}

const byTsDesc = (a: SessionRecord, b: SessionRecord) => b.ts - a.ts;
const sameIds = (a: readonly SessionRecord[], b: readonly SessionRecord[]) =>
  a.length === b.length && a.every((s, i) => s.id === b[i].id);

async function readAll(): Promise<SessionRecord[]> {
  return (await validateInWorker(await db.all())).slice(0, MAX_SESSIONS);
}

// ---------- 공개 API ----------
let initP: Promise<void> | null = null;
export function initSessions(): Promise<void> {
  return (initP ??= serial(async () => {
    try { await db.init(); } catch { /* db.init 은 폴백하므로 보통 던지지 않는다 */ }
    storage = db.mode;
    try { list = await readAll(); loadFailed = false; } catch { list = []; loadFailed = true; }
    ready = true;
  }));
}

/** 창이 다시 보일 때. 읽어서 바뀐 게 있을 때만 list 를 갱신한다. 저장 안 된 기록이 있으면 덮어쓰지 않는다. */
export function reloadSessions(): Promise<void> {
  return serial(async () => {
    if (!ready || saveFailed) return;
    let next: SessionRecord[];
    try { next = await readAll(); } catch { return; }
    loadFailed = false;
    if (!sameIds(list, next)) list = next;
  });
}

/** 기록 읽기에 실패한 상태에서 다시 읽어 본다. 성공하면 true. */
export function retryLoad(): Promise<boolean> {
  return serial(async () => {
    try { await db.init(); } catch { /* 폴백 */ }
    storage = db.mode;
    try { list = await readAll(); loadFailed = false; return true; } catch { loadFailed = true; return false; }
  });
}

export function addSessions(recs: SessionRecord[]): Promise<{ dropped: number; saved: boolean }> {
  return serial(async () => {
    if (!recs.length) return { dropped: 0, saved: !saveFailed };
    const ids = new Set(recs.map((r) => r.id));
    let next = recs.concat(list.filter((s) => !ids.has(s.id))).sort(byTsDesc);
    let dropped = 0, old: SessionRecord[] = [];
    if (next.length > MAX_SESSIONS) { old = next.slice(MAX_SESSIONS); next = next.slice(0, MAX_SESSIONS); dropped = old.length; }
    list = next;
    let ok = true;
    if (old.length) {
      try { await db.remove(old.map((o) => o.id)); } catch (e) { markFailed(classifyError(e)); ok = false; }
    }
    // 정리 대상이 된 새 기록은 저장하지 않는다(원본은 저장해 두고 목록에서만 뺐다).
    const oldIds = new Set(old.map((o) => o.id));
    const toSave = recs.filter((r) => !oldIds.has(r.id));
    if (toSave.length) ok = (await persist(toSave)) && ok;
    else if (ok && db.mode === 'mem') ok = false;
    return { dropped, saved: ok };
  });
}

export function removeSessions(ids: string[]): Promise<SessionRecord[]> {
  return serial(async () => {
    const set = new Set(ids);
    const removed = list.filter((s) => set.has(s.id));
    if (!removed.length) return [];
    list = list.filter((s) => !set.has(s.id));
    try { await db.remove(removed.map((r) => r.id)); } catch (e) { markFailed(classifyError(e)); }
    return removed;
  });
}

export function clearSessions(): Promise<void> {
  return serial(async () => {
    const ids = list.map((s) => s.id);
    list = [];
    if (!ids.length) return;
    try { await db.remove(ids); } catch (e) { markFailed(classifyError(e)); }
  });
}

/** 저장 실패 상태에서 메모리에 남은 기록을 다시 저장해 본다. 저장소를 다시 열어 보고, 그래도 메모리뿐이면 false. */
export function retrySave(): Promise<boolean> {
  return serial(async () => {
    if (!saveFailed) return true;
    try { await db.init(); } catch { /* 폴백 */ }
    storage = db.mode;
    if (db.mode === 'mem') { markFailed('unavailable'); return false; }
    if (!list.length) { markSaved(); return true; }
    return persist(list);
  });
}

function toReport(r: { add: number; dup: number; bad: number; failed: number }, notFound: boolean, s: { dropped: number; saved: boolean }): ImportReport {
  return { add: r.add, dup: r.dup, bad: r.bad, failed: r.failed, notFound, dropped: s.dropped, saved: s.saved };
}
const haveIds = () => new Set(list.map((s) => s.id));

export async function importFiles(files: File[]): Promise<ImportReport> {
  const r = await importFilesInWorker(files, haveIds());
  const s = r.fresh.length ? await addSessions(r.fresh) : { dropped: 0, saved: true };
  return toReport(r, false, s);
}

export async function importText(text: string): Promise<ImportReport> {
  const r = await importTextInWorker(text, haveIds());
  if (!r) return toReport({ add: 0, dup: 0, bad: 0, failed: 0 }, true, { dropped: 0, saved: true });
  const s = r.fresh.length ? await addSessions(r.fresh) : { dropped: 0, saved: true };
  return toReport({ ...r, failed: 0 }, false, s);
}

/** 현재 list 를 내보내기 payload 문자열로 만든다. 빈 목록이어도 payload 를 만든다(안내는 화면이 한다). */
export function exportJson(): Promise<string> {
  return exportInWorker(list);
}

/** 테스트용: 모듈 상태 초기화. */
export function _resetForTests(): void {
  list = []; ready = false; storage = 'mem'; saveFailed = false; saveFailKind = null; loadFailed = false; initP = null; chain = Promise.resolve();
}
