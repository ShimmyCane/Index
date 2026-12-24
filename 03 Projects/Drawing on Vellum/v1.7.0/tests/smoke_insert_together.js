// A photo, a sketch detail and a splat on ONE sheet in the real page: the paths smoke_insert, smoke_detail and
// smoke_splat each stand in for. Turn a splat that is on a sheet, opacity, order, maximize, the Pencil on top, a
// reload, what the AI is told, and a visit to V0.12. The database is a stand-in; the live project is never contacted.
// Run: node tests/smoke_insert_together.js [screenshot dir] [width]
const assert = require('assert');
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + encodeURI(path.join(__dirname, '..', 'index.html')), shots = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : null;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const SKETCH = { id: 'sk1', name: 'Sill detail', scale: '3"=1\'-0"', tags: 'sill', updated_at: '2026-12-01T00:00:00Z', thumb: null, source: null,
  items: [[[0, 0], [4, 0]], [[4, 0], [4, 2]], [[4, 2], [0, 2]], [[0, 2], [0, 0]], [[0, 0], [4, 2]]].map((pts) => ({ kind: 'stroke', pts })).concat([{ kind: 'note', at: [2.4, 0.7], text: 'Slope to drain', size: 0.09 }]) };
const SIZES = [[1366, 900], [820, 1180], [390, 844]].filter(([w]) => !process.argv[3] || w === Number(process.argv[3]));

