import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { rawRecord, rec, recs, mockLocalStorage } from './store-fixtures';

type Mod = typeof import('$lib/store/sessions.svelte');
type DbMod = typeof import('$lib/store/db');
let S: Mod, D: DbMod, ls: ReturnType<typeof mockLocalStorage>;

async function load(opts: { ls?: boolean } = { ls: true }) {
  vi.resetModules();
  ls = mockLocalStorage();
  vi.stubGlobal('indexedDB', undefined);
  if (opts.ls) vi.stubGlobal('localStorage', ls); else vi.stubGlobal('localStorage', undefined);
  S = await import('$lib/store/sessions.svelte');
  D = await import('$lib/store/db');
}
afterEach(() => vi.unstubAllGlobals());
const ids = () => S.sessions.list.map((s) => s.id);
const stored = () => JSON.parse(ls.data.get('tp.sessions.v1')!).map((r: any) => r.id).sort();

describe('저장소: localStorage 폴백', () => {
  beforeEach(() => load());
  it('IndexedDB 가 없으면 ls 모드, 기존 기록(원시 JSON)을 읽는다', async () => {
    ls.data.set('tp.sessions.v1', JSON.stringify([rawRecord(1), { id: 'bad' }, rawRecord(2)]));
    await S.initSessions();
    expect(S.sessions.ready).toBe(true);
    expect(S.sessions.storage).toBe('ls');
    expect(ids()).toEqual(['s2', 's1']);
  });
  it('추가하면 ls 에 쓰이고 목록은 새 배열로 바뀐다', async () => {
    await S.initSessions();
    const before = S.sessions.list;
    expect(await S.addSessions([rec(1), rec(2)])).toEqual({ dropped: 0, saved: true });
    expect(S.sessions.list).not.toBe(before);
    expect(stored()).toHaveLength(2);
    expect(S.sessions.saveFailed).toBe(false);
  });
  it('같은 id 를 다시 추가해도 한 건', async () => {
    await S.initSessions();
    await S.addSessions([rec(1)]); await S.addSessions([rec(1)]);
    expect(S.sessions.list).toHaveLength(1);
  });
  it('removeSessions 는 지운 레코드를 돌려주고, addSessions 로 되돌릴 수 있다', async () => {
    await S.initSessions();
    await S.addSessions([rec(1), rec(2), rec(3)]);
    const gone = await S.removeSessions(['s2', 'nope']);
    expect(gone.map((r) => r.id)).toEqual(['s2']);
    expect(ids()).toEqual(['s3', 's1']);
    expect(stored()).toEqual(['s1', 's3']);
    await S.addSessions(gone);
    expect(ids()).toEqual(['s3', 's2', 's1']);
  });
  it('clearSessions', async () => {
    await S.initSessions(); await S.addSessions([rec(1)]);
    await S.clearSessions();
    expect(S.sessions.list).toEqual([]);
    expect(stored()).toEqual([]);
  });
  it('1000건 초과분은 오래된 순으로 정리하고 dropped 로 알린다', async () => {
    await S.initSessions();
    await S.addSessions(recs(1000) as any);
    const r = await S.addSessions([rec(5000), rec(5001)]);
    expect(r).toEqual({ dropped: 2, saved: true });
    expect(S.sessions.list).toHaveLength(1000);
    expect(S.sessions.list[0].id).toBe('s5001');
    expect(ids().some((i) => i === 's0' || i === 's1')).toBe(false);
    expect(stored()).toHaveLength(1000);
  });
  it('정리 대상보다 오래된 새 기록은 저장하지 않는다', async () => {
    await S.initSessions();
    await S.addSessions(recs(1000) as any);
    const r = await S.addSessions([rec(-5)]);
    expect(r.dropped).toBe(1);
    expect(ids()).not.toContain('s-5');
    expect(stored()).not.toContain('s-5');
  });
  it('저장 실패: saved=false, kind=quota, 목록에는 남고 재시도로 복구', async () => {
    await S.initSessions();
    ls.failSet = true;
    const r = await S.addSessions([rec(1)]);
    expect(r.saved).toBe(false);
    expect(S.sessions.saveFailed).toBe(true);
    expect(S.sessions.saveFailKind).toBe('quota');
    expect(S.sessions.storage).toBe('mem'); // 원본 동작: 쓰기 실패 시 메모리로 내려간다
    expect(ids()).toEqual(['s1']);
    expect(await S.retrySave()).toBe(false); // 아직 용량 부족
    expect(S.sessions.saveFailed).toBe(true);
    ls.failSet = false;
    expect(await S.retrySave()).toBe(true);
    expect(S.sessions.saveFailed).toBe(false);
    expect(S.sessions.saveFailKind).toBeNull();
    expect(S.sessions.storage).toBe('ls');
    expect(stored()).toEqual(['s1']);
  });
  it('저장 실패 중에는 reload 가 목록을 덮어쓰지 않는다', async () => {
    await S.initSessions();
    ls.failSet = true; await S.addSessions([rec(1)]); ls.failSet = false;
    await S.reloadSessions();
    expect(ids()).toEqual(['s1']);
  });
  it('다음 저장 성공 때 saveFailed 가 꺼진다', async () => {
    await S.initSessions();
    ls.failSet = true; ls.failName = 'SecurityError';
    await S.addSessions([rec(1)]);
    expect(S.sessions.saveFailKind).toBe('unavailable');
    ls.failSet = false;
    await S.retrySave();
    expect((await S.addSessions([rec(2)])).saved).toBe(true);
    expect(S.sessions.saveFailed).toBe(false);
  });
  it('오류 분류', () => {
    expect(S.classifyError(new Error('x'))).toBe('other');
    expect(S.classifyError(null)).toBe('other');
    expect(S.classifyError(new DOMException('', 'QuotaExceededError'))).toBe('quota');
  });
  it('reloadSessions 는 바뀐 게 있을 때만 list 를 바꾼다', async () => {
    await S.initSessions(); await S.addSessions([rec(1)]);
    const l = S.sessions.list;
    await S.reloadSessions();
    expect(S.sessions.list).toBe(l);
    ls.data.set('tp.sessions.v1', JSON.stringify([rawRecord(1), rawRecord(2)])); // 다른 창이 추가
    await S.reloadSessions();
    expect(ids()).toEqual(['s2', 's1']);
  });
  it('exportJson 은 빈 목록도 payload 를 만든다', async () => {
    await S.initSessions();
    expect(JSON.parse(await S.exportJson())).toMatchObject({ app: 'typing-practice', version: 1, sessions: [] });
  });
});

