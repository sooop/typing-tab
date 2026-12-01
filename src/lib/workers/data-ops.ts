// 워커와 메인 스레드가 같이 쓰는 순수 함수. DOM 에 의존하지 않는다(node 에서 테스트).
import { validateSession, type SessionRecord } from '$lib/core';

/** 가져오기 파일 한 개의 상한(원본과 같다). */
export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

export const validateMany = (raw: unknown[]): SessionRecord[] =>
  raw.map((x) => validateSession(x)).filter((x): x is SessionRecord => !!x).sort((a, b) => b.ts - a.ts);

export interface ParsedImport { fresh: SessionRecord[]; add: number; dup: number; bad: number }

/** 원본 mergeText 의 분류 부분. 저장은 하지 않는다. JSON 이 아니거나 기록 배열을 못 찾으면 null. */
export function parseImportText(text: string, haveIds: ReadonlySet<string>): ParsedImport | null {
  let o: any; try { o = JSON.parse(text); } catch { return null; }
  const arr: unknown[] | null = Array.isArray(o) ? o : o && Array.isArray(o.sessions) ? o.sessions : null;
  if (!arr) return null;
  const fresh: SessionRecord[] = [], seen = new Set<string>();
  let dup = 0, bad = 0;
  for (const x of arr) {
    const v = validateSession(x);
    if (!v) { bad++; continue; }
    if (haveIds.has(v.id) || seen.has(v.id)) { dup++; continue; }
    seen.add(v.id); fresh.push(v);
  }
  return { fresh, add: fresh.length, dup, bad };
}

export const serializeExport = (sessions: readonly SessionRecord[], exportedAt: string = new Date().toISOString()): string =>
  JSON.stringify({ app: 'typing-practice', version: 1, exportedAt, sessions }, null, 1);

export interface FileLike { size: number; text(): Promise<string> }
export interface FilesImport { fresh: SessionRecord[]; add: number; dup: number; bad: number; failed: number }

/** 원본 importFiles 루프. 앞 파일에서 받은 id 는 뒤 파일에서 중복으로 센다(원본은 파일마다 저장 후 다음 파일을 봤다). */
export async function importFilesOps(files: readonly FileLike[], haveIds: ReadonlySet<string>): Promise<FilesImport> {
  const have = new Set(haveIds), fresh: SessionRecord[] = [];
  let dup = 0, bad = 0, failed = 0;
  for (const f of files) {
    if (f.size > MAX_IMPORT_BYTES) { failed++; continue; }
    let text: string; try { text = await f.text(); } catch { failed++; continue; }
    const r = parseImportText(text, have);
    if (!r) { failed++; continue; }
    for (const s of r.fresh) { have.add(s.id); fresh.push(s); }
    dup += r.dup; bad += r.bad;
  }
  return { fresh, add: fresh.length, dup, bad, failed };
}

// ---------- 워커 메시지 ----------
export type WorkerRequest =
  | { id: number; op: 'validate'; raw: unknown[] }
  | { id: number; op: 'importFiles'; files: FileLike[]; haveIds: string[] }
  | { id: number; op: 'importText'; text: string; haveIds: string[] }
  | { id: number; op: 'export'; sessions: SessionRecord[] };
export type WorkerResponse = { id: number; ok: true; result: unknown } | { id: number; ok: false; error: string };

export async function handleRequest(req: WorkerRequest): Promise<WorkerResponse> {
  try {
    switch (req.op) {
      case 'validate': return { id: req.id, ok: true, result: validateMany(req.raw) };
      case 'importFiles': return { id: req.id, ok: true, result: await importFilesOps(req.files, new Set(req.haveIds)) };
      case 'importText': return { id: req.id, ok: true, result: parseImportText(req.text, new Set(req.haveIds)) };
      case 'export': return { id: req.id, ok: true, result: serializeExport(req.sessions) };
      default: throw new Error('unknown op');
    }
  } catch (e) {
    return { id: (req as { id: number }).id, ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
