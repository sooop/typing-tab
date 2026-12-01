import { describe, expect, it } from 'vitest';
import { MAX_IMPORT_BYTES, importFilesOps, parseImportText, serializeExport, validateMany, handleRequest } from '$lib/workers/data-ops';
import { rawRecord, recs, rec } from './store-fixtures';

const none = new Set<string>();

describe('validateMany', () => {
  it('무효를 걸러내고 ts 내림차순으로 정렬한다', () => {
    const r = validateMany([rawRecord(1), { id: 'x' }, null, rawRecord(3), rawRecord(2)]);
    expect(r.map((s) => s.id)).toEqual(['s3', 's2', 's1']);
  });
  it('빈 입력', () => expect(validateMany([])).toEqual([]));
  it('orient 를 보존한다', () => {
    expect(validateMany([rawRecord(1, false, { orient: 'portrait' })])[0].orient).toBe('portrait');
  });
});

describe('parseImportText', () => {
  it('배열 형태', () => {
    const r = parseImportText(JSON.stringify(recs(3)), none)!;
    expect(r).toMatchObject({ add: 3, dup: 0, bad: 0 });
    expect(r.fresh).toHaveLength(3);
  });
  it('객체 형태 {sessions}', () => {
    const r = parseImportText(JSON.stringify({ app: 'typing-practice', version: 1, sessions: recs(2) }), none)!;
    expect(r.add).toBe(2);
  });
  it('이미 있는 id 와 같은 파일 안 중복은 dup, 검증 실패는 bad', () => {
    const arr = [...recs(3), rawRecord(1), { id: 'zzz' }, 'str', null];
    const r = parseImportText(JSON.stringify(arr), new Set(['s0']))!;
    expect(r).toMatchObject({ add: 2, dup: 2, bad: 3 });
    expect(r.fresh.map((s) => s.id)).toEqual(['s1', 's2']);
  });
  it('빈 배열은 null 이 아니라 0건', () => {
    expect(parseImportText('[]', none)).toMatchObject({ add: 0, dup: 0, bad: 0 });
  });
  it('빈 문자열, JSON 아님, 기록 배열 없음은 null', () => {
    expect(parseImportText('', none)).toBeNull();
    expect(parseImportText('not json', none)).toBeNull();
    expect(parseImportText('{"a":1}', none)).toBeNull();
    expect(parseImportText('{"sessions":3}', none)).toBeNull();
    expect(parseImportText('null', none)).toBeNull();
    expect(parseImportText('5', none)).toBeNull();
  });
  it('큰 입력(5000건)', () => {
    const r = parseImportText(JSON.stringify(recs(5000, true)), none)!;
    expect(r.add).toBe(5000);
  });
});

describe('serializeExport', () => {
  it('원본 payload 형태(들여쓰기 1)', () => {
    const t = serializeExport([rec(1)], '2026-01-01T00:00:00.000Z');
    const o = JSON.parse(t);
    expect(Object.keys(o)).toEqual(['app', 'version', 'exportedAt', 'sessions']);
    expect(o).toMatchObject({ app: 'typing-practice', version: 1, exportedAt: '2026-01-01T00:00:00.000Z' });
    expect(t).toBe(JSON.stringify(o, null, 1));
  });
  it('내보낸 것을 다시 가져오면 같다', () => {
    const src = validateMany(recs(5, true));
    const r = parseImportText(serializeExport(src), none)!;
    expect(r.fresh.sort((a, b) => b.ts - a.ts)).toEqual(src);
  });
  it('빈 목록도 payload 를 만든다', () => expect(JSON.parse(serializeExport([])).sessions).toEqual([]));
});

describe('importFilesOps', () => {
  const file = (text: string, size = text.length) => ({ size, text: async () => text });
  it('파일 상한 초과, 읽기 실패, JSON 아님은 failed, 파일 간 중복은 dup', async () => {
    const a = JSON.stringify(recs(3));
    const r = await importFilesOps([
      file(a), file(a), file('x', MAX_IMPORT_BYTES + 1),
      { size: 1, text: async () => { throw new Error('io'); } }, file('nope'),
      file(JSON.stringify({ sessions: [rawRecord(9), { bad: 1 }] })),
    ], new Set());
    expect(r).toMatchObject({ add: 4, dup: 3, bad: 1, failed: 3 });
  });
  it('상한 정확히 20MB 는 허용', async () => {
    const r = await importFilesOps([file('[]', MAX_IMPORT_BYTES)], none);
    expect(r.failed).toBe(0);
  });
});

describe('handleRequest', () => {
  it('op 별 응답과 오류', async () => {
    expect(await handleRequest({ id: 1, op: 'validate', raw: [rawRecord(1)] })).toMatchObject({ id: 1, ok: true });
    const t = await handleRequest({ id: 2, op: 'importText', text: '[]', haveIds: [] });
    expect(t).toMatchObject({ id: 2, ok: true, result: { add: 0 } });
    expect(await handleRequest({ id: 3, op: 'zzz' } as any)).toMatchObject({ id: 3, ok: false });
  });
});