describe('저장소: 메모리 폴백', () => {
  beforeEach(() => load({ ls: false }));
  it('localStorage 도 없으면 mem 모드. 동작은 하지만 저장 안 됨으로 알린다', async () => {
    await S.initSessions();
    expect(S.sessions.storage).toBe('mem');
    const r = await S.addSessions([rec(1)]);
    expect(S.sessions.list).toHaveLength(1);
    expect(r.saved).toBe(false);
    expect(S.sessions.saveFailKind).toBe('unavailable');
    expect(await S.retrySave()).toBe(false);
  });
  it('db 계층: mem 모드에서 쓰고 읽고 지운다', async () => {
    const db = D.createDb(); await db.init();
    expect(db.mode).toBe('mem');
    await db.putMany([rec(1), rec(2)]); expect(await db.all()).toHaveLength(2);
    await db.remove(['s1']); expect(((await db.all()) as any[]).map((r) => r.id)).toEqual(['s2']);
  });
  it('localStorage 접근이 던지면 mem', async () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } });
    const db = D.createDb(); await db.init(); expect(db.mode).toBe('mem');
  });
});

describe('가져오기', () => {
  beforeEach(() => load());
  it('원본이 만든 배열 형태, 객체 형태 JSON', async () => {
    await S.initSessions();
    const arr = await S.importText(JSON.stringify([rawRecord(1), rawRecord(2)]));
    expect(arr).toEqual({ add: 2, dup: 0, bad: 0, failed: 0, notFound: false, dropped: 0, saved: true });
    const obj = await S.importText(JSON.stringify({ app: 'typing-practice', version: 1, exportedAt: 'x', sessions: [rawRecord(2), rawRecord(3), { id: 'bad' }] }));
    expect(obj).toMatchObject({ add: 1, dup: 1, bad: 1 });
    expect(ids()).toEqual(['s3', 's2', 's1']);
  });
  it('기록이 아닌 JSON 은 notFound', async () => {
    await S.initSessions();
    expect(await S.importText('hello')).toMatchObject({ notFound: true, add: 0 });
    expect(await S.importText('{"x":1}')).toMatchObject({ notFound: true });
  });
  it('내보낸 파일을 다시 가져오면 전부 중복', async () => {
    await S.initSessions(); await S.addSessions([rec(1), rec(2)]);
    const text = await S.exportJson();
    expect(await S.importText(text)).toMatchObject({ add: 0, dup: 2 });
  });
  it('importFiles: 여러 파일 집계(failed 포함)', async () => {
    await S.initSessions();
    const f1 = new File([JSON.stringify([rawRecord(1), rawRecord(2)])], 'a.json');
    const f2 = new File([JSON.stringify({ sessions: [rawRecord(2), rawRecord(3)] })], 'b.json');
    const f3 = new File(['junk'], 'c.json');
    expect(await S.importFiles([f1, f2, f3])).toMatchObject({ add: 3, dup: 1, bad: 0, failed: 1, notFound: false, saved: true });
    expect(S.sessions.list).toHaveLength(3);
  });
  it('가져오기 중 저장 실패는 saved=false 로 나타난다', async () => {
    await S.initSessions(); ls.failSet = true;
    const r = await S.importText(JSON.stringify([rawRecord(1)]));
    expect(r).toMatchObject({ add: 1, saved: false });
    expect(S.sessions.saveFailed).toBe(true);
  });
  it('가져오기로 1000건을 넘으면 dropped', async () => {
    await S.initSessions();
    const r = await S.importText(JSON.stringify(recs(1003)));
    expect(r).toMatchObject({ add: 1003, dropped: 3 });
    expect(S.sessions.list).toHaveLength(1000);
  });
});
