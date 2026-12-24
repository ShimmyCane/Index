// Browser check of the roll of sheets: move, overlap, fold, see-through, the Sheets panel, extra views, speed.
// Run: node tests/smoke_board.js [screenshot dir]
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const PAGE = 'file://' + encodeURI(path.join(root, 'index.html'));
const shots = process.argv[2];
const sql = fs.readdirSync(path.join(root, 'supabase')).filter((f) => /^\d.*\.sql$/.test(f)).map((f) => fs.readFileSync(path.join(root, 'supabase', f), 'utf8')).join('\n');
const columns = Object.fromEntries([...sql.matchAll(/create table if not exists public\.(vl_\w+) \(([\s\S]*?)\n\);/g)]
  .map(([, t, body]) => [t, new Set(body.split('\n').map((l) => l.trim().split(' ')[0]).filter((w) => w && w !== 'constraint'))]));

function fakeDatabase() {
  const db = { vl_boards: new Map(), vl_models: new Map(), vl_sheets: new Map(), vl_ops: new Map(), vl_notes: new Map(), vl_key_profiles: new Map() };
  const problems = [];
  async function handle(route) {
    const req = route.request(), url = new URL(req.url());
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: body === undefined ? '' : JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return json(200);
    if (url.pathname.startsWith('/auth/')) return json(200, { access_token: 'a', refresh_token: 'r' });
    if (url.pathname.startsWith('/storage/')) return json(200, {});
    const table = url.pathname.split('/').pop();
    if (!db[table]) { problems.push('unknown table ' + table); return json(404, { message: 'no table' }); }
    if (req.method() === 'POST') {
      const ignore = (req.headers().prefer || '').includes('ignore-duplicates');
      for (const r of [].concat(req.postDataJSON())) {
        for (const k of Object.keys(r)) if (!columns[table].has(k)) problems.push(`${table} has no column ${k}`);
        if (!(ignore && db[table].has(r.id))) db[table].set(r.id, Object.assign({}, db[table].get(r.id), r));
      }
      return json(201);
    }
    let rows = [...db[table].values()];
    for (const [k, v] of url.searchParams) if (v.startsWith('eq.')) rows = rows.filter((r) => String(r[k]) === v.slice(3));
    const select = url.searchParams.get('select');
    if (select && select !== '*') {
      for (const k of select.split(',')) if (!columns[table].has(k)) problems.push(`${table} has no column ${k}`);
      rows = rows.map((r) => Object.fromEntries(select.split(',').map((k) => [k, r[k] === undefined ? null : r[k]])));
    }
    return json(200, rows);
  }
  return { db, problems, handle };
}

function fakeSpeech() {
  const Speech = class {
    start() { window.__speech = this; }
    stop() { setTimeout(() => this.onend && this.onend(), 10); }
  };
  window.SpeechRecognition = window.webkitSpeechRecognition = Speech;
  window.__say = (text) => window.__speech.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
}

async function device(browser, viewport, fake, extra) {
  const context = await browser.newContext(Object.assign({ viewport, hasTouch: true, permissions: ['microphone', 'clipboard-read', 'clipboard-write'] }, extra));
  await context.route('https://*.supabase.co/**', fake.handle);
  await context.addInitScript(fakeSpeech);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(PAGE);
  await page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  const cdp = await context.newCDPSession(page);
  return { context, page, cdp, errors };
}

