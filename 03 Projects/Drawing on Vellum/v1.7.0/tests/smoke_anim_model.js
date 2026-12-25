// The animation panel with real model versions: each version as a tick box, the bar's lock and 🎬, the zoom-out.
// Run: node "03 Projects/Drawing on Vellum/tests/smoke_anim_model.js" [screenshot dir]. No network: the database is never contacted.
const assert = require('assert');
const path = require('path');
const { chromium } = require('playwright');

const PAGE = 'file://' + encodeURI(path.join(__dirname, '..', 'index.html'));
const shots = process.argv[2];
const ball = (id, x) => ({ op: 'add', id, shape: 'ball', name: id, color: 'wood', center: [x, 0, 8], d: 12 });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  await context.route((url) => !url.href.startsWith('file:'), (r) => r.abort());
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(PAGE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);

  // two versions of a model: v1 a board, v2 the board and a rod
  await page.evaluate((t) => window.vellum.applyReply(t), JSON.stringify({ reply: 'ok', operations: [ball('a1', -9), ball('a2', 9)] }));
  await page.click('#acceptAll');
  await page.evaluate((t) => window.vellum.applyReply(t), JSON.stringify({ reply: 'ok', operations: [ball('b1', -9), ball('b2', 9), { op: 'add', id: 'r1', shape: 'rod', name: 'bar', color: 'metal', from: [-9, 0, 4], to: [9, 0, 4], d: 1 }] }));
  await page.click('#acceptAll');

  await page.evaluate(() => { const v = window.vellum; const s = v.state.sheets.find((q) => q.kind === 'view'); v.state.active = s.id; v.fit([s]); v.draw(); });
  await page.waitForTimeout(300);

  // the lock, on the bar under the 3-D view
  await page.click('#viewbars button[data-act="lock"]');
  const locked = await page.evaluate(() => window.vellum.state.sheets.find((q) => q.kind === 'view').rect.lock);
  assert.strictEqual(locked, true, 'lock is stored on the view');
  await page.waitForTimeout(300);
  assert.strictEqual(await page.textContent('#viewbars button[data-act="lock"]'), '🔒', 'lock shows locked');
  await page.click('#viewbars button[data-act="lock"]');
  await page.waitForTimeout(300);
  assert.strictEqual(await page.evaluate(() => !!window.vellum.state.sheets.find((q) => q.kind === 'view').rect.lock), false, 'lock comes off');

  // the 🎬 on the bar opens the panel with both versions as tick boxes, the latest on
  await page.click('#viewbars button[data-act="animate"]');
  assert.strictEqual(await page.isVisible('.animPanel'), true, 'the bar 🎬 opens the panel');
  assert.strictEqual(await page.isVisible('.animVersions'), false, 'the ticks are for the whole screen');
  await page.click('#maxOpen');
  await page.waitForSelector('.animVersions', { state: 'visible' });
  const boxes = await page.$$eval('.animVersions input', (els) => els.map((e) => [e.parentElement.textContent.trim(), e.checked]));
  assert.deepStrictEqual(boxes, [['v1', false], ['v2', true]], 'v1 off, v2 (latest) on');
  const tracks = await page.$$eval('.animTrack option', (els) => els.map((e) => e.textContent));
  assert.deepStrictEqual(tracks, ['Figure 8', '＋ New track…'], 'the figure 8, and no sheet that was not made a track');
  await page.waitForTimeout(1500);
  await page.locator('.animVersions input').nth(0).check();
  await page.waitForTimeout(800);
  assert.strictEqual(await page.evaluate(() => document.querySelectorAll('.animVersions input:checked').length), 2, 'both versions can be on together');
  if (shots) await page.locator('.animStage').screenshot({ path: `${shots}/model-versions.png` });
  await page.click('.animClose');
  await page.click('#maxClose');

  // zoomed far out: the buttons on the sheet go
  await page.evaluate(() => { const v = window.vellum; v.state.view.z = 0.02; v.draw(); });
  await page.waitForTimeout(300);
  assert.strictEqual(await page.isVisible('#animOpen'), false, '🎬 goes when zoomed far out');
  assert.strictEqual(await page.isVisible('#maxOpen'), false, '⤢ goes when zoomed far out');
  await page.evaluate(() => { const v = window.vellum; const s = v.state.sheets.find((q) => q.kind === 'view'); v.fit([s]); v.draw(); });
  await page.waitForTimeout(300);
  assert.strictEqual(await page.isVisible('#animOpen'), true, '🎬 comes back when the view is big again');

  assert.deepStrictEqual(errors, [], 'no page errors');
  await browser.close();
  console.log('ok model versions, lock, scaling');
})().catch((e) => { console.error(e); process.exit(1); });
