// 통합 점검: 프로덕션 빌드(vite preview)를 iPad 에뮬레이션으로 열어 연습 → 결과 → 서랍 → 분석, 오프라인, 워커를 확인한다.
// 사용: npx vite preview --port 4199 (다른 터미널) 후 node scripts/e2e/integration.mjs [출력 폴더]
import { chromium, devices } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const URL_ = process.env.APP_URL ?? 'http://localhost:4199/';
const OUT = process.argv[2] ?? 'shots';
mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const fails = [];
const check = (name, ok, extra = '') => { log(ok ? 'PASS' : 'FAIL', name, extra); if (!ok) fails.push(name); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function typeSentence(page) {
  const text = await page.$eval('#sentence-text, .sentence', (el) => el.textContent);
  const target = text.trim();
  await page.locator('textarea').first().focus();
  let acc = '';
  for (const ch of Array.from(target)) {
    await page.keyboard.insertText(ch);
    acc += ch;
  }
  await page.keyboard.press('Enter'); // 문장은 스페이스나 Enter 로 마친다
  return target;
}

async function run(label, deviceName) {
  const ctx = await browser.newContext({ ...devices[deviceName], serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const workers = [];
  ctx.on('worker', (w) => workers.push(w.url()));

  await page.goto(URL_, { waitUntil: 'networkidle' });
  await page.screenshot({ path: join(OUT, `${label}-1-first.png`) });
  check(`${label}: 가로 스크롤 없음`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  // 연습: 문장 칸을 탭해 포커스 → 10문장 입력
  await page.locator('.stage, [class*=stage]').first().tap();
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  check(`${label}: 문장 칸 탭 → textarea 포커스`, focused === 'TEXTAREA', focused);
  for (let i = 0; i < 10; i++) {
    const t = await page.$eval('.sentence', (el) => el.textContent.trim());
    if (i === 1) await page.screenshot({ path: join(OUT, `${label}-2-typing.png`) });
    await page.locator('textarea').first().focus();
    for (const ch of Array.from(t)) await page.keyboard.insertText(ch);
    await page.keyboard.insertText(' ');
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT, `${label}-3-result.png`) });
  const resultText = await page.evaluate(() => document.body.innerText);
  check(`${label}: 결과 화면 표시`, /다시 시작/.test(resultText), '');

  // 서랍
  const menu = page.getByRole('button', { name: /기록과 설정/ });
  await menu.tap();
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT, `${label}-4-drawer.png`) });
  const dlg = await page.locator('[role=dialog]').count();
  check(`${label}: 서랍 열림`, dlg >= 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  check(`${label}: Esc 로 서랍 닫힘`, (await page.locator('[role=dialog]').count()) === 0);
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  check(`${label}: 닫힌 뒤 포커스가 열기 단추로`, /기록과 설정/.test(back), back);

  // 분석
  await menu.tap();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: '분석 보기' }).tap();
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT, `${label}-5-analysis.png`), fullPage: false });
  check(`${label}: 분석 창 열림`, (await page.locator('#analysis-sheet').count()) === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  check(`${label}: Esc 로 분석 창 닫힘`, (await page.locator('[role=dialog]').count()) === 0);

  // 새로고침 후 기록 유지
  await page.reload({ waitUntil: 'networkidle' });
  const badge = await page.evaluate(() => document.querySelector('button[aria-label*="기록과 설정"]')?.getAttribute('aria-label'));
  check(`${label}: 새로고침 후 기록 개수 표시`, /1/.test(badge ?? ''), badge);

  // 서비스 워커 + 오프라인
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load' }).catch((e) => log('offline reload error', String(e)));
  const offlineOk = await page.evaluate(() => !!document.querySelector('#app'));
  check(`${label}: 오프라인에서 앱이 열림`, offlineOk);
  await page.screenshot({ path: join(OUT, `${label}-6-offline.png`) });
  await ctx.setOffline(false);

  // 모든 버튼 크기(터치)
  const small = await page.evaluate(() => [...document.querySelectorAll('button, [role=tab], [role=radio], [role=switch]')]
    .filter((b) => b.offsetParent !== null)
    .map((b) => { const r = b.getBoundingClientRect(); return { n: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 14), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((x) => x.h < 44 || x.w < 44));
  check(`${label}: 누르는 요소가 모두 44px 이상`, small.length === 0, JSON.stringify(small));
  check(`${label}: 콘솔·페이지 오류 없음`, errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  log(`${label}: 워커`, JSON.stringify(workers));
  await ctx.close();
}

await run('land', 'iPad Pro 11 landscape');
await run('port', 'iPad Pro 11');
await browser.close();
log(fails.length ? `\n실패 ${fails.length}건: ${fails.join(', ')}` : '\n전부 통과');
process.exit(fails.length ? 1 : 0);
