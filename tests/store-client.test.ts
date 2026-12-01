import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from '$lib/workers/data-ops';
import * as client from '$lib/workers/data-client';
import { recs, rec } from './store-fixtures';

// node 에는 Worker 가 없으므로 모의한다.
class FakeWorker {
  static mode: 'ok' | 'silent' | 'error' | 'ctor' = 'ok';
  static created = 0;
  onmessage: ((e: any) => void) | null = null; onerror: (() => void) | null = null; onmessageerror: (() => void) | null = null;
  constructor() { if (FakeWorker.mode === 'ctor') throw new Error('no worker'); FakeWorker.created++; }
  postMessage(m: any) {
    if (FakeWorker.mode === 'silent') return;
    if (FakeWorker.mode === 'error') { queueMicrotask(() => this.onerror?.()); return; }
    void handleRequest(m).then((r) => this.onmessage?.({ data: r }));
  }
  terminate() {}
}

beforeEach(() => { client._resetWorkerForTests(); FakeWorker.mode = 'ok'; FakeWorker.created = 0; vi.stubGlobal('Worker', FakeWorker); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('data-client', () => {
  it('작은 입력은 워커를 만들지 않고 메인에서 처리', async () => {
    expect(await client.validateInWorker(recs(client.SMALL_RECORDS))).toHaveLength(client.SMALL_RECORDS);
    expect((await client.importTextInWorker('[]', new Set()))!.add).toBe(0);
    expect(FakeWorker.created).toBe(0);
  });
  it('큰 입력은 워커로 보내고 lazy 로 한 번만 만든다', async () => {
    const big = recs(client.SMALL_RECORDS + 1);
    expect(await client.validateInWorker(big)).toHaveLength(big.length);
    const t = JSON.stringify(recs(300, true));
    expect(t.length).toBeGreaterThan(client.SMALL_TEXT_BYTES);
    expect((await client.importTextInWorker(t, new Set()))!.add).toBe(300);
    expect(JSON.parse(await client.exportInWorker(big.map((_, i) => rec(i)))).sessions).toHaveLength(51);
    expect(FakeWorker.created).toBe(1);
  });
  it('importFiles: 큰 파일은 워커', async () => {
    const f = new File([JSON.stringify(recs(300, true))], 'a.json');
    const r = await client.importFilesInWorker([f], new Set());
    expect(r.add).toBe(300);
    expect(FakeWorker.created).toBe(1);
  });
  it('워커 생성 실패면 메인 폴백', async () => {
    FakeWorker.mode = 'ctor';
    expect(await client.validateInWorker(recs(100))).toHaveLength(100);
  });
  it('워커 오류면 메인 폴백(대기 중 요청도 해결)', async () => {
    FakeWorker.mode = 'error';
    expect(await client.validateInWorker(recs(100))).toHaveLength(100);
    expect(await client.validateInWorker(recs(100))).toHaveLength(100); // 이후엔 워커 없이
  });
  it('30초 응답 없으면 메인 폴백', async () => {
    vi.useFakeTimers();
    FakeWorker.mode = 'silent';
    const p = client.validateInWorker(recs(100));
    await vi.advanceTimersByTimeAsync(client.WORKER_TIMEOUT_MS + 1);
    expect(await p).toHaveLength(100);
  });
});
