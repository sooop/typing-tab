// 앱 껍데기·연습·결과 화면 점검(개발 서버 필요: npx vite --port 5191).
// 사용: node scripts/e2e/practice.mjs <스크린샷 폴더> [시나리오 이름 ...]
import { chromium, devices } from 'playwright-core';

const OUT = process.argv[2];
const only = process.argv.slice(3);
const BASE = process.env.BASE ?? 'http://localhost:5191/';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const log = [];
const say = (...a) => { const s = a.join(' '); log.push(s); console.log(s); };

const land = { ...devices['iPad Pro 11 landscape'] };
const port = { ...devices['iPad Pro 11'] };
const narrow = { viewport: { width: 507, height: 900 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const tiny = { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

async function open(opts, name, init) {
  const ctx = await b.newContext(opts);
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => say(`[${name}] pageerror ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') say(`[${name}] console.${m.type()} ${m.text().slice(0, 200)}`); });
  await p.goto(BASE);
  await p.waitForSelector('textarea:not([disabled])', { timeout: 15000 });
  await p.waitForTimeout(300);
  return { ctx, p };
}
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
const sentence = (p) => p.evaluate(() => document.getElementById('sentence-text')?.textContent ?? '');
async function typeText(p, t) { for (const ch of Array.from(t)) await p.keyboard.insertText(ch); }
async function typeSentence(p) { await typeText(p, await sentence(p)); await p.keyboard.insertText(' '); }
const prog = (p) => p.evaluate(() => [...document.querySelectorAll('.stat .num')].map((e) => e.textContent).join(' | '));
const metrics = (p) => p.evaluate(() => {
  const small = [...document.querySelectorAll('button, [role=tab], [role=radio], textarea, a')]
    .filter((e) => e.offsetParent !== null || e.getClientRects().length)
    .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((x) => x.w > 0 && (x.h < 44 || x.w < 44));
  const root = document.documentElement;
  return { sw: root.scrollWidth, iw: innerWidth, bodySw: document.body.scrollWidth, appSw: document.getElementById('app').scrollWidth, smallTargets: small };
});
const steps = {};

steps.first = async () => {
  for (const [n, o] of [['land', land], ['port', port], ['narrow', narrow], ['tiny', tiny], ['land-dark', { ...land, colorScheme: 'dark' }], ['port-dark', { ...port, colorScheme: 'dark' }]]) {
    const { ctx, p } = await open(o, n);
    await shot(p, `first-${n}`);
    say(`first ${n}`, JSON.stringify(await metrics(p)));
    await ctx.close();
  }
};

steps.flow = async () => {
  const { ctx, p } = await open(land, 'flow');
  // 문장칸 탭 → 포커스
  await p.evaluate(() => document.activeElement?.blur());
  await p.waitForTimeout(100);
  await shot(p, 'flow-1-unfocused');
  await p.touchscreen.tap(600, 400);
  say('flow focus after tap on stage:', await p.evaluate(() => document.activeElement?.tagName));
  // 오타: 첫 글자를 일부러 틀린 글자로
  await p.keyboard.insertText('q');
  await p.waitForTimeout(150);
  await shot(p, 'flow-2-wrong');
  say('flow wrong state classes', await p.evaluate(() => [...document.querySelectorAll('.sentence .ch')].slice(0, 4).map((e) => e.className).join(' / ')));
  say('flow notice', await p.evaluate(() => document.querySelector('.notice').textContent));
  await p.keyboard.press('Backspace');
  const first = await sentence(p);
  await typeSentence(p);
  await p.waitForTimeout(300);
  say('flow after 1 sentence progress:', await prog(p), '| value cleared:', await p.evaluate(() => document.querySelector('textarea').value === ''), '| changed sentence:', first !== await sentence(p));
  await shot(p, 'flow-3-second');
  // 입력이 문장보다 길 때
  await p.keyboard.insertText('가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가');
  await p.waitForTimeout(200);
  say('flow over notice:', await p.evaluate(() => document.querySelector('.notice').textContent));
  await shot(p, 'flow-4-over');
  await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace');
  await p.waitForTimeout(100);
  say('flow dirty->update disabled test later; notice after clear:', JSON.stringify(await p.evaluate(() => document.querySelector('.notice').textContent)));
  for (let i = 0; i < 9; i++) { await typeSentence(p); await p.waitForTimeout(60); }
  await p.waitForTimeout(500);
  say('flow result visible:', await p.evaluate(() => !!document.querySelector('.result')), '| focus:', await p.evaluate(() => document.activeElement?.textContent));
  await shot(p, 'flow-5-result');
  say('flow result metrics', JSON.stringify(await metrics(p)));
  await p.keyboard.press('Enter'); // 다시 시작(초기 포커스)
  await p.waitForTimeout(500);
  say('flow after restart progress:', await prog(p), '| focus:', await p.evaluate(() => document.activeElement?.tagName));
  await shot(p, 'flow-6-restart');
  // 새로고침 뒤에도 기록이 남는다
  const badge = (q) => q.evaluate(() => document.querySelector('.badge')?.textContent ?? '(none)');
  say('flow badge before reload:', await badge(p));
  await p.reload();
  await p.waitForSelector('textarea:not([disabled])');
  await p.waitForTimeout(500);
  say('flow badge after reload:', await badge(p));
  await ctx.close();
};

steps.portrait = async () => {
  for (const [n, o] of [['port', port], ['narrow', narrow], ['tiny', tiny]]) {
    const { ctx, p } = await open(o, 'portrait-' + n);
    await p.touchscreen.tap(o.viewport?.width ? o.viewport.width / 2 : 400, 400);
    await typeText(p, (await sentence(p)).slice(0, 6));
    await p.waitForTimeout(150);
    await shot(p, `portrait-${n}-typing`);
    say(`portrait ${n} metrics`, JSON.stringify(await metrics(p)));
    for (let i = 0; i < 1; i++) { await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); }
    // 결과까지
    for (let i = 0; i < 10; i++) { await typeSentence(p); await p.waitForTimeout(40); }
    await p.waitForTimeout(500);
    await shot(p, `portrait-${n}-result`);
    say(`portrait ${n} result metrics`, JSON.stringify(await metrics(p)));
    await ctx.close();
  }
};

steps.lang = async () => {
  const { ctx, p } = await open(land, 'lang');
  await typeSentence(p); await p.waitForTimeout(150);
  say('lang before:', await sentence(p));
  await p.getByRole('radio', { name: 'English' }).click();
  await p.waitForTimeout(500);
  const s = await sentence(p);
  say('lang after switch to en:', s, '| progress:', await prog(p), '| badge:', await p.evaluate(() => document.querySelector('.badge')?.textContent ?? '(none)'));
  say('lang focus:', await p.evaluate(() => document.activeElement?.tagName));
  await shot(p, 'lang-en');
  await typeSentence(p); await p.waitForTimeout(100);
  say('lang en typing progress:', await prog(p));
  // 분석 탭에서 언어 전환 → 돌아오면 새 언어 판
  await p.getByRole('tab', { name: '분석' }).click();
  await p.waitForTimeout(500);
  await shot(p, 'lang-analysis');
  await p.getByRole('radio', { name: '한글' }).click();
  await p.waitForTimeout(300);
  await p.getByRole('tab', { name: '연습' }).click();
  await p.waitForTimeout(500);
  say('lang back on practice: sentence:', await sentence(p), '| progress:', await prog(p), '| focus:', await p.evaluate(() => document.activeElement?.tagName));
  await ctx.close();
};

steps.tabs = async () => {
  const { ctx, p } = await open(land, 'tabs');
  await p.getByRole('tab', { name: '분석' }).click();
  await p.waitForTimeout(500);
  say('tabs analysis: focus', await p.evaluate(() => document.activeElement?.tagName + ':' + (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent)));
  await shot(p, 'tabs-analysis');
  say('tabs analysis metrics', JSON.stringify(await metrics(p)));
  await p.getByRole('tab', { name: '연습' }).click();
  await p.waitForTimeout(400);
  say('tabs practice: focus', await p.evaluate(() => document.activeElement?.tagName), '| mo-soft-in:', await p.evaluate(() => document.getElementById('view-practice').classList.contains('mo-soft-in')));
  // 키보드 방향키로 탭 이동
  await p.getByRole('tab', { name: '연습' }).focus();
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(300);
  say('tabs arrow: selected', await p.evaluate(() => document.querySelector('[role=tab][aria-selected=true]').textContent));
  await ctx.close();
};

steps.tabkeys = async () => {
  const { ctx, p } = await open({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1 }, 'tabkeys');
  await p.evaluate(() => document.activeElement?.blur());
  const seq = [];
  for (let i = 0; i < 9; i++) {
    await p.keyboard.press('Tab');
    seq.push(await p.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}${a.getAttribute('role') ? '[' + a.getAttribute('role') + ']' : ''}:${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 14)}` : 'none'; }));
    if (i === 0) await shot(p, 'tabkeys-1');
    if (i === 3) await shot(p, 'tabkeys-4');
  }
  say('tabkeys order:', seq.join(' -> '));
  // 입력칸에 포커스가 있을 때 링
  await p.keyboard.press('Tab');
  await shot(p, 'tabkeys-end');
  await ctx.close();
};

