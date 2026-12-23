// Browser check of trace paper: laying a sheet over another, moving, drawing, syncing and lifting off.
// Run: node tests/smoke_overlay.js [screenshot dir]. The database is a stand-in; the live project is never contacted.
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

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const fake = fakeDatabase();
  const d = await device(browser, { width: 1194, height: 834 }, fake), p = d.page;
  const A = 'blank-A', B = 'blank-B';
  const get = (page) => page.evaluate(([A, B]) => window.vellum.state.sheets.filter((s) => s.id === A || s.id === B).map((s) => ({ kind: s.kind, rect: s.rect, win: s.win, strokes: s.strokes.map((k) => k.pts) })), [A, B]);
  await p.click('#side .panelHead:has(#sheetCount)');
  await show(p, A);
  await draw(d, A, square(0.3, 0.3, 0.7, 0.7));
  await p.fill('#note', 'This is a plan.');
  await p.click('#addSheet');
  await p.waitForTimeout(200);
  await draw(d, B, [[0.2, 0.2], [0.8, 0.8]]);
  const before = (await get(p))[1].strokes[0];
  assert.strictEqual(await p.inputValue('#layBase'), A);
  await p.click('#layOver');
  let [a, b] = await get(p);
  assert.deepStrictEqual([b.rect.on, b.rect.see, b.rect.x, b.rect.y], [A, true, a.rect.x, a.rect.y]);
  assert.deepStrictEqual(b.win, a.win);
  assert.deepStrictEqual(b.strokes[0], before);
  assert.ok((await p.textContent('#sheetList')).includes('B · on A'));
  ok('Lay over puts B on A at the same scale, with its strokes at the same inches');

  await show(p, A);
  await draw(d, B, [[0.3, 0.6], [0.7, 0.6]]);
  [a, b] = await get(p);
  assert.deepStrictEqual([a.strokes.length, b.strokes.length], [1, 2]);
  ok('drawing goes on the top sheet');

  const at = await p.evaluate((id) => { const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === id)); return [r.x + 60, r.y + r.bar / 2 + document.querySelector('#board').offsetTop]; }, B);
  await p.mouse.move(at[0], at[1]); await p.mouse.down(); await p.mouse.move(at[0] + 90, at[1] + 50, { steps: 6 }); await p.mouse.up();
  [a, b] = await get(p);
  assert.ok(a.rect.x > 20 && a.rect.x === b.rect.x && a.rect.y === b.rect.y && b.rect.z > a.rect.z, JSON.stringify([a.rect, b.rect]));
  ok('dragging the title moves both');

  await p.selectOption('#grid', '12');
  [a, b] = await get(p);
  assert.ok(Math.abs(a.win.w - b.win.w) < 0.001 && Math.abs(a.win.u0 - b.win.u0) < 0.001, JSON.stringify([a.win, b.win]));
  await p.selectOption('#define', 'front');
  [a, b] = await get(p);
  assert.deepStrictEqual([a.kind, b.kind], ['top', 'front']);
  assert.deepStrictEqual(b.win, a.win);
  assert.ok((await p.textContent('#sheetList')).includes('on A (views differ)'));
  ok('paper size and definition keep them matched; an elevation over a plan says the views differ');

  await p.click('#copy');
  const copied = await p.evaluate(() => navigator.clipboard.readText());
  assert.deepStrictEqual(JSON.parse(copied.slice(copied.indexOf('\n\n') + 2)).sheets.map((s) => [s.sheet, s.lies_on]), [['A', undefined], ['B', 'A']]);
  ok('Copy for AI says which sheet lies on which');
  await calm(p);
  await show(p, A);
  await shot(d, 'overlay');

  await p.click('#unfoldAll');
  await p.click(`#sheetList li[data-id="${A}"] button:nth-child(2)`);
  [a, b] = await get(p);
  assert.deepStrictEqual([a.rect.folded, b.rect.folded], [true, true]);
  await p.click(`#sheetList li[data-id="${B}"] button:nth-child(2)`);
  [a, b] = await get(p);
  assert.deepStrictEqual([a.rect.folded, b.rect.folded], [false, false]);
  ok('they fold and unfold as one');

  await signIn(p);
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty), null, { timeout: 8000 });
  await p.click('#closeDrawer');
  assert.strictEqual(fake.db.vl_sheets.get(B).rect.on, A);
  const other = await device(browser, { width: 1194, height: 834 }, fake);
  await signIn(other.page);
  await other.page.waitForFunction((B) => window.vellum.state.sheets.some((s) => s.id === B && s.rect.on), B, { timeout: 8000 });
  await other.page.click('#closeDrawer');
  [a, b] = await get(other.page);
  assert.deepStrictEqual([b.rect.on, b.rect.x, b.win.w], [A, a.rect.x, a.win.w]);
  assert.deepStrictEqual(fake.problems, []);
  ok('the layering syncs to a second device');

  await p.click(`#sheetList li[data-id="${B}"] button:first-child`);
  await p.click('#liftOff');
  [a, b] = await get(p);
  assert.ok(b.rect.on === undefined && !b.rect.see && (b.rect.x !== a.rect.x || b.rect.y !== a.rect.y));
  ok('Lift off separates them');
  assert.deepStrictEqual(d.errors.concat(other.errors), []);
  ok('no JavaScript errors');
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
