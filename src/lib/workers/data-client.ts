// 워커 호출 창구. 워커를 처음 쓸 때 만들고, 만들지 못하거나 오류·무응답이면 같은 data-ops 를 메인에서 실행한다.
import type { SessionRecord } from '$lib/core';
import {
  validateMany, parseImportText, serializeExport, importFilesOps,
  type ParsedImport, type FilesImport, type WorkerRequest, type WorkerResponse,
} from './data-ops';

// 임계값. 워커 왕복은 구조화 복제(입력 복사 + 결과 복사)와 메시지 지연으로 수 ms 가 고정으로 든다.
// 100KB 텍스트(약 55건)는 메인에서 몇 ms 안에 끝나(측정은 보고 참조) 왕복보다 싸다.
// validate/export 도 기록 약 50건(약 90KB)을 같은 기준으로 잡는다.
export const SMALL_RECORDS = 50;
export const SMALL_TEXT_BYTES = 100 * 1024;
export const WORKER_TIMEOUT_MS = 30_000;

type Pending = { resolve(v: unknown): void; fallback(): void; timer: ReturnType<typeof setTimeout> };
let worker: Worker | null = null;
let disabled = false;
let seq = 0;
const pending = new Map<number, Pending>();

function failAll() {
  const all = [...pending.values()]; pending.clear();
  for (const p of all) { clearTimeout(p.timer); p.fallback(); }
}
function dropWorker() {
  disabled = true;
  try { worker?.terminate(); } catch { /* 무시 */ }
  worker = null;
  failAll();
}
function getWorker(): Worker | null {
  if (disabled) return null;
  if (worker) return worker;
  try {
    if (typeof Worker === 'undefined') { disabled = true; return null; }
    const w = new Worker(new URL('./data.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const m = e.data, p = pending.get(m.id);
      if (!p) return; // 타임아웃으로 이미 폴백한 요청
      pending.delete(m.id); clearTimeout(p.timer);
      if (m.ok) p.resolve(m.result); else p.fallback();
    };
    w.onerror = () => dropWorker();
    w.onmessageerror = () => dropWorker();
    worker = w;
    return w;
  } catch { disabled = true; return null; }
}

type Body = WorkerRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never;
function call<T>(req: Body, local: () => T | Promise<T>): Promise<T> {
  const w = getWorker();
  if (!w) return Promise.resolve().then(local);
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    const fallback = () => { Promise.resolve().then(local).then(resolve, reject); };
    const timer = setTimeout(() => { if (pending.delete(id)) fallback(); }, WORKER_TIMEOUT_MS);
    pending.set(id, { resolve: resolve as (v: unknown) => void, fallback, timer });
    try { w.postMessage({ ...req, id }); }
    catch { pending.delete(id); clearTimeout(timer); fallback(); } // 복제 불가 등
  });
}

export function validateInWorker(raw: unknown[]): Promise<SessionRecord[]> {
  if (raw.length <= SMALL_RECORDS) return Promise.resolve(validateMany(raw));
  return call({ op: 'validate', raw }, () => validateMany(raw));
}

export function importFilesInWorker(files: File[], haveIds: ReadonlySet<string>): Promise<FilesImport> {
  const total = files.reduce((n, f) => n + f.size, 0);
  const local = () => importFilesOps(files, haveIds);
  if (total <= SMALL_TEXT_BYTES) return local();
  return call({ op: 'importFiles', files, haveIds: [...haveIds] }, local);
}

export function importTextInWorker(text: string, haveIds: ReadonlySet<string>): Promise<ParsedImport | null> {
  if (text.length <= SMALL_TEXT_BYTES) return Promise.resolve(parseImportText(text, haveIds));
  return call({ op: 'importText', text, haveIds: [...haveIds] }, () => parseImportText(text, haveIds));
}

export function exportInWorker(sessions: SessionRecord[]): Promise<string> {
  if (sessions.length <= SMALL_RECORDS) return Promise.resolve(serializeExport(sessions));
  return call({ op: 'export', sessions }, () => serializeExport(sessions));
}

/** 테스트용: 워커 상태 초기화. */
export function _resetWorkerForTests(): void {
  try { worker?.terminate(); } catch { /* 무시 */ }
  worker = null; disabled = false; failAll();
}
