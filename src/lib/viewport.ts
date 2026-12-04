// 화면 크기: 소프트 키보드가 올라오면 보이는 영역(visualViewport)에 #app 을 맞춘다.
// 보이는 영역 = 키보드에 가려지지 않은 영역. 앱 전체를 그 위치와 크기에 맞추므로, 상단 바·통계·문장칸·입력 줄이
// 이 안에서 세로로 배분되고 문장은 키보드 위 남는 공간의 가운데에 놓인다. (원본 legacy/typings.html 4124~4149 에서 옮겼다. 동작은 같다.)

let app: HTMLElement | null = null;

// 같은 값을 다시 쓰면 브라우저가 레이아웃을 다시 계산해 상단 바가 깜빡일 수 있어, 바뀐 값만 쓴다.
let last = '';
export function fitViewport(): void {
  const vv = window.visualViewport;
  if (!vv || !app) return;
  const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
  const key = `${vv.offsetTop}|${vv.offsetLeft}|${vv.width}|${vv.height}|${kb}`;
  if (key === last) return;
  last = key;
  app.style.top = vv.offsetTop + 'px';
  app.style.left = vv.offsetLeft + 'px';
  app.style.width = vv.width + 'px';
  app.style.height = vv.height + 'px';
  document.documentElement.style.setProperty('--kb', kb + 'px');
}

let follow = 0;
/** 키보드가 올라오는 동안(약 0.5초) 매 프레임 따라간다 */
function followViewport(ms: number): void {
  const end = performance.now() + ms;
  cancelAnimationFrame(follow);
  (function tick() {
    fitViewport();
    if (performance.now() < end) follow = requestAnimationFrame(tick);
  })();
}

/** 앱 시작 때 한 번 부른다. 해제 함수를 돌려준다. */
export function installViewport(el: HTMLElement): () => void {
  app = el;
  last = '';
  const onFocus = () => followViewport(800);
  const vv = window.visualViewport;
  vv?.addEventListener('resize', fitViewport);
  vv?.addEventListener('scroll', fitViewport);
  window.addEventListener('scroll', fitViewport, { passive: true });
  window.addEventListener('resize', fitViewport);
  document.addEventListener('focusin', onFocus);
  document.addEventListener('focusout', onFocus);
  fitViewport();
  return () => {
    cancelAnimationFrame(follow);
    vv?.removeEventListener('resize', fitViewport);
    vv?.removeEventListener('scroll', fitViewport);
    window.removeEventListener('scroll', fitViewport);
    window.removeEventListener('resize', fitViewport);
    document.removeEventListener('focusin', onFocus);
    document.removeEventListener('focusout', onFocus);
    app = null;
  };
}
