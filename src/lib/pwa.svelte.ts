import { registerSW } from 'virtual:pwa-register';

/** UI 가 읽는 서비스 워커 상태. 새 버전은 사용자가 누를 때만 적용한다. */
export const pwa = $state({ needRefresh: false, offlineReady: false });

let updateSW: ((reload?: boolean) => Promise<void>) | undefined;
let started = false;

const HOUR = 60 * 60 * 1000;

export function initPwa(): void {
  if (started || import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  started = true;
  updateSW = registerSW({
    onNeedRefresh() { pwa.needRefresh = true; },
    onOfflineReady() { pwa.offlineReady = true; },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      setInterval(check, HOUR);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });
}

/** 대기 중인 새 버전을 적용하고 새로 고친다. */
export function applyUpdate(): void {
  void updateSW?.(true);
}