steps.storagefail = async () => {
  const init = () => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
    Storage.prototype.setItem = function () { throw new DOMException('denied', 'SecurityError'); };
  };
  for (const [n, o] of [['land', land], ['narrow', narrow]]) {
    const { ctx, p } = await open(o, 'fail-' + n, init);
    for (let i = 0; i < 10; i++) { await typeSentence(p); await p.waitForTimeout(40); }
    await p.waitForTimeout(800);
    await shot(p, `fail-${n}-result`);
    say(`fail ${n} chip:`, await p.evaluate(() => document.querySelector('.chip.fail')?.textContent ?? '(none)'));
    await p.locator('.chip.fail').click();
    await p.waitForTimeout(500);
    await shot(p, `fail-${n}-pop`);
    say(`fail ${n} pop focus:`, await p.evaluate(() => document.activeElement?.textContent), '| pop:', await p.evaluate(() => document.getElementById('save-pop')?.textContent ?? '(none)'));
    await p.getByRole('button', { name: '다시 저장' }).click();
    await p.waitForTimeout(600);
    say(`fail ${n} after retry msg:`, await p.evaluate(() => document.querySelector('.retry-msg')?.textContent), '| still chip:', await p.locator('.chip.fail').count());
    await shot(p, `fail-${n}-retry`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    say(`fail ${n} after Esc pop open:`, await p.locator('#save-pop').count(), '| focus:', await p.evaluate(() => document.activeElement?.textContent));
    say(`fail ${n} metrics`, JSON.stringify(await metrics(p)));
    await ctx.close();
  }
};

