import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb } from '$lib/store/db';
import { rawRecord, rec, mockLocalStorage } from './store-fixtures';

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()); vi.stubGlobal('localStorage', mockLocalStorage()); });

describe('db: IndexedDB', () => {
  it('원본과 같은 DB 이름, 스토어, keyPath', async () => {
    const db = createDb(); await db.init();
    expect(db.mode).toBe('idb');
    await db.putMany([rec(1)]);
    const open = indexedDB.open('typing-practice', 1);
    const d = await new Promise<IDBDatabase>((res) => { open.onsuccess = () => res(open.result); });
    expect(d.transaction('sessions').objectStore('sessions').keyPath).toBe('id');
    d.close();
  });
  it('쓰기, 읽기, 삭제', async () => {
    const db = createDb(); await db.init();
    await db.putMany([rec(1), rec(2)]);
    await db.putMany([rec(2)]);
    expect(await db.all()).toHaveLength(2);
    await db.remove(['s1']);
    expect(((await db.all()) as any[]).map((r) => r.id)).toEqual(['s2']);
  });
  it('이전 앱이 만든 DB 를 그대로 읽는다', async () => {
    const open = indexedDB.open('typing-practice', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('sessions', { keyPath: 'id' });
    const d = await new Promise<IDBDatabase>((res) => { open.onsuccess = () => res(open.result); });
    await new Promise<void>((res) => { const tx = d.transaction('sessions', 'readwrite'); tx.objectStore('sessions').put(rawRecord(7)); tx.oncomplete = () => res(); });
    d.close();
    const db = createDb(); await db.init();
    expect(((await db.all()) as any[])[0].id).toBe('s7');
  });
  it('열기 오류면 ls 로 폴백', async () => {
    vi.stubGlobal('indexedDB', { open() { throw new Error('denied'); } });
    const db = createDb(); await db.init();
    expect(db.mode).toBe('ls');
  });
  it('열기가 3초 안에 안 끝나면 ls 로 폴백', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('indexedDB', { open: () => ({}) });
    const db = createDb(); const p = db.init();
    await vi.advanceTimersByTimeAsync(3001); await p;
    expect(db.mode).toBe('ls');
    vi.useRealTimers();
  });
  it('쓰기 실패는 예외로 알린다', async () => {
    const db = createDb(); await db.init();
    await expect(db.putMany([{ id: { bad: 1 } } as any])).rejects.toBeTruthy();
  });
});