// Where a point on a sheet (inches) is on the screen.
const screen = (page, id, u, v) => page.evaluate(([id, u, v]) => {
  const s = window.vellum.state.sheets.find((x) => x.id === id), r = window.vellum.screenRect(s), k = r.body.w / s.win.w;
  return [r.body.x + (u - s.win.u0) * k, r.body.y + (v - s.win.v0) * k + document.querySelector('#board').offsetTop];
}, [id, u, v]);
const show = async (page, id) => {
  await page.evaluate((id) => { window.vellum.fit(window.vellum.state.sheets.filter((s) => s.id === id)); }, id);
  await page.waitForTimeout(150);
};
// Choose a sheet the way a person does: a tap on its title.
async function choose(d, id) {
  await show(d.page, id);
  const at = await d.page.evaluate((id) => { const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === id)); return [r.x + r.w / 2, r.y + r.body.y - r.y - 8 + document.querySelector('#board').offsetTop]; }, id);
  await d.page.mouse.click(at[0], at[1]);
  await d.page.waitForTimeout(450);
}
async function pencilAt(d, px) {
  const send = (type, [x, y], buttons) => d.cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: 0.5 });
  await send('mousePressed', px[0], 1);
  for (let i = 1; i < px.length; i++) for (let j = 1; j <= 8; j++) await send('mouseMoved', [px[i - 1][0] + (px[i][0] - px[i - 1][0]) * j / 8, px[i - 1][1] + (px[i][1] - px[i - 1][1]) * j / 8], 1);
  await send('mouseReleased', px[px.length - 1], 0);
}
// Draw at places on the paper, given as fractions of the sheet (0 0 is the top left).
async function draw(d, id, fractions) {
  const px = await d.page.evaluate(([id, f]) => {
    const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === id)), top = document.querySelector('#board').offsetTop;
    return f.map(([a, b]) => [r.body.x + a * r.body.w, r.body.y + b * r.body.h + top]);
  }, [id, fractions]);
  await pencilAt(d, px);
}
const ring = (cx, cy, r) => Array.from({ length: 17 }, (_, i) => [cx + r * Math.sin(i / 16 * 2 * Math.PI), cy - r * Math.cos(i / 16 * 2 * Math.PI) * 640 / 460]);
const square = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0 + 0.005]];
async function fingers(d, from, to) {
  const at = (t) => from.map((p, i) => ({ x: p[0] + (to[i][0] - p[0]) * t, y: p[1] + (to[i][1] - p[1]) * t, id: i }));
  await d.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let j = 1; j <= 6; j++) await d.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(j / 6) });
  await d.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const model = (page) => page.evaluate(() => {
  const m = window.VL.replay(window.vellum.state.entries);
  return { parts: m.parts.map((o) => o.id), count: m.parts.length, rev: window.VL.revision(window.vellum.state.entries) };
});
const sheet = (page, id) => page.evaluate((id) => { const s = window.vellum.state.sheets.find((x) => x.id === id); return JSON.parse(JSON.stringify(Object.assign({}, s, { thumb: undefined }))); }, id);
const sheetList = (page) => page.evaluate(() => window.vellum.state.sheets.map((s) => `${s.letter || s.kind}:${s.kind}`));
const switchTo = async (page, which) => { await page.selectOption('#invention', which); await page.waitForFunction((w) => window.vellum.prefs.invention === w && window.vellum.state.active.startsWith(w), which); await page.waitForTimeout(200); };
const shot = async (d, name) => { if (shots) { await d.page.waitForTimeout(500); await d.page.screenshot({ path: path.join(shots, name + '.png') }); } };
const calm = (page) => page.waitForFunction(() => document.querySelector('#toast').hidden, null, { timeout: 8000 });
async function signIn(page) {
  await page.click('#gear');
  await page.fill('#email', 'someone@example.com');
  await page.fill('#password', 'not-a-real-password');
  await page.click('#signIn button');
  await page.click('#closeDrawer');
}
const ok = (name) => console.log('ok', name);
const rectOf = (page, id) => page.evaluate((id) => window.vellum.state.sheets.find((s) => s.id === id).rect, id);
// A point on a title bar (or a given place on a sheet) in the page.
const titleAt = (page, id, f) => page.evaluate(([id, f]) => {
  const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === id)), top = document.querySelector('#board').offsetTop;
  return [r.x + r.w * f, r.y + r.bar / 2 + top];
}, [id, f === undefined ? 0.4 : f]);
const wholeBoard = async (page) => { await page.evaluate(() => window.vellum.fit(window.vellum.state.sheets)); await page.waitForTimeout(150); };
async function dragTitle(d, id, dx, dy, kind) {
  const [x, y] = await titleAt(d.page, id);
  if (kind === 'touch') await fingers(d, [[x, y]], [[x + dx, y + dy]]);
  else if (kind === 'pen') await pencilAt(d, [[x, y], [x + dx, y + dy]]);
  else { await d.page.mouse.move(x, y); await d.page.mouse.down(); await d.page.mouse.move(x + dx, y + dy, { steps: 8 }); await d.page.mouse.up(); }
  await d.page.waitForTimeout(450);
}
const tap = async (page, at) => { await page.mouse.click(at[0], at[1]); await page.waitForTimeout(450); };
const painted = (page, x, y) => page.evaluate(([x, y]) => { const c = document.querySelector('#board'), k = c.width / c.clientWidth; return [...c.getContext('2d').getImageData(Math.round(x * k), Math.round((y - c.offsetTop) * k), 1, 1).data.slice(0, 3)]; }, [x, y]);

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const fake = fakeDatabase();
  const d = await device(browser, { width: 1194, height: 834 }, fake);
  const p = d.page;
  await p.selectOption('#invention', 'birdfeeder');
  await p.waitForFunction(() => window.vellum.state.active === 'birdfeeder-A');
  await p.waitForTimeout(300);
  const A = 'birdfeeder-A', B = 'birdfeeder-B', C = 'birdfeeder-C', D3 = 'birdfeeder-view';
  await wholeBoard(p);

  for (const kind of ['mouse', 'pen', 'touch']) {
    const before = await rectOf(p, C), z = await p.evaluate(() => window.vellum.state.view.z);
    await dragTitle(d, C, 40, 20, kind);
    const after = await rectOf(p, C);
    assert.ok(Math.abs(after.x - before.x - 40 / z) < 3 && Math.abs(after.y - before.y - 20 / z) < 3, kind + ' ' + JSON.stringify([before, after]));
  }
  ok('a sheet is dragged by its title with the mouse, the Pencil and a finger');

  // Lay C over A, then tap A where it still shows: A comes to the front.
  await p.evaluate(([C]) => { window.vellum.state.sheets.find((s) => s.id === C).rect = { x: 200, y: 150, z: 5 }; window.vellum.draw(); }, [C]);
  await p.waitForTimeout(200);
  await tap(p, await titleAt(p, A, 0.15));
  assert.ok((await rectOf(p, A)).z > 5, 'raised');
  ok('tapping a covered sheet brings it to the front');

  const vr = await titleAt(p, D3);
  await tap(p, vr);
  assert.ok(await p.locator('#live3d').isVisible());
  await p.evaluate(([C]) => { window.vellum.state.sheets.find((s) => s.id === C).rect = { x: 900, y: 150, z: 99 }; window.vellum.draw(); }, [C]);
  await p.waitForTimeout(200);
  assert.ok(await p.locator('#live3d').isHidden(), 'no live 3-D over a sheet that lies on top');
  await tap(p, await titleAt(p, D3, 0.15));
  assert.ok(await p.locator('#live3d').isVisible(), 'raised again, live again');
  ok('the live 3-D view never covers a sheet lying on it');

  await p.click('#side .panelHead:has(#sheetCount)');
  await p.click('#spread');
  await p.waitForTimeout(300);
  const row = (id) => p.locator(`#sheetList li[data-id="${id}"] button`);
  await tap(p, await titleAt(p, B, 0.3));
  const corner = await titleAt(p, B, 1);
  await tap(p, [corner[0] - 8, corner[1]]);
  assert.strictEqual((await rectOf(p, B)).folded, true);
  await p.waitForTimeout(400);
  assert.strictEqual(await p.evaluate((B) => window.vellum.cache.has(B), B), false, 'no picture is kept for a folded sheet');
  const shown = await p.evaluate((B) => window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === B)), B);
  assert.strictEqual(shown.h, 0);
  await row(B).nth(1).click();
  assert.strictEqual((await rectOf(p, B)).folded, false);
  ok('the control on a title folds a sheet to its name; the panel unfolds it');

  // A sheet of the roll laid over the feeder: see-through shows what is under it.
  await p.evaluate(() => window.vellum.addSheet());
  const E = 'birdfeeder-D';
  await p.evaluate(([E]) => { const s = window.vellum.state.sheets; s.find((q) => q.id === E).rect = { x: 0, y: 0, z: 200 }; window.vellum.state.active = E; window.vellum.fit(s.filter((q) => q.id === E || q.id === 'birdfeeder-A')); }, [E]);
  await p.waitForTimeout(400);
  const spots = await p.evaluate((E) => { const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === E)), top = document.querySelector('#board').offsetTop; const out = []; for (let i = 2; i < 19; i++) for (let j = 2; j < 19; j++) out.push([r.body.x + r.w * i / 20, r.body.y + r.h * j / 20 + top]); return out; }, E);
  const colours = async () => { const out = new Set(); for (const [x, y] of spots) out.add((await painted(p, x, y)).join()); return out.size; };
  const opaque = await colours();
  await row(E).nth(2).click();
  await p.waitForTimeout(400);
  assert.strictEqual((await rectOf(p, E)).see, true);
  assert.ok(await colours() > opaque + 2, 'the sheet underneath shows through');
  if (shots) await p.screenshot({ path: path.join(shots, 'trace.png') });
  ok('a see-through sheet shows what lies under it');

  await p.click('#foldOthers');
  assert.strictEqual(await p.evaluate(() => window.vellum.state.sheets.filter((s) => s.rect.folded).length), 4);
  await p.click('#unfoldAll');
  await p.click('#stagger');
  await p.waitForTimeout(400);
  if (shots) await p.screenshot({ path: path.join(shots, 'stagger.png') });
  await p.click('#addView');
  await p.waitForTimeout(400);
  const views = await p.evaluate(() => window.vellum.state.sheets.filter((s) => s.kind === 'view').map((s) => [s.id, s.rect.cam]));
  assert.ok(views.length === 2 && views[1][1], JSON.stringify(views));
  const box = await p.locator('#live3d').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down();
  await p.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 6 }); await p.mouse.up();
  await p.waitForTimeout(400);
  assert.ok((await rectOf(p, views[1][0])).cam.theta !== views[1][1].theta, 'the view keeps its own angle');
  ok('fold others, unfold all, stagger, and a second 3-D view with its own angle');

  // Sixty and more sheets: only what is on screen costs anything.
  await p.evaluate(() => { for (let i = 0; i < 64; i++) window.vellum.addSheet(); });
  await p.click('#spread');
  await p.waitForTimeout(6000);
  const time = () => p.evaluate(async () => { const t = []; for (let i = 0; i < 20; i++) { window.vellum.draw(); await new Promise(requestAnimationFrame); await new Promise((r) => setTimeout(r, 0)); t.push(window.vellum.stats().paintMs); } t.sort((a, b) => a - b); return { sheets: window.vellum.state.sheets.length, median: +t[10].toFixed(2), worst: +t[19].toFixed(2), pictures: [...window.vellum.cache.values()].filter((h) => h.preview).length }; });
  const all = await time();
  console.log('whole board', JSON.stringify(all));
  if (shots) await p.screenshot({ path: path.join(shots, 'sixty.png') });
  await p.evaluate(() => window.vellum.fit([window.vellum.state.sheets.find((s) => s.letter === 'M')]));
  await p.waitForTimeout(1500);
  const near = await time();
  console.log('one sheet', JSON.stringify(near));
  await p.click('#foldOthers');
  await wholeBoard(p);
  await p.waitForTimeout(500);
  console.log('all folded', JSON.stringify(await time()));
  assert.ok(all.sheets >= 68 && all.median < 50 && near.median < 50 && near.pictures <= 11, JSON.stringify([all, near]));
  await p.click('#unfoldAll');
  ok('70 sheets paint quickly and keep few pictures');

  // The database stand-in: fold and order travel; moving a sheet not loaded yet keeps its drawing.
  await p.selectOption('#invention', 'bike');
  await p.waitForFunction(() => window.vellum.state.active === 'bike-A');
  await p.waitForTimeout(300);
  await show(p, 'bike-A');
  await draw(d, 'bike-A', [[0.1, 0.1], [0.3, 0.1]]);
  await signIn(p);
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty), null, { timeout: 8000 });
  const e = await device(browser, { width: 1180, height: 820 }, fake);
  await e.page.selectOption('#invention', 'bike');
  await e.page.waitForFunction(() => window.vellum.state.active === 'bike-A');
  await signIn(e.page);
  await e.page.waitForFunction(() => window.vellum.state.sheets.filter((s) => s.partial).length >= 3, null, { timeout: 8000 });
  await e.page.evaluate(() => { window.vellum.state.sheets.find((s) => s.id === 'bike-A').rect = { x: 0, y: 0, folded: true }; });
  await e.page.evaluate(() => { const s = window.vellum.state.sheets.find((s) => s.id === 'bike-A'); window.vellum.state.active = s.id; });
  await wholeBoard(e.page);
  await dragTitle(e, 'bike-A', 0, 120, 'mouse');
  await e.page.waitForTimeout(3500);
  const row1 = fake.db.vl_sheets.get('bike-A');
  assert.ok(row1.rect.folded && row1.rect.y > 50 && row1.strokes.length === 1, JSON.stringify([row1.rect, row1.strokes.length]));
  await p.evaluate(() => window.vellum.syncSheets());
  assert.strictEqual((await rectOf(p, 'bike-A')).folded, true);
  assert.deepStrictEqual(fake.problems, []);
  ok('folding and order sync to a second device, and a sheet not loaded yet keeps its drawing');

  for (const [name, at] of [['phone', { width: 390, height: 844 }]]) {
    const f = await device(browser, at, fakeDatabase());
    await f.page.click('#panelToggle');
    await f.page.click('#side .panelHead:has(#sheetCount)');
    assert.ok(await f.page.locator('#sheetList li').first().isVisible());
    assert.strictEqual(await f.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
    assert.deepStrictEqual(f.errors, [], name);
    ok(name + ': the Sheets panel opens and fits');
  }
  assert.deepStrictEqual(d.errors.concat(e.errors), []);
  ok('no JavaScript errors');
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
