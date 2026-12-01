// 지나가는 알림 전용 토스트(저장·삭제 같은 한 번의 일). 계속되는 문제는 토스트가 아니라 남아 있는 표시로 알린다.
export interface ToastAction { label: string; run: () => void }
export interface ToastItem { id: number; msg: string; action?: ToastAction }

const MAX = 3;
const MS = 3200;
const MS_ACTION = 7000; // 되돌리기 같은 단추가 있으면 누를 시간을 더 준다
const MS_AFTER_HOVER = 1500;

export const toasts: { list: ToastItem[] } = $state({ list: [] });

let seq = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function arm(id: number, ms: number) {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => dismissToast(id), ms));
}

export function toast(msg: string, opts: { action?: ToastAction; ms?: number } = {}): number {
  const id = ++seq;
  while (toasts.list.length >= MAX) dismissToast(toasts.list[0].id);
  toasts.list.push({ id, msg, action: opts.action });
  arm(id, opts.ms ?? (opts.action ? MS_ACTION : MS));
  return id;
}

export function dismissToast(id: number): void {
  clearTimeout(timers.get(id));
  timers.delete(id);
  const i = toasts.list.findIndex((t) => t.id === id);
  if (i >= 0) toasts.list.splice(i, 1);
}

/** 마우스·손가락이 올라와 있는 동안은 사라지지 않는다. */
export function holdToast(id: number): void {
  clearTimeout(timers.get(id));
}
export function releaseToast(id: number): void {
  if (toasts.list.some((t) => t.id === id)) arm(id, MS_AFTER_HOVER);
}