async function run(browser, [width, height]) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true }), tables = {}, files = new Set();
  await context.route('https://*.supabase.co/**', async (r) => {
    const q = r.request(), u = new URL(q.url()), send = (b) => r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(b) });
    if (q.method() === 'OPTIONS') return send({});
    if (u.pathname.startsWith('/auth/')) return send({ access_token: 'a', refresh_token: 'r' });
    if (u.pathname.startsWith('/storage/')) { if (q.method() === 'POST') files.add(u.pathname.split('vl-media/')[1]); return send({}); }
    const t = u.pathname.split('/').pop();
    if (t === 'sketch_details') { assert.strictEqual(q.method(), 'GET', 'the sketch library is only read'); return send([SKETCH]); }
    const m = tables[t] || (tables[t] = new Map());
    if (q.method() === 'POST') { for (const row of [].concat(q.postDataJSON())) m.set(row.id, Object.assign({}, m.get(row.id), row)); return send([]); }
    return send([...m.values()].filter((row) => [...u.searchParams].every(([k, v]) => !v.startsWith('eq.') || String(row[k]) === v.slice(3))));
  });
  await context.route('https://shimmycane.github.io/**', (r) => r.abort());
  const p = await context.newPage(), errors = [], T = `${width}px`;
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  const ready = () => p.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  await p.goto(PAGE); await ready();
  const shot = async (n) => { if (shots) { await p.waitForTimeout(300); await p.screenshot({ path: path.join(shots, `together_${width}_${n}.png`) }); } };
  const list = () => p.evaluate(() => JSON.parse(JSON.stringify(window.vellum.state.sheets.find((s) => s.id === 'blank-A').rect.pics || [])));
  const many = (n) => p.waitForFunction((k) => (window.vellum.state.sheets.find((s) => s.id === 'blank-A').rect.pics || []).length === k, n, { timeout: 60000 });
  const until = async (f, what) => { for (let i = 0; i < 60; i++) { if (await f()) return; await p.waitForTimeout(100); } assert.fail(`${T}: ${what}`); };   // the page paints on the next frame
  const fit = () => p.evaluate(() => { const v = window.vellum; v.fit([v.state.sheets.find((s) => s.id === 'blank-A')]); });
  const hash = () => p.evaluate(() => { const c = document.querySelector('#board'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 52) h = (h * 31 + d[i]) | 0; return h; });
  await p.click('#gear'); await p.fill('#email', 'someone@example.com'); await p.fill('#password', 'not-a-real-password'); await p.click('#signIn button');
  await p.waitForFunction(() => /ON|SAV/i.test(document.body.innerText)); await p.keyboard.press('Escape');
  if (await p.isVisible('#gearClose').catch(() => false)) await p.click('#gearClose');
  await fit();

  // 1. A photo through the Photo button's file input, wide and tall.
  const photo = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1500; c.height = 2000; const g = c.getContext('2d'); g.fillStyle = '#7fb2d8'; g.fillRect(0, 0, 1500, 2000); g.fillStyle = '#b5653a'; g.fillRect(250, 900, 1000, 1100); g.fillStyle = '#5b3a24'; g.beginPath(); g.moveTo(120, 900); g.lineTo(750, 350); g.lineTo(1380, 900); g.fill(); return c.toDataURL('image/jpeg', 0.8).split(',')[1]; });
  await p.setInputFiles('#insertFile', { name: 'house.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(photo, 'base64') }); await many(1);
  const win = await p.evaluate(() => window.vellum.state.sheets.find((s) => s.id === 'blank-A').win), one = (await list())[0];
  assert.ok(one.v >= win.v0 && one.v + one.h <= win.v0 + win.h, `${T}: a tall photo fits on the sheet`);

  // 2. A detail from the library.
  await p.click('#chestOpen'); await p.click('#insertOpen'); await p.click('#insertDetail'); await p.click('.dl-card[data-id="sk1"]'); await p.waitForSelector('.dl-put:not([disabled])');
  const bar = await p.locator('.dl-head').boundingBox(); assert.ok(bar.width <= width && await p.evaluate(() => getComputedStyle(document.querySelector('.dl-head')).position !== 'fixed'), `${T}: the library keeps its own title bar`);
  const facts = await p.textContent('.dl-dialog, [role="dialog"]:has(.dl-put)');
  await shot('library'); await p.click('.dl-put:not([disabled])'); await many(2);
  const on = (await list())[1], said = /Real size: (.+?) by (.+?)(?=Scale|$)/.exec(facts), inches = (t) => p.evaluate((x) => window.VL.pics.inches(x), t.trim());
  assert.ok(said && Math.abs(await inches(said[1]) - on.w) < 0.1 && Math.abs(await inches(said[2]) - on.h) < 0.1, `${T}: on the sheet it is the size the library says: ${said && said.slice(1)} against ${on.w} by ${on.h}`);
  await until(async () => (await p.isVisible('#pickBar')) && (await p.textContent('#pickName')) === 'Sill detail', 'the detail is picked'); assert.ok(!(await p.isVisible('#pickHandle')), `${T}: a detail keeps its true size, so it has no resize handle`);

  // 3. A splat from the list, turned a little, then put on the sheet.
  await p.click('#chestOpen'); await p.click('#insertOpen'); await p.click('#insertSplat'); await p.click('.splat-list button');
  const loaded = () => p.waitForFunction(() => { const v = document.querySelector('.splat-viewer'); return !v.hidden && document.querySelector('.splat-stage canvas') && !document.querySelector('[data-part="progressText"]').textContent.trim(); }, null, { timeout: 90000 });
  await loaded(); await shot('splat');
  const head = await p.locator('.splat-head').boundingBox(), frame = await p.locator('.splat-box').boundingBox();
  assert.ok(head.y >= frame.y - 1 && head.width <= frame.width + 1, `${T}: the splat window keeps its own title bar`);
  await p.click('[data-act="sheet"]'); await many(3);
  let all = await list();
  assert.deepStrictEqual(all.map((q) => q.kind), ['photo', 'detail', 'splat'], `${T}: three kinds on one sheet`);
  await p.waitForFunction(() => document.querySelector('.splat-dialog').hidden); await fit(); await shot('three');

  // 4. Turn: the same picture, another angle, still three.
  assert.ok(await p.isVisible('#pickTurn'), `${T}: a splat can be turned`);
  const cam = JSON.stringify(all[2].from.camera);
  await p.click('#pickTurn'); await loaded();
  const b = await p.locator('.splat-stage canvas').boundingBox();
  await p.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5); await p.mouse.down(); await p.mouse.move(b.x + b.width * 0.75, b.y + b.height * 0.55, { steps: 6 }); await p.mouse.up();
  await p.waitForTimeout(500); await p.click('[data-act="sheet"]');
  await p.waitForFunction((c) => { const l = window.vellum.state.sheets.find((s) => s.id === 'blank-A').rect.pics; return l.length === 3 && JSON.stringify(l[2].from.camera) !== c; }, cam, { timeout: 60000 });
  all = await list(); await p.waitForFunction(() => document.querySelector('.splat-dialog').hidden);

  // 5. Opacity and order.
  await p.waitForTimeout(400); const was = await hash();
  await p.evaluate(() => { const e = document.querySelector('#pickFade'); e.value = 30; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  assert.strictEqual((await list())[2].fade, 0.3); await until(async () => (await hash()) !== was, 'opacity shows');
  await p.click('#pickBack'); assert.strictEqual((await list())[0].kind, 'splat', `${T}: to back`);
  await p.click('#pickFront'); assert.strictEqual((await list())[2].kind, 'splat', `${T}: to front`);
  await p.click('#pickDone'); await until(async () => !(await p.isVisible('#pickBar')), 'Done puts the bar away');

  // 6. Maximized: pick and move a picture there.
  await p.click('#maxOpen'); await p.waitForTimeout(400); await p.click('[data-tool="hand"]');
  const at = await p.evaluate(() => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === 'blank-A'), r = v.screenRect(s), q = s.rect.pics[2], k = r.body.w / s.win.w; return [r.body.x + (q.u + q.w / 2 - s.win.u0) * k, r.body.y + (q.v + q.h / 2 - s.win.v0) * k + document.querySelector('#board').offsetTop]; });
  await p.mouse.click(...at); assert.ok(await p.evaluate(() => (window.vellum.inserts.picked() || {}).kind === 'splat'), `${T}: a tap picks a picture when maximized`);
  await p.mouse.move(...at); await p.mouse.down(); await p.mouse.move(at[0] + 40, at[1] + 10, { steps: 5 }); await p.mouse.up();
  assert.ok((await list())[2].u > all[2].u, `${T}: and it moves`); await shot('max');
  await p.click('#pickDone'); await p.click('#maxClose'); await p.waitForTimeout(300);

  // 7. The Pencil draws over a picture, and does not drag it.
  const where = async () => JSON.stringify((await list()).map((q) => [q.id, q.u, q.v, q.w, q.h])), before = await where(), cdp = await context.newCDPSession(p);
  await p.click('[data-tool="pencil"]'); await fit(); await p.waitForTimeout(200);
  const c = await p.evaluate(() => { const v = window.vellum, r = v.screenRect(v.state.sheets.find((x) => x.id === 'blank-A')); return [r.body.x + r.body.w / 2, r.body.y + r.body.h / 2 + document.querySelector('#board').offsetTop]; });
  const pen = (type, x, y, buttons) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: 0.5 });
  await pen('mousePressed', c[0] - 60, c[1], 1); for (let i = 1; i <= 10; i++) await pen('mouseMoved', c[0] - 60 + i * 12, c[1] + i * 3, 1); await pen('mouseReleased', c[0] + 60, c[1] + 30, 0);
  assert.strictEqual(await p.evaluate(() => window.vellum.state.sheets.find((s) => s.id === 'blank-A').strokes.length), 1, `${T}: the Pencil draws over a picture`);
  assert.strictEqual(await where(), before, `${T}: without moving it`);

  // 8. What the AI is told.
  const told = await p.evaluate(() => JSON.stringify(window.vellum.boardPackage()));
  for (const n of ['house', 'Sill detail', 'Birdfeeder']) assert.ok(told.includes(n), `${T}: the AI is told about ${n}`);

  // 9. Saved once each; a reload and a visit to V0.12 change nothing.
  await p.evaluate(() => window.vellum.syncSheets()); all = await list();
  assert.ok(all.every((q) => q.sent), `${T}: all three are in the bucket`); assert.strictEqual(files.size, 3);
  assert.strictEqual(tables.vl_sheets.get('blank-A').rect.pics.length, 3, `${T}: and on the saved sheet`);
  const kept = JSON.stringify(all.map((q) => q.id)); await p.waitForTimeout(500);
  await p.goto(PAGE.replace('index.html', 'v0.12/index.html')); await ready();
  await p.evaluate(() => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === 'blank-A'); s.rect = Object.assign({}, s.rect, { x: s.rect.x + 10 }); s.dirty = true; v.autosave(); }); await p.waitForTimeout(700);
  await p.goto(PAGE); await ready(); await p.waitForTimeout(600);
  assert.strictEqual(JSON.stringify((await list()).map((q) => q.id)), kept, `${T}: pictures survive a visit to V0.12`);
  await fit(); await p.waitForTimeout(400); await shot('back');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${T}: no sideways scroll`);
  assert.deepStrictEqual(errors, [], `${T}: no errors`);
  await context.close(); console.log(`ok ${T}`);
}
(async () => { const b = await chromium.launch(); const res = await Promise.allSettled(SIZES.map((s) => run(b, s))); await b.close(); const bad = res.filter((r) => r.status === 'rejected'); for (const r of bad) console.error(String(r.reason && r.reason.stack).slice(0, 900)); console.log(bad.length ? `${bad.length} size(s) failed` : 'smoke_insert_together: all checks passed'); process.exit(bad.length ? 1 : 0); })();