steps.update = async () => {
  const { ctx, p } = await open(land, 'update');
  await p.evaluate(async () => { const m = await import('/src/lib/pwa.svelte.ts'); m.pwa.needRefresh = true; });
  await p.waitForTimeout(400);
  await shot(p, 'update-idle');
  say('update idle disabled:', await p.evaluate(() => document.querySelector('.chip.note .act').disabled));
  await p.locator('textarea').focus();
  await p.keyboard.insertText('가');
  await p.waitForTimeout(400);
  await shot(p, 'update-dirty');
  say('update dirty disabled:', await p.evaluate(() => document.querySelector('.chip.note .act').disabled), '| why:', await p.evaluate(() => document.getElementById('upd-why')?.textContent));
  await ctx.close();
  const n = await open(narrow, 'update-narrow');
  await n.p.evaluate(async () => { const m = await import('/src/lib/pwa.svelte.ts'); m.pwa.needRefresh = true; });
  await n.p.waitForTimeout(400);
  await shot(n.p, 'update-narrow');
  say('update narrow metrics', JSON.stringify(await metrics(n.p)));
  await n.ctx.close();
};

steps.loading = async () => {
  // 느린 불러오기(150ms 넘김) → '불러오는 중…', 실패 → 다시 시도
  const ctx = await b.newContext(land);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => say('[loading] pageerror ' + e.message));
  let mode = 'slow';
  await p.route('**/src/lib/data/sentences*', async (r) => {
    if (mode === 'fail') return r.abort();
    await new Promise((res) => setTimeout(res, 1200));
    return r.continue();
  });
  await p.goto(BASE);
  await p.waitForTimeout(700);
  await shot(p, 'loading-slow');
  say('loading text:', await p.evaluate(() => document.querySelector('.loading')?.textContent));
  await p.waitForSelector('textarea:not([disabled])', { timeout: 15000 });
  await ctx.close();
  const c2 = await b.newContext(land);
  const q = await c2.newPage();
  q.on('pageerror', (e) => say('[loading2] pageerror ' + e.message));
  await q.route('**/src/lib/data/sentences*', (r) => r.abort());
  await q.goto(BASE);
  await q.waitForTimeout(1200);
  await shot(q, 'loading-fail');
  say('loading fail text:', await q.evaluate(() => document.querySelector('.fail')?.textContent));
  await q.unroute('**/src/lib/data/sentences*');
  await q.getByRole('button', { name: '다시 시도' }).click();
  await q.waitForSelector('textarea:not([disabled])', { timeout: 15000 });
  say('loading retry ok, focus:', await q.evaluate(() => document.activeElement?.tagName));
  await c2.close();
};

for (const k of Object.keys(steps)) {
  if (only.length && !only.includes(k)) continue;
  try { await steps[k](); } catch (e) { say(`STEP ${k} FAILED: ${e.message.split('\n')[0]}`); }
}
await b.close();
