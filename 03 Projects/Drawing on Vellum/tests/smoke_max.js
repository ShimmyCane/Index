// Browser check of maximizing a sheet or a stack, on a phone, an iPad upright and a laptop.
// Run: node tests/smoke_max.js [screenshot dir]. The database is a stand-in; the live project is never contacted.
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

const view = (page) => page.evaluate(() => Object.assign({}, window.vellum.state.view));
const rectOf = (page, id) => page.evaluate((id) => { const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === id)); return { r, board: [document.querySelector('#board').clientWidth, document.querySelector('#board').clientHeight], top: document.querySelector('#board').offsetTop }; }, id);
const strokes = async (page, id) => (await sheet(page, id)).strokes;
async function fills(page, id, viewport) {
  const { r, board, top } = await rectOf(page, id);
  assert.deepStrictEqual([board[0], board[1], top], [viewport.width, viewport.height, 0], 'the board takes the whole window');
  assert.ok(r.body.x >= 0 && r.body.x + r.w <= viewport.width + 0.5 && r.body.y >= 60 && r.body.y + r.h <= viewport.height - 70, 'the whole sheet shows');
  assert.ok(viewport.width - r.w < 12 || viewport.height - r.h < 142, 'as large as it can be');
}
const gone = async (page) => { for (const s of ['header', '#side', '#gear']) assert.ok(!(await page.isVisible(s)), s + ' is out of the way'); };

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const A = 'blank-A', B = 'blank-B';
  for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['ipad', { width: 834, height: 1194 }], ['laptop', { width: 1366, height: 768 }]]) {
    const d = await device(browser, viewport, fakeDatabase()), p = d.page;
    await show(p, A);
    await draw(d, A, square(0.3, 0.3, 0.7, 0.7));
    await p.waitForTimeout(200);
    const before = await view(p);
    const open = await p.locator('#maxOpen').boundingBox();
    const a = await rectOf(p, A);
    assert.ok(open.width >= 48 && open.height >= 48, 'big enough for a finger');
    assert.ok(open.x + open.width <= a.r.x + a.r.w - 44, 'clear of the fold control');
    assert.ok(open.x > a.r.x + a.r.w / 2 && open.x + open.width <= viewport.width, 'upper right of the sheet');
    assert.ok(open.y + open.height <= a.r.body.y + a.top + 0.5, 'not over the paper');
    await shot(d, `max_${name}_board`);
    await p.click('#maxOpen');
    await p.waitForTimeout(200);
    await fills(p, A, viewport);
    await gone(p);
    assert.strictEqual(await p.isVisible('#maxOpen'), false);
    assert.ok(await p.isVisible('#maxClose') && await p.isVisible('#tools'));
    assert.strictEqual(await p.isVisible('#maxLayers button'), false);
    await draw(d, A, [[0.1, 0.1], [0.2, 0.15]]);
    assert.strictEqual((await strokes(p, A)).length, 2);
    await shot(d, `max_${name}_full`);

    // two fingers: much closer than the board ever goes, and a stroke there lands where the pencil was
    const mid = [viewport.width / 2, viewport.height / 2];
    for (let i = 0; i < 6; i++) await fingers(d, [[mid[0] - 20, mid[1]], [mid[0] + 20, mid[1]]], [[mid[0] - 150, mid[1]], [mid[0] + 150, mid[1]]]);
    const near = (await view(p)).z;
    assert.ok(near > 8 && near / before.z > 8, `zoomed in far (${near.toFixed(1)})`);
    const px = [[mid[0] - 60, mid[1]], [mid[0] + 60, mid[1] + 40]];
    await pencilAt(d, px);
    const fine = (await strokes(p, A))[2];
    const at = await screen(p, A, fine.pts[0][0], fine.pts[0][1]);
    assert.ok(Math.hypot(at[0] - px[0][0], at[1] - px[0][1]) < 2, 'the stroke is under the pencil');
    await shot(d, `max_${name}_near`);
    await p.click('[data-tool="erase"]');
    await pencilAt(d, [px[0], [px[0][0] + 2, px[0][1] + 1]]);
    assert.strictEqual((await strokes(p, A)).length, 2, 'erase works close up');
    await p.click('[data-tool="pencil"]');

    // what is kept on this device is the board view, not the maximized one
    await p.waitForTimeout(600);
    const kept = await p.evaluate(() => window.VL.store.get('state:blank').then((s) => s.view));
    assert.deepStrictEqual(kept, before);

    await p.click('#fit');
    await fills(p, A, viewport);
    await p.click('#maxClose');
    await p.waitForTimeout(200);
    assert.deepStrictEqual(await view(p), before, 'exactly the earlier view');
    assert.ok(await p.isVisible('header') && await p.isVisible('#gear') && !(await p.isVisible('#maxBar')));
    await p.click('#maxOpen');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    assert.deepStrictEqual(await view(p), before, 'Escape goes back too');
    assert.ok(await p.isVisible('header'));
    ok(`${name}: a sheet fills the screen, draws, zooms far in, erases, and goes back`);

    // a stack: all layers, drawing on the top one or the chosen one
    await p.click('#addSheet');
    await p.waitForTimeout(200);
    await draw(d, B, [[0.2, 0.2], [0.8, 0.8]]);
    await p.evaluate(() => { const s = document.querySelector('#layBase'); s.value = 'blank-A'; });
    await p.evaluate(() => document.querySelector('#layOver').click());
    await p.waitForTimeout(300);
    assert.strictEqual((await sheet(p, B)).rect.on, A);
    const stacked = await view(p);
    await p.click('#maxOpen');
    await p.waitForTimeout(200);
    await fills(p, B, viewport);
    assert.deepStrictEqual(await p.locator('#maxLayers button').allTextContents(), ['A', 'B']);
    const count = async () => [(await strokes(p, A)).length, (await strokes(p, B)).length];
    const start = await count();
    await draw(d, B, [[0.15, 0.8], [0.3, 0.85]]);
    assert.deepStrictEqual(await count(), [start[0], start[1] + 1], 'the top layer takes the stroke');
    await p.click('#maxLayers [data-layer="blank-A"]');
    await p.waitForTimeout(150);
    await draw(d, A, [[0.6, 0.15], [0.8, 0.2]]);
    assert.deepStrictEqual(await count(), [start[0] + 1, start[1] + 1], 'the chosen layer takes the stroke');
    await shot(d, `max_${name}_stack`);
    await p.click('#maxClose');
    await p.waitForTimeout(200);
    assert.deepStrictEqual(await view(p), stacked);
    ok(`${name}: a stack fills the screen, drawing on the top or the chosen layer`);

    // a 3-D view, live
    const viewId = await p.evaluate(() => window.vellum.state.sheets.find((s) => s.kind === 'view').id);
    await show(p, viewId);
    const at3 = await rectOf(p, viewId);
    await p.mouse.click(at3.r.x + at3.r.w / 3, at3.r.y + at3.r.bar / 2 + at3.top);
    await p.waitForTimeout(450);
    const was3 = await view(p);
    await p.click('#maxOpen');
    await p.waitForTimeout(300);
    await fills(p, viewId, viewport);
    const live = await p.locator('#live3d').boundingBox(), r3 = (await rectOf(p, viewId)).r;
    assert.ok(Math.abs(live.width - r3.w) < 2 && Math.abs(live.y - r3.body.y) < 2, 'the live 3-D view is the big one');
    await shot(d, `max_${name}_3d`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    assert.deepStrictEqual(await view(p), was3);
    assert.deepStrictEqual(d.errors, []);
    ok(`${name}: a 3-D view fills the screen`);
    await d.context.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
