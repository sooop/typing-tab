// 타속 반응 효과의 값과 색. 화면과 무관한 순수 계산만 둔다(그리기는 stage.ts).
// p 는 타속의 진행(0: 분당 100타 이하 ~ 1: 500타 이상, state/pace.ts 의 paceHeat)이다.

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** 파문의 세기(밀어내는 거리와 색 농도에 함께 곱한다) */
export const RIPPLE_STRENGTH = 0.5;
/** 연속 정타로 커서 주변이 물드는 농도의 세기 */
export const GLOW_STRENGTH = 0.6;

export const FX = {
  gap: (p: number) => lerp(14, 26, p),      // 점 격자 간격 px
  drift: (p: number) => lerp(2.3, 42.3, p), // 점 격자 흐름 px/s
  ripV: (p: number) => lerp(240, 820, p),   // 파문이 퍼지는 속도 px/s
  ripA: (p: number) => lerp(2.5, 10, p),    // 점을 밀어내는 거리 px
  ripW: (p: number) => lerp(20, 46, p),     // 물결 폭 px
  ripT: (p: number) => lerp(0.45, 1, p),    // 물결의 색 농도
  tail: (p: number) => lerp(40, 115, p),    // 커서 뒤쪽 끝이 따라오는 시간상수 ms
  surge: (p: number) => lerp(26, 95, p),    // 문장을 마칠 때 격자가 밀려 나가는 힘
  out: (p: number) => lerp(220, 130, p),    // 지난 문장이 사라지는 시간 ms
  leave: (p: number) => lerp(24, 52, p),    // 지난 문장이 올라가는 거리 px
  step: (p: number) => lerp(70, 18, p),     // 다음 문장의 단어 간격 ms
  word: (p: number) => lerp(260, 160, p),   // 단어 하나가 나타나는 시간 ms
  lift: (p: number) => lerp(2.5, 5, p),     // 글자 안착: 조합 중에 떠 있는 높이 px
  land: (p: number) => lerp(340, 190, p),   // 글자 안착: 내려앉는 시간 ms
  rise: (p: number) => lerp(6, 18, p),      // 단어가 떠오르는 거리 px
  glowR: (p: number) => lerp(110, 300, p),  // 연속 정타: 물드는 최대 반경 px
  glowT: (p: number) => lerp(0.4, 0.75, p), // 연속 정타: 최대 색 농도
  errA: (p: number) => lerp(6, 15, p),      // 오타: 점이 흐트러지는 거리 px
  errR: (p: number) => lerp(80, 170, p),    // 오타: 흐트러지는 반경 px
  errD: (p: number) => lerp(620, 380, p),   // 오타: 제자리로 돌아오는 시간 ms
};

export type RGB = [number, number, number];

// 색: 느림 노랑 → 파랑 → 녹색(400타) → 500타부터 보라·무지개. 빨강은 오타에만 쓴다.
// 노랑과 파랑은 바로 섞으면 탁해지므로 구간마다 색을 유지하고 사이를 짧게 넘긴다.
const YELLOW: RGB = [234, 179, 8], BLUE: RGB = [37, 99, 235], GREEN: RGB = [34, 197, 94], PURPLE: RGB = [139, 92, 246];
const STOPS: [number, RGB][] = [[0, YELLOW], [170, YELLOW], [220, BLUE], [330, BLUE], [390, GREEN], [460, GREEN], [500, PURPLE], [Infinity, PURPLE]];

export const mix = (a: RGB, b: RGB, p: number): RGB => [0, 1, 2].map((i) => Math.round(lerp(a[i], b[i], p))) as RGB;
export const css = (c: RGB) => `rgb(${c.join(' ')})`;

/** 분당 타수에 해당하는 색 */
export function speedColor(cpm: number): RGB {
  const r = Math.max(0, cpm);
  let i = 1;
  while (r > STOPS[i][0]) i++;
  const [from, a] = STOPS[i - 1], [to, b] = STOPS[i];
  return to === Infinity ? b : mix(a, b, (r - from) / (to - from));
}

/** 무지개는 노랑~분홍보라까지만 오간다. 빨강을 빼야 오타와 구분된다. */
function hsl(h: number, s: number, l: number): RGB {
  const q = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - q * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  }) as RGB;
}
const STEPS = 24;
export const RAINBOW: RGB[] = Array.from({ length: STEPS }, (_, i) => hsl(48 + 252 * (i < STEPS / 2 ? i / (STEPS / 2) : 2 - i / (STEPS / 2)), 0.85, 0.55));
/** 한 바퀴를 1 로 본 위치 u 의 무지개 칸 번호 */
export const rainbowAt = (u: number) => ((Math.floor(u * STEPS) % STEPS) + STEPS) % STEPS;
