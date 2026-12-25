// Headless browser check of projects. Run: node "03 Projects/Drawing on Vellum/tests/smoke_projects.js" [screenshot dir]
// Pencil and finger input are real pointer and touch events. Speech is a stand-in that "hears" what the test says.
// The database is a stand-in that refuses columns the migration does not have; the live project is never contacted.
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
}
async function paste(page, reply) {
  await page.fill('#replyBox', JSON.stringify(reply));
  await page.click('#applyReply');
}
const ok = (name) => console.log('ok', name);

const projects = (page) => page.evaluate(() => window.vellum.prefs.projects.map((p) => [p.id, p.name, !!p.inDb]));
const openId = (page) => page.evaluate(() => window.vellum.prefs.invention);
const problems = (page) => page.locator('#errorList li').allTextContents();
const openProjects = async (page) => { if (await page.locator('#projectName').isHidden()) await page.click('#projectName >> xpath=ancestor::section//button[contains(@class,"panelHead")]'); };
const waitOpen = async (page, id) => { await page.waitForFunction((w) => window.vellum.prefs.invention === w && window.vellum.state.active.startsWith(w), id, { timeout: 8000 }); await page.waitForTimeout(300); };
const clean = (page) => page.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty) && window.vellum.state.entries.every((e) => !e.dirty), null, { timeout: 8000 });
const sheetsOf = (fake, board) => [...fake.db.vl_sheets.values()].filter((r) => r.board_id === board).map((r) => r.id).sort();

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const fake = fakeDatabase();
  const one = await device(browser, { width: 1194, height: 834 }, fake);
  const p = one.page;
  await openProjects(p);
  assert.deepStrictEqual(await p.locator('#invention option').allTextContents(), ['First project', 'Example: birdfeeder', 'Example: stationary bike', '＋ New project']);

  await p.selectOption('#invention', '+new');
  await p.waitForFunction(() => window.vellum.prefs.invention !== 'blank' && window.vellum.state.sheets.length === 2);
  const id = await openId(p);
  assert.ok(/^p[a-z0-9]+$/.test(id));
  await waitOpen(p, id);
  assert.deepStrictEqual(await p.evaluate(() => window.vellum.state.sheets.map((s) => s.id)), [`${id}-A`, `${id}-view`]);
  await p.fill('#projectName', 'Kite reel');
  await p.click('#renameProject');
  await draw(one, `${id}-A`, [[0.2, 0.4], [0.7, 0.4]]);
  assert.strictEqual(await p.locator('#projectList button[data-project="' + id + '"]').textContent(), 'Kite reel · on this device only');
  await p.selectOption('#invention', 'blank');
  await waitOpen(p, 'blank');
  await p.waitForTimeout(500);
  await p.reload();
  await p.waitForFunction(() => window.vellum);
  assert.deepStrictEqual((await projects(p)).map((x) => x[1]), ['First project', 'Kite reel']);
  ok('a new project has sheet A and a 3-D view, can be named, and stays on the device');

  await signIn(p);
  await p.click('#closeDrawer');
  await p.waitForFunction(() => window.vellum.prefs.projects.every((x) => x.inDb), null, { timeout: 8000 });
  await clean(p);
  assert.strictEqual(await openId(p), 'blank', 'saving the other project did not change the one on screen');
  assert.deepStrictEqual(sheetsOf(fake, id), [`${id}-A`, `${id}-view`]);
  assert.deepStrictEqual(sheetsOf(fake, 'blank'), ['blank-A', 'blank-view']);
  assert.deepStrictEqual([fake.db.vl_boards.get(id).name, fake.db.vl_models.get(id).name], ['Kite reel', 'Kite reel']);
  assert.strictEqual(fake.db.vl_sheets.get(`${id}-A`).strokes.length, 1);
  assert.strictEqual(fake.db.vl_sheets.get('blank-A').strokes.length, 0);
  assert.ok(fake.db.vl_sheets.get(`${id}-A`).preview.startsWith('data:image/jpeg'));
  assert.ok(![...fake.db.vl_boards.keys()].some((k) => k === 'birdfeeder' || k === 'bike'), 'examples never opened are not saved');
  ok('signing in saves every project kept on the device, each to its own board');

  await openProjects(p);
  await p.click(`#projectList button[data-project="${id}"]`);
  await waitOpen(p, id);
  await p.fill('#projectName', 'Kite reel two');
  await p.press('#projectName', 'Enter');
  await p.waitForFunction(() => window.vellum.prefs.projects.every((x) => !x.rename), null, { timeout: 8000 });
  assert.deepStrictEqual([fake.db.vl_boards.get(id).name, fake.db.vl_models.get(id).name], ['Kite reel two', 'Kite reel two']);
  await paste(p, { reply: 'A hub.', operations: [{ op: 'add', id: 'hub', shape: 'ball', color: 'red', center: [0, 0, 1], d: 2, sheet: 'A' }] });
  await p.click('#proposals .go');
  await clean(p);
  assert.deepStrictEqual([...fake.db.vl_ops.values()].map((r) => [r.model_id, r.status]), [[id, 'accepted']]);
  ok('a new name reaches both tables, and the parts belong to their project');

  const before = JSON.stringify([...fake.db.vl_sheets.values()].map((r) => [r.id, r.strokes, r.kind]).sort());
  const two = await device(browser, { width: 1180, height: 820 }, fake);
  const q = two.page;
  await signIn(q);
  await q.click('#closeDrawer');
  await q.waitForFunction((w) => window.vellum.prefs.projects.some((x) => x.id === w), id, { timeout: 8000 });
  await q.selectOption('#invention', id);
  await waitOpen(q, id);
  assert.deepStrictEqual(await q.evaluate(() => window.vellum.state.sheets.map((s) => s.id)), [`${id}-A`, `${id}-view`]);
  assert.strictEqual(await model(q).then((m) => m.count), 1);
  await show(q, `${id}-A`);
  await q.waitForFunction(() => !window.vellum.state.sheets[0].partial && window.vellum.state.sheets[0].strokes.length === 1, null, { timeout: 8000 });
  await q.waitForTimeout(3500);
  assert.strictEqual(JSON.stringify([...fake.db.vl_sheets.values()].map((r) => [r.id, r.strokes, r.kind]).sort()), before);
  await q.reload();
  await q.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  assert.strictEqual(await openId(q), id);
  assert.deepStrictEqual([await problems(q), await problems(p)], [[], []]);
  ok('a second device opens the project from the database without writing over it');

  const fake3 = fakeDatabase();
  for (const t of Object.keys(fake.db)) for (const [k, v] of fake.db[t]) fake3.db[t].set(k, v);
  const three = await device(browser, { width: 1180, height: 820 }, fake3);
  const r = three.page;
  await signIn(r);
  await r.click('#closeDrawer');
  await r.waitForFunction((w) => window.vellum.prefs.projects.some((x) => x.id === w), id, { timeout: 8000 });
  await r.waitForTimeout(800);
  const rows = fake3.db.vl_sheets.size;
  await three.context.unroute('https://*.supabase.co/**');
  await three.context.route('https://*.supabase.co/**', (route) => route.abort());
  await r.selectOption('#invention', id);
  await r.waitForFunction(() => /Are you online/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 });
  assert.deepStrictEqual([await openId(r), await r.inputValue('#invention'), fake3.db.vl_sheets.size], ['blank', 'blank', rows]);
  assert.strictEqual(await r.evaluate((w) => window.VL.store.get('state:' + w), id), undefined);
  ok('offline, a project not on the device is not opened and nothing is made in its place');

  for (const [name, size] of [['phone', { width: 390, height: 844 }], ['ipad-upright', { width: 820, height: 1180 }]]) {
    const d = await device(browser, size, fakeDatabase());
    if (await d.page.locator('#side').isHidden()) await d.page.click('#panelToggle');
    await openProjects(d.page);
    assert.ok(await d.page.locator('#newProject').isVisible());
    assert.strictEqual(await d.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
    await shot(d, 'projects-' + name);
    assert.deepStrictEqual(d.errors, []);
    await d.context.close();
  }
  await shot(one, 'projects-laptop');
  assert.deepStrictEqual([one.errors, two.errors, fake.problems], [[], [], []]);
  ok('no JavaScript errors, and no unknown columns');
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
