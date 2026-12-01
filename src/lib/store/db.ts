// 기록 저장 계층: IndexedDB → localStorage → 메모리 3단 폴백. 원본(legacy/typings.html Store)의 선택 순서와 이름을 그대로 쓴다.
// 같은 출처에서 열면 이전 앱이 만든 DB('typing-practice' v1)와 localStorage 키를 그대로 읽는다.
// 저장이 실패하면 예외를 던진다. 삼키지 않는다(호출자가 성공으로 오인하지 않게).
import type { SessionRecord } from '$lib/core';

export type StorageMode = 'idb' | 'ls' | 'mem';

export const DB_NAME = 'typing-practice';
export const STORE_NAME = 'sessions';
export const LS_KEY = 'tp.sessions.v1';
export const OPEN_TIMEOUT_MS = 3000;

export interface Db {
  readonly mode: StorageMode;
  init(): Promise<void>;
  /** 원시 레코드. 검증은 하지 않는다. */
  all(): Promise<unknown[]>;
  putMany(recs: SessionRecord[]): Promise<void>;
  remove(ids: string[]): Promise<void>;
}

const wrap = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export function createDb(): Db {
  let mode: StorageMode = 'mem';
  let idb: IDBDatabase | null = null;
  const mem = new Map<string, unknown>();

  const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k: string, v: string): boolean => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  const lsRead = (): any[] => { try { const a = JSON.parse(lsGet(LS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  // 원본은 실패를 Error('ls') 로 뭉갰지만, 원인(Quota 등)을 알릴 수 있게 실제 오류를 던진다.
  function lsWrite(a: unknown[]): void { localStorage.setItem(LS_KEY, JSON.stringify(a)); }

  async function init(): Promise<void> {
    if (idb) { try { idb.close(); } catch { /* 이미 닫힘 */ } idb = null; }
    try {
      if (!globalThis.indexedDB) throw new Error('none');
      idb = await new Promise<IDBDatabase>((res, rej) => {
        const timer = setTimeout(() => rej(new Error('timeout')), OPEN_TIMEOUT_MS);
        const r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
        r.onsuccess = () => { clearTimeout(timer); res(r.result); };
        r.onerror = () => { clearTimeout(timer); rej(r.error); };
        r.onblocked = () => { clearTimeout(timer); rej(new Error('blocked')); };
      });
      mode = 'idb';
      return;
    } catch { idb = null; }
    try { lsGet(LS_KEY); mode = lsSet('tp.probe', '1') ? 'ls' : 'mem'; } catch { mode = 'mem'; }
  }

  async function all(): Promise<unknown[]> {
    if (mode === 'idb') return wrap(idb!.transaction(STORE_NAME).objectStore(STORE_NAME).getAll());
    if (mode === 'ls') return lsRead();
    return [...mem.values()];
  }

  async function putMany(recs: SessionRecord[]): Promise<void> {
    if (mode === 'idb') {
      await new Promise<void>((res, rej) => {
        const tx = idb!.transaction(STORE_NAME, 'readwrite'), st = tx.objectStore(STORE_NAME);
        recs.forEach((r) => st.put(r));
        tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
      });
    } else if (mode === 'ls') {
      const m = new Map<string, unknown>(lsRead().map((r) => [r.id, r]));
      recs.forEach((r) => m.set(r.id, r));
      try { lsWrite([...m.values()]); }
      catch (e) { recs.forEach((r) => mem.set(r.id, r)); mode = 'mem'; throw e; } // 원본 동작: 메모리로 내려가되 예외는 알린다
    } else recs.forEach((r) => mem.set(r.id, r));
  }

  async function remove(ids: string[]): Promise<void> {
    if (mode === 'idb') {
      await new Promise<void>((res, rej) => {
        const tx = idb!.transaction(STORE_NAME, 'readwrite');
        ids.forEach((i) => tx.objectStore(STORE_NAME).delete(i));
        tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
      });
    } else if (mode === 'ls') {
      const set = new Set(ids); lsWrite(lsRead().filter((r) => !set.has(r.id)));
    } else ids.forEach((i) => mem.delete(i));
  }

  return { get mode() { return mode; }, init, all, putMany, remove };
}

/** 앱 전역 인스턴스. */
export const db: Db = createDb();
