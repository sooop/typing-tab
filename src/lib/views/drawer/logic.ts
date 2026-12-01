// 서랍의 순수 판정 함수(DOM·스토어에 의존하지 않는다. tests/drawer-logic.test.ts 에서 시험한다).

/** Tab 이 서랍 밖으로 나가지 않게 가장자리에서만 되돌린다.
 *  반환: 옮길 순번 / -1 은 포커스 가능한 요소가 없으니 서랍 자신에 머문다 / null 은 기본 동작에 맡긴다. */
export function trapTarget(count: number, active: number, shift: boolean): number | null {
  if (count <= 0) return -1;
  if (active < 0 || active >= count) return shift ? count - 1 : 0;
  if (!shift && active === count - 1) return 0;
  if (shift && active === 0) return count - 1;
  return null;
}

/** 바깥 클릭: 누른 지점과 뗀 지점이 둘 다 배경일 때만 닫는다(입력창에서 글자를 끌다 밖에서 놓아도 닫히지 않는다). */
export function createBackdropGuard() {
  let downOnBackdrop = false;
  return {
    down(onBackdrop: boolean) { downOnBackdrop = onBackdrop; },
    up(onBackdrop: boolean) { const ok = downOnBackdrop && onBackdrop; downOnBackdrop = false; return ok; },
    cancel() { downOnBackdrop = false; },
  };
}

/** 닫힐 때 연 요소로 포커스를 돌려줄지. 연 요소가 사라졌거나 그사이 포커스가 다른 곳으로 옮겨 갔으면 건드리지 않는다. */
export function shouldRestoreFocus(s: { openerAlive: boolean; focusNowhere: boolean; focusInsideClosed: boolean }): boolean {
  return s.openerAlive && (s.focusNowhere || s.focusInsideClosed);
}

/** 한글 조합 중의 키인가(Enter·Esc·방향키 처리의 첫 줄에서 거른다) */
export const isComposingKey = (e: { isComposing?: boolean; keyCode?: number }) => !!e.isComposing || e.keyCode === 229;

/** 포커스를 받을 수 있는 요소를 고르는 선택자. 롤링 tabindex 로 빠진 요소(-1)는 제외한다. */
export const FOCUSABLE = [
  'a[href]', 'button', 'input:not([type="hidden"])', 'select', 'textarea', '[tabindex]',
].map((s) => `${s}:not([disabled]):not([tabindex="-1"])`).join(',');

/** 내보내기 파일 이름: typing-practice-YYYYMMDD.json */
export function exportFilename(d: Date): string {
  const p2 = (v: number) => String(v).padStart(2, '0');
  return `typing-practice-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}.json`;
}

/** 지운 행 다음으로 포커스를 줄 이웃(아래 우선, 없으면 위). 없으면 null */
export function neighborId(ids: readonly string[], id: string): string | null {
  const i = ids.indexOf(id);
  if (i < 0) return null;
  return ids[i + 1] ?? ids[i - 1] ?? null;
}

/**
 * 목록 행의 삽입·삭제 연출을 어떤 변화에만 재생할지 정한다.
 * - 되돌리기로 돌아온 행, 가져오기로 새로 생긴 행(최대 IMPORT_FX_MAX 개)에만 삽입 연출
 * - 행 삭제 단추로 지운 행에만 삭제 연출. 더 보기·창 밖으로 밀려남·전체 삭제에는 재생하지 않는다.
 * 표시는 짧은 시간(FX_TTL)만 유효해서, 렌더되지 않은 행이 나중에 더 보기로 나타날 때 뒤늦게 재생되지 않는다.
 */
export const FX_TTL = 2000;
export const IMPORT_FX_MAX = 8;
/** 가져오기가 끝난 뒤에도 목록이 갱신되기까지 잠깐 창을 열어 둔다 */
const IMPORT_TAIL = 400;

export function createRowFx(now: () => number = () => performance.now()) {
  const fresh = new Map<string, number>();
  const gone = new Map<string, number>();
  let win: { before: ReadonlySet<string>; until: number; used: number } | null = null;
  const take = (m: Map<string, number>, id: string) => {
    const t = m.get(id);
    if (t === undefined) return false;
    m.delete(id);
    return now() - t <= FX_TTL;
  };
  return {
    markFresh(ids: Iterable<string>) { const t = now(); for (const id of ids) fresh.set(id, t); },
    markRemoving(ids: Iterable<string>) { const t = now(); for (const id of ids) gone.set(id, t); },
    /** 가져오기 시작: 이 시점에 있던 id 를 기억한다 */
    openImport(before: ReadonlySet<string>) { win = { before, until: Infinity, used: 0 }; },
    closeImport() { if (win) win.until = now() + IMPORT_TAIL; },
    /** 이 행이 나타날 때 삽입 연출을 재생하나(한 번 쓰면 소모) */
    freshIn(id: string): boolean {
      if (take(fresh, id)) return true;
      if (win && now() < win.until && !win.before.has(id) && win.used < IMPORT_FX_MAX) { win.used++; return true; }
      return false;
    },
    /** 이 행이 사라질 때 삭제 연출을 재생하나(한 번 쓰면 소모) */
    removing(id: string): boolean { return take(gone, id); },
  };
}

export const idsOf = (list: readonly { id: string }[]) => new Set(list.map((s) => s.id));

/**
 * 서랍 밖을 막는다(inert). 서랍 조상에는 걸지 않고 각 단계의 형제에 건다.
 * safe 선택자에 맞는 요소(토스트·툴팁)는 막지 않고, 그것을 품은 요소는 안으로 들어가 나머지만 막는다.
 * 반환: 직접 건 것만 푸는 함수.
 */
export function inertOutside(keep: readonly Element[], safe: string): () => void {
  const done: Element[] = [];
  const block = (el: Element) => {
    if ((el as HTMLElement).inert || el.matches('script,style,link,template')) return;
    (el as HTMLElement).inert = true;
    done.push(el);
  };
  const descend = (el: Element) => {
    for (const c of Array.from(el.children)) {
      if (c.matches(safe)) continue;
      if (c.querySelector(safe)) descend(c); else block(c);
    }
  };
  const first = keep[0];
  if (first) {
    for (let cur: Element = first; cur.parentElement && cur !== document.body; cur = cur.parentElement) {
      for (const s of Array.from(cur.parentElement.children)) {
        if (s === cur || keep.includes(s) || s.matches(safe)) continue;
        if (s.querySelector(safe)) descend(s); else block(s);
      }
    }
  }
  return () => { for (const el of done) (el as HTMLElement).inert = false; };
}
