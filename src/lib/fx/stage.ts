// 문장칸의 타속 반응 효과: 점 격자(파문·연속 정타·오타 흐트러짐), 미끄러지는 커서, 글자 안착, 문장 전환.
// 매 프레임 그리는 일이라 Svelte 반응성을 쓰지 않는다. 화면(Practice.svelte)이 DOM 을 만들고, 이 클래스는 위치를 읽고 그리기만 한다.
// '동작 줄이기'(설정 또는 기기)에서는 색 변화만 남는다: 파문이 없고, 점과 글자는 움직이지 않으며, 커서와 문장은 바로 바뀐다.
import { paceCpm, paceHeat, paceRate } from '$lib/state/pace';
import { css, FX, lerp, mix, RAINBOW, rainbowAt, RIPPLE_STRENGTH, GLOW_STRENGTH, speedColor } from './values';

interface Ripple { x: number; y: number; k: number; p: number; t: number }
interface Jolt { x: number; y: number; p: number; t: number }
interface Line { l: number; r: number; y: number; h: number }

const EASE_OUT = 'cubic-bezier(.2,.8,.2,1)';
const EASE_IN = 'cubic-bezier(.32,0,.67,0)';
/** 살짝 넘쳤다 자리 잡는 곡선(styles/motion.css 의 --spring-pop). linear() 를 모르는 브라우저에서는 ease-out */
const landEasing = (root: Element) => {
  const pop = getComputedStyle(root).getPropertyValue('--spring-pop').trim();
  return pop && CSS.supports('animation-timing-function', pop) ? pop : 'ease-out';
};
const ERR_COLOR = 'rgb(226 45 45)';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** root 안쪽에서의 배치 위치. translate 애니메이션 중인 조상이 offsetParent 가 되어도 root 까지 더해 간다. */
function offsetIn(el: HTMLElement, root: HTMLElement): { x: number; y: number } {
  let x = 0, y = 0;
  for (let e: HTMLElement | null = el; e && e !== root; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
  return { x, y };
}

function sprite(color: string, into = document.createElement('canvas')): HTMLCanvasElement {
  into.width = into.height = 24;
  const c = into.getContext('2d');
  if (c) { c.fillStyle = color; c.beginPath(); c.arc(12, 12, 12, 0, 7); c.fill(); }
  return into;
}

export class StageFx {
  private g: CanvasRenderingContext2D | null;
  private base = sprite('#999');
  private tint = sprite('#999');
  private err = sprite(ERR_COLOR);
  private rain = RAINBOW.map((c) => sprite(css(c)));
  private raf = 0;
  private pt = 0;
  private focused = false;
  private w = 0;
  private h = 0;
  private dpr = 1;

  private rips: Ripple[] = [];
  private jolts: Jolt[] = [];
  private lines: Line[] = [];
  private streak = 0;
  private pace = 0;
  private rate = 0;       // 색에 쓰는 완만한 분당 타수
  private rainbow = 0;
  private warmth = 0;
  private flowRate = 0.6;
  private flow = 0;
  private phase = 0;
  private lap = 0;
  private sx = 0;
  private sv = 0;
  private vis = 0;
  private glow = 0;
  private gx = 0;
  private gy = 0;

  // 커서의 앞뒤 끝과 높이(wrap 기준), 가야 할 자리
  private cl = 0;
  private cr = 0;
  private ct = 0;
  private target = { l: 0, r: 0, y: 0 };
  private wrapAt = { x: 0, y: 0 };
  private snap = true;
  private dirty = true;
  /** 방금 문장을 마쳤다: 다음에 그려지는 문장은 단어가 차례로 떠오른다 */
  private completed = false;
  /** 방금 친 키 전에는 완성되지 않았던 글자 번호: 다시 그려진 뒤 완성됐으면 내려앉는다 */
  private unsettled: Set<number> | null = null;

  private reduce = matchMedia('(prefers-reduced-motion: reduce)');
  private cleanup: (() => void)[] = [];

  constructor(private stage: HTMLElement, private canvas: HTMLCanvasElement, private wrap: HTMLElement, private bar: HTMLElement) {
    this.g = canvas.getContext('2d');
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(stage);
    ro.observe(wrap);
    const theme = () => this.theme();
    const mo = new MutationObserver(theme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const dark = matchMedia('(prefers-color-scheme: dark)');
    dark.addEventListener('change', theme);
    this.cleanup.push(() => ro.disconnect(), () => mo.disconnect(), () => dark.removeEventListener('change', theme));
    this.theme();
    this.resize();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    for (const f of this.cleanup) f();
  }

  private get calm(): boolean {
    return this.reduce.matches || document.documentElement.getAttribute('data-anim') === 'off';
  }

  private theme(): void {
    sprite(getComputedStyle(this.stage).getPropertyValue('--ink-3').trim() || '#999', this.base);
  }

  private resize(): void {
    this.w = this.stage.clientWidth;
    this.h = this.stage.clientHeight;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(this.w * this.dpr), h = Math.round(this.h * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.snap = this.dirty = true;
  }

  /** 글자나 입력 줄이 바뀌었다: 다음 프레임에 위치를 다시 읽는다. */
  invalidate(): void { this.dirty = true; }

  setFocused(on: boolean): void {
    this.focused = on;
    if (on) { this.dirty = true; this.start(); }
  }

  /** 새 판 */
  reset(): void {
    this.rips = []; this.jolts = []; this.streak = 0; this.glow = 0; this.completed = false; this.unsettled = null;
    this.snap = this.dirty = true;
    this.wrap.querySelectorAll('.old').forEach((e) => e.remove());
  }

  /** 지금 치는 글자의 가운데(문장칸 기준). 화면이 다시 그려지기 전에 불러야 방금 친 자리가 나온다. */
  private spot(): { x: number; y: number } | null {
    const e = this.wrap.querySelector<HTMLElement>('.sentence .ch.cur') ?? this.wrap.querySelector<HTMLElement>('.sentence .w:last-child .ch:last-child');
    if (!e) return null;
    const o = offsetIn(e, this.stage);
    return { x: o.x + e.offsetWidth / 2, y: o.y + e.offsetHeight / 2 };
  }

  /** 키를 한 번 쳤다. error: 틀린 글자가 늘었다, clean: 방금 친 글자가 맞다 */
  stroke(s: { error: boolean; clean: boolean; space: boolean; done: boolean }): void {
    const at = this.spot(), t = performance.now();
    this.dirty = true;
    if (s.error) {
      this.streak = 0;
      if (at) this.jolts.push({ ...at, p: this.pace, t });
      if (this.jolts.length > 3) this.jolts.shift();
    } else {
      if (s.clean) this.streak++;
      if (at && !this.calm) this.rips.push({ ...at, k: s.space ? 1.35 : 1, p: this.pace, t });
      if (this.rips.length > 10) this.rips.shift();
    }
    if (s.done) { this.unsettled = null; this.leaveSentence(); return; }
    this.unsettled = new Set();
    this.chars().forEach((e, i) => { if (!e.classList.contains('done')) this.unsettled!.add(i); });
  }

  private chars(): NodeListOf<HTMLElement> {
    return this.wrap.querySelectorAll<HTMLElement>('.sentence:not(.old) .ch');
  }

  /** 글자가 다시 그려졌다. 방금 완성된 글자는 내려앉으며 타속 색이 스쳤다가 먹색으로 굳는다. */
  charsShown(): void {
    this.dirty = true;
    const before = this.unsettled;
    this.unsettled = null;
    if (!before) return;
    const ms = FX.land(this.pace), calm = this.calm;
    this.chars().forEach((e, i) => {
      if (!before.has(i) || !e.classList.contains('done') || !e.textContent?.trim()) return;
      if (!calm) e.animate([{ translate: `0 -${FX.lift(this.pace)}px` }, { translate: '0 0' }], { duration: ms, easing: landEasing(e) });
      e.animate(
        [{ color: `color-mix(in oklab, var(--ink) ${Math.round(100 - 65 * this.warmth)}%, var(--c0, var(--ink)))` }, { color: 'var(--ink)' }],
        { duration: ms * 1.6, easing: 'ease-out' },
      );
    });
  }

  /** 지난 문장의 복사본을 제자리에 남겨 위로 흐려지게 하고, 격자를 한 번 민다. */
  private leaveSentence(): void {
    this.completed = true;
    this.snap = true;
    const now = this.wrap.querySelector<HTMLElement>('.sentence');
    this.wrap.querySelectorAll('.old').forEach((e) => e.remove());
    if (!now || this.calm) return;
    this.sv += FX.surge(this.pace);
    const old = now.cloneNode(true) as HTMLElement;
    old.classList.add('old');
    this.wrap.append(old);
    const gone = () => old.remove();
    old.animate(
      [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `0 -${FX.leave(this.pace)}px` }],
      { duration: FX.out(this.pace), easing: EASE_IN, fill: 'forwards' },
    ).finished.then(gone, gone);
  }

  /** 새 문장이 그려졌다. */
  sentenceShown(): void {
    this.dirty = this.snap = true;
    const stagger = this.completed;
    this.completed = false;
    if (this.calm) return;
    const now = this.wrap.querySelector<HTMLElement>('.sentence:not(.old)');
    if (!now) return;
    if (!stagger) { now.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: EASE_OUT }); return; }
    const from = `0 ${FX.rise(this.pace)}px`;
    Array.from(now.children).forEach((w, i) => w.animate(
      [{ opacity: 0, translate: from }, { opacity: 1, translate: '0 0' }],
      { duration: FX.word(this.pace), delay: i * FX.step(this.pace), easing: EASE_OUT, fill: 'backwards' },
    ));
  }

  // ---- 매 프레임 ----
  private start(): void {
    if (this.raf) return;
    this.theme();
    this.pt = performance.now();
    this.snap = true;
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (t: number): void => {
    const dt = clamp((t - this.pt) / 1000, 0.001, 0.1);
    this.pt = t;
    const calm = this.calm;
    if (this.dirty) this.measure();
    const k = (tau: number) => 1 - Math.exp(-dt / tau);
    const cpm = paceCpm(t);
    this.pace += (paceHeat(t) - this.pace) * k(0.6);
    this.rate += (cpm - this.rate) * k(0.6);
    this.rainbow += (clamp((cpm - 470) / 30, 0, 1) - this.rainbow) * k(0.6);
    this.warmth += (clamp(cpm / 100, 0, 1) - this.warmth) * k(0.6);
    this.flowRate += (paceRate(t) - this.flowRate) * k(0.3);
    if (!calm) this.flow = (this.flow + this.flowRate * dt) % 1;

    const color = speedColor(this.rate);
    sprite(css(color), this.tint);
    const style = this.stage.style;
    [0, 0.12, 0.24].forEach((o, i) => style.setProperty('--c' + i, css(mix(color, RAINBOW[rainbowAt(o - t / 1600)], this.rainbow))));
    style.setProperty('--pace-w', this.warmth.toFixed(3));
    style.setProperty('--lift', calm ? '0' : FX.lift(this.pace).toFixed(2));
    style.setProperty('--flow', this.flow.toFixed(4));

    this.grid(t, dt, calm);
    this.cursor(dt, calm);
    // 포커스가 빠지면 격자가 다 사라진 뒤에 멈춘다
    if (!this.focused && this.vis < 0.01) { this.raf = 0; this.g?.clearRect(0, 0, this.canvas.width, this.canvas.height); return; }
    this.raf = requestAnimationFrame(this.frame);
  };

  /** 커서가 갈 자리와, 점을 옅게 할 글줄의 위치를 읽는다. */
  private measure(): void {
    this.dirty = false;
    const sent = this.wrap.querySelector<HTMLElement>('.sentence:not(.old)');
    this.lines = [];
    if (!sent) return;
    this.wrapAt = offsetIn(this.wrap, this.stage);

    const chs = sent.querySelectorAll<HTMLElement>('.ch');
    const cur = sent.querySelector<HTMLElement>('.ch.cur'), e = cur ?? chs[chs.length - 1];
    if (e) {
      const o = offsetIn(e, this.wrap);
      const l = o.x + (cur ? 1 : e.offsetWidth);
      this.target = { l, r: cur ? l + Math.max(8, e.offsetWidth - 2) : l + 12, y: o.y + e.offsetHeight + 2 };
    }

    for (const word of Array.from(sent.children) as HTMLElement[]) {
      const o = offsetIn(word, this.stage), y = o.y + word.offsetHeight / 2, r = o.x + word.offsetWidth;
      const last = this.lines.at(-1);
      if (last && Math.abs(last.y - y) < 4) last.r = r;
      else this.lines.push({ l: o.x, r, y, h: word.offsetHeight * 0.3 });
    }
    const z = this.stage.getBoundingClientRect();
    const left = z.left + this.stage.clientLeft, top = z.top + this.stage.clientTop;
    for (const el of this.stage.querySelectorAll<HTMLElement>('.cat, .typed > *')) {
      const b = el.getBoundingClientRect();
      if (b.width) this.lines.push({ l: b.left - left, r: b.right - left, y: (b.top + b.bottom) / 2 - top, h: b.height / 2 - 4 });
    }
  }

  /** 글자 가림 방지: 글줄 둘레에서 점을 옅게 한다 */
  private veil(x: number, y: number): number {
    let m = 1;
    for (const q of this.lines) {
      const d = Math.hypot(Math.max(q.l - x, 0, x - q.r), Math.max(0, Math.abs(y - q.y) - q.h)) / 26;
      if (d < 1) m = Math.min(m, 0.07 + 0.93 * d * d * (3 - 2 * d));
    }
    return m;
  }

  private grid(t: number, dt: number, calm: boolean): void {
    const g = this.g;
    this.vis = calm ? (this.focused ? 1 : 0) : this.vis + ((this.focused ? 1 : 0) - this.vis) * (1 - Math.exp(-dt / 0.12));
    if (!g) return;
    const W = this.w, H = this.h, pace = this.pace;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (this.vis < 0.01) return;

    // 문장을 마칠 때 밀린 격자는 스프링으로 돌아온다
    if (calm) this.sx = this.sv = 0;
    const n = dt > 0.03 ? 2 : 1;
    for (let i = 0; i < n; i++) { this.sv += (-70 * this.sx - 13 * this.sv) * (dt / n); this.sx += this.sv * (dt / n); }
    const a = Math.max(10, FX.gap(calm ? 0 : pace) + this.sx);
    if (!calm) {
      this.phase += FX.drift(pace) * dt / a;
      if (this.phase >= 1) { this.phase -= 1; this.lap++; }
    }
    const cx = W / 2, cy = H / 2, R = Math.hypot(cx, cy) * 0.75;

    // 치는 도중에 동작 줄이기를 켜면 남은 파문도 바로 없앤다
    this.rips = calm ? [] : this.rips.filter((r) => t - r.t < 1100);
    const waves = this.rips.map((r) => {
      const s = Math.max(0, t - r.t) / 1000, fade = (1 - Math.min(1, s / 1.1)) ** 1.6;
      return { x: r.x, y: r.y, rad: s * FX.ripV(r.p), w: FX.ripW(r.p), A: FX.ripA(r.p) * r.k * fade * RIPPLE_STRENGTH, c: FX.ripT(r.p) * fade * RIPPLE_STRENGTH };
    });
    this.jolts = this.jolts.filter((r) => t - r.t < FX.errD(r.p));
    const jolts = this.jolts.map((r) => {
      const u = Math.max(0, t - r.t) / FX.errD(r.p);
      return { x: r.x, y: r.y, R: FX.errR(r.p), A: FX.errA(r.p) * (1 - u) ** 2 * Math.cos(u * 9), c: (1 - u) ** 1.5 };
    });

    // 연속 정타: 쌓일 때는 천천히 물들고 끊기면 빠르게 빠진다
    const goal = 1 - Math.exp(-this.streak / 45);
    this.glow += (goal - this.glow) * (1 - Math.exp(-dt / (goal < this.glow ? 0.18 : 0.5)));
    const bx = this.wrapAt.x + (this.cl + this.cr) / 2, by = this.wrapAt.y + this.ct - 24, follow = 1 - Math.exp(-dt / 0.22);
    if (this.glow < 0.02) { this.gx = bx; this.gy = by; } else { this.gx += (bx - this.gx) * follow; this.gy += (by - this.gy) * follow; }
    const { gx, gy } = this;
    const gr = FX.glowR(pace) * lerp(0.35, 1, this.glow), gt = FX.glowT(pace) * this.glow * this.warmth * GLOW_STRENGTH;

    const i0 = -Math.ceil(cx / a) - 1, j0 = -Math.ceil(cy / a) - 1;
    for (let j = j0; j <= -j0; j++) for (let i = i0; i <= -i0; i++) {
      const x = cx + (i + this.phase) * a, y = cy + (j + this.phase) * a, m = 1 - Math.hypot(x - cx, y - cy) / R;
      let dx = 0, dy = 0, e = 0, q = 0;
      for (const r of waves) {
        const ux = x - r.x, uy = y - r.y, d = Math.hypot(ux, uy) || 1, z = (d - r.rad) / r.w;
        if (z > 2.4 || z < -2.4) continue;
        const f = Math.exp(-z * z);
        dx += ux / d * f * r.A; dy += uy / d * f * r.A;
        e += f * r.c;
      }
      if (gt > 0.01) e += gt * Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / (gr * gr));
      for (const r of jolts) {
        const f = Math.exp(-((x - r.x) ** 2 + (y - r.y) ** 2) / (r.R * r.R));
        if (f < 0.03) continue;
        // 점마다 정해진 방향으로 어긋난다
        if (!calm) {
          const s = Math.sin((i - this.lap) * 127.1 + (j - this.lap) * 311.7) * 43758.5, h = (s - Math.floor(s)) * 6.283;
          dx += Math.cos(h) * r.A * f; dy += Math.sin(h) * r.A * f;
        }
        q += f * r.c * 0.8;
      }
      const hot = Math.min(1, e + q);
      if (m <= 0 && hot < 0.03) continue;
      const s = calm ? 1.2 : 1.2 + hot * 1.3, X = x + dx - s, Y = y + dy - s, vl = this.vis * this.veil(x + dx, y + dy);
      if (m > 0) { g.globalAlpha = 0.5 * m * vl; g.drawImage(this.base, X, Y, s * 2, s * 2); }
      if (hot > 0.03) {
        const al = hot * vl * 0.9 * (0.25 + 0.75 * Math.max(0, m)), bad = q > 0.12, rw = bad ? 0 : this.rainbow;
        if (rw < 0.99) { g.globalAlpha = al * (1 - rw); g.drawImage(bad ? this.err : this.tint, X, Y, s * 2, s * 2); }
        if (rw > 0.01) { g.globalAlpha = al * rw; g.drawImage(this.rain[rainbowAt(Math.hypot(x - gx, y - gy) / 520 - t / 1600)], X, Y, s * 2, s * 2); }
      }
    }
    g.globalAlpha = 1;
  }

  /** 커서: 앞쪽 끝은 바로 가고 뒤쪽 끝은 타속만큼 늦게 따라온다 */
  private cursor(dt: number, calm: boolean): void {
    const { l, r, y } = this.target;
    if (this.snap || calm || Math.abs(y - this.ct) > 4) { this.cl = l; this.cr = r; this.ct = y; this.snap = false; }
    else {
      const fast = 1 - Math.exp(-dt / 0.024), slow = 1 - Math.exp(-dt * 1000 / FX.tail(this.pace));
      if (l >= this.cl) { this.cr += (r - this.cr) * fast; this.cl += (l - this.cl) * slow; }
      else { this.cl += (l - this.cl) * fast; this.cr += (r - this.cr) * slow; }
    }
    this.bar.style.width = Math.max(4, this.cr - this.cl) + 'px';
    this.bar.style.translate = `${this.cl}px ${this.ct}px`;
  }
}
