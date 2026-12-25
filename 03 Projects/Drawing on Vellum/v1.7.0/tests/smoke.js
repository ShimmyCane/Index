// Headless browser check. Run: node "03 Projects/Drawing on Vellum/tests/smoke.js" [screenshot dir]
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

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const fake = fakeDatabase();
  const ipad = await device(browser, { width: 1194, height: 834 }, fake, { deviceScaleFactor: 2 });
  const p = ipad.page;
  const A = 'blank-A', B = 'blank-B', C = 'blank-C', D3 = 'blank-view';
  assert.deepStrictEqual(await sheetList(p), ['A:sheet', 'view:view']);
  assert.deepStrictEqual([(await model(p)).count, await p.inputValue('#define')], [0, '']);
  await calm(p);
  await shot(ipad, '1-start');
  ok('a new invention starts with blank sheet A and an empty 3-D view');

  // Sheet A: draw a tray seen from above while talking, and say what it is.
  await show(p, A);
  await p.click('#talk');
  await p.waitForFunction(() => window.__speech);
  await draw(ipad, A, square(0.33, 0.26, 0.67, 0.73));
  await draw(ipad, A, ring(0.5, 0.495, 0.03));
  const where = async (id) => { const s = await sheet(p, id); return Promise.all(s.strokes[0].pts.slice(0, 3).map((q) => screen(p, id, q[0], q[1]))); };
  const before = await where(A);
  await p.evaluate(() => window.__say('This is a plan. The square is a tray and the circle is a post under it.'));
  await p.waitForTimeout(200);
  let a = await sheet(p, A);
  assert.deepStrictEqual([a.kind, a.def.how], ['top', 'said: “this is a plan”']);
  (await where(A)).forEach((q, i) => q.forEach((n, j) => assert.ok(Math.abs(n - before[i][j]) < 0.6, 'the drawing does not move when the sheet is defined')));
  await p.waitForTimeout(900);
  await p.click('#talk');
  await p.waitForFunction(() => window.vellum.state.sheets[0].takes.length === 1, null, { timeout: 8000 });
  a = await sheet(p, A);
  assert.strictEqual(a.speech.length, 1);
  const size = await p.evaluate(async () => (await window.VL.store.get('audio:' + window.vellum.state.sheets[0].takes[0].id)).size);
  assert.ok(size > 1000, `recording of ${size} bytes`);
  ok('saying “this is a plan” while drawing defines sheet A, and keeps the words and the sound');

  // Sheet B: a new sheet, defined by typing.
  await p.click('#addSheet');
  await p.waitForTimeout(200);
  assert.deepStrictEqual(await sheetList(p), ['A:top', 'view:view', 'B:sheet']);
  await draw(ipad, B, [[0.49, 0.86], [0.49, 0.6]]);
  await draw(ipad, B, [[0.51, 0.86], [0.51, 0.6]]);
  await draw(ipad, B, square(0.33, 0.56, 0.67, 0.6));
  await p.fill('#note', 'This is a front elevation. A roof on two sticks above the tray.');
  let b = await sheet(p, B);
  assert.deepStrictEqual([b.kind, b.def.how, b.strokes.length], ['front', 'typed: “this is a front elevation”', 3]);
  assert.strictEqual(await p.inputValue('#define'), 'front');
  ok('a new sheet is lettered B, and typing “this is a front elevation” defines it');

  // Sheet C: named by its letter from another sheet, then picked from the list.
  await p.click('#addSheet');
  await choose(ipad, A);
  await p.click('#record');
  await p.waitForFunction(() => window.__speech);
  await p.evaluate(() => window.__say('sheet C is a side view'));
  await p.click('#record');
  await p.waitForFunction(() => window.vellum.state.sheets[0].takes.length === 2, null, { timeout: 8000 });
  assert.deepStrictEqual(await sheetList(p), ['A:top', 'view:view', 'B:front', 'C:side']);
  assert.strictEqual((await sheet(p, A)).speech.length, 1, 'the words went to sheet C');
  await choose(ipad, C);
  await p.selectOption('#define', 'sketch');
  assert.strictEqual((await sheet(p, C)).kind, 'sketch');
  await draw(ipad, C, [[0.3, 0.5], [0.6, 0.3]]);
  const width = (await sheet(p, C)).win.w, inches = (await sheet(p, C)).strokes[0].pts[0][0];
  await p.selectOption('#grid', '2');
  assert.deepStrictEqual([(await sheet(p, C)).win.w, (await sheet(p, C)).rect.grid], [width, 2], 'the grid is only the grid');
  await p.selectOption('#grid', '1200');
  assert.strictEqual((await sheet(p, C)).win.w, 28800, 'a 100 ft grid zooms out');
  assert.strictEqual((await sheet(p, C)).strokes[0].pts[0][0], inches, 'the drawing keeps its inches');
  await p.selectOption('#grid', 'custom');
  await p.fill('#gridSize', '1.5'); await p.click('#gridSet');
  assert.deepStrictEqual([Math.round((await sheet(p, C)).win.w), (await sheet(p, C)).rect.grid, await p.textContent('#grid option:last-child')], [432, 18, 'Custom: 1\'-6"']);
  await p.selectOption('#grid', '2');
  ok('“sheet C is a side view” finds sheet C; the list and the grid sizes work');

  // The loop: copy the sheets, get a reply, paste it, accept.
  await choose(ipad, A);
  await p.click('#copy');
  const copied = await p.evaluate(() => navigator.clipboard.readText());
  const pkg = JSON.parse(copied.slice(copied.indexOf('\n\n') + 2));
  assert.deepStrictEqual(pkg.sheets.map((s) => [s.sheet, s.definition]), [['A', 'plan'], ['B', 'front elevation'], ['C', 'sketch']]);
  assert.deepStrictEqual(pkg.sheets[0].strokes.map((s) => s.shape), ['box', 'circle']);
  assert.ok(Math.abs(pkg.sheets[0].strokes[0].size.x - 13.6) < 0.7 && Math.abs(pkg.sheets[0].strokes[0].center.x) < 0.6, JSON.stringify(pkg.sheets[0].strokes[0]));
  assert.ok(Math.abs(pkg.sheets[1].strokes[0].from.z) < 0.6, 'a line drawn from the ground line starts at z 0: ' + JSON.stringify(pkg.sheets[1].strokes[0]));
  assert.ok(pkg.sheets[0].said[0].said.startsWith('This is a plan') && pkg.sheets[0].said[0].while_drawing.length === 2);
  assert.deepStrictEqual(pkg.model.parts, []);
  ok('Copy for AI gives every lettered sheet, what was said, the shapes in inches, and the model');

  const [sa, sb] = [(await sheet(p, A)).strokes.map((s) => s.id), (await sheet(p, B)).strokes.map((s) => s.id)];
  await paste(p, { reply: 'Built the post and tray from sheets A and B. How high should the roof be?', operations: [
    { op: 'add', id: 'post', shape: 'rod', name: 'post', color: 'wood', from: [0, 0, 0], to: [0, 0, 7.5], d: 1.5, sheet: 'B', strokes: [sb[0], sb[1], sa[1]] },
    { op: 'add', id: 'tray', shape: 'box', name: 'tray', color: 'wood', center: [0, 0, 8], size: [14, 12, 1], sheet: 'A', strokes: [sa[0], sb[2]] }] });
  assert.strictEqual(await p.locator('#proposals li').count(), 2);
  assert.strictEqual((await model(p)).count, 0, 'a proposal is not yet part of the model');
  assert.ok((await p.textContent('#reply')).includes('How high should the roof be?'));
  await choose(ipad, D3);
  assert.ok(await p.evaluate(() => window.vellum.view3d.meshes().some((m) => m.userData.of === 'tray' && m.userData.proposed)));
  assert.ok(await p.locator('#live3d').isVisible());
  await shot(ipad, '2-proposed-3d');
  await p.click('#acceptAll');
  assert.deepStrictEqual([(await model(p)).count, (await model(p)).rev], [2, 1]);
  assert.deepStrictEqual((await sheet(p, A)).strokes.map((s) => s.built), [true, true]);
  assert.deepStrictEqual((await sheet(p, B)).strokes.map((s) => s.built), [true, true, true]);
  await calm(p);
  await p.evaluate(() => window.vellum.fit(window.vellum.state.sheets));
  await shot(ipad, '3-board');
  ok('pasting the reply shows proposals; Accept updates the 3-D model and fades the strokes on both sheets');

  await p.click('#undoModel');
  assert.deepStrictEqual([(await model(p)).rev, (await model(p)).count, (await sheet(p, A)).strokes[0].built], [0, 0, undefined]);
  await p.click('#acceptAll');
  assert.strictEqual((await model(p)).rev, 1);
  await p.click('#revisions li:last-child button');
  assert.ok(await p.locator('#back').isVisible());
  await p.click('#back');
  ok('undo, accept again, and looking back at the start work');

  await p.evaluate(() => { const v = window.vellum.state.view; v.z = 0.3; v.x = -300; v.y = -300; window.dispatchEvent(new Event('resize')); });
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => (window.vellum.cache.get(s.id) || {}).card), null, { timeout: 8000 });
  assert.strictEqual(await p.evaluate((id) => window.vellum.cache.get(id).card.canvas.width, A), 256);
  await show(p, A);
  assert.strictEqual(await p.evaluate(() => { const s = window.vellum.state.sheets[0]; return window.vellum.level(s, window.vellum.screenRect(s)); }), 'live');
  ok('far away a sheet is a 256 px picture; zoomed in it is drawn live');

  await p.waitForTimeout(600);
  await p.reload();
  await p.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  assert.deepStrictEqual(await sheetList(p), ['A:top', 'view:view', 'B:front', 'C:sketch']);
  a = await sheet(p, A);
  assert.deepStrictEqual([(await model(p)).count, a.strokes.length, a.takes.length, a.speech.length], [2, 2, 2, 1]);   // both recordings began on A
  ok('a reload brings back the sheets, their letters and definitions, and the model');

  await show(p, A);
  let view = await p.evaluate(() => Object.assign({}, window.vellum.state.view));
  const mid = await screen(p, A, 3, 3);
  await fingers(ipad, [mid], [[mid[0] + 80, mid[1] + 40]]);
  let after = await p.evaluate(() => window.vellum.state.view);
  assert.ok(Math.abs(after.x - view.x) > 5, 'one finger moves the board');
  assert.strictEqual((await sheet(p, A)).strokes.length, 2, 'a finger does not draw');
  view = Object.assign({}, after);
  await fingers(ipad, [[350, 400], [450, 400]], [[300, 400], [500, 400]]);
  after = await p.evaluate(() => window.vellum.state.view);
  assert.ok(after.z > view.z * 1.5, 'pinch zooms');
  await show(p, A);
  await draw(ipad, A, [[0.1, 0.1], [0.2, 0.1]]);
  await p.click('[data-tool="erase"]');
  await draw(ipad, A, [[0.15, 0.06], [0.15, 0.14]]);
  assert.strictEqual((await sheet(p, A)).strokes.length, 2);
  await p.click('[data-tool="pencil"]');
  ok('fingers move and pinch and never draw; erase works');

  for (const [which, count, letters] of [['birdfeeder', 16, ['A:front', 'view:view', 'B:side', 'C:top']], ['bike', 33, ['A:front', 'view:view', 'B:side', 'C:top']]]) {
    await switchTo(p, which);
    assert.deepStrictEqual([(await model(p)).count, await sheetList(p)], [count, letters]);
    await calm(p);
    await shot(ipad, `4-${which}`);
  }
  await switchTo(p, 'blank');
  assert.deepStrictEqual([(await model(p)).count, (await sheetList(p)).length], [2, 4]);
  ok('the two examples open, and the new invention is left as it was');

  // ---------- the database stand-in ----------
  await signIn(p);
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty) && window.vellum.state.entries.every((e) => !e.dirty), null, { timeout: 8000 });
  await p.click('#closeDrawer');
  assert.strictEqual(fake.db.vl_sheets.size, 4);
  assert.deepStrictEqual([...fake.db.vl_sheets.values()].filter((r) => r.letter).map((r) => [r.board_id, r.letter, r.kind]).sort(), [['blank', 'A', 'top'], ['blank', 'B', 'front'], ['blank', 'C', 'sketch']]);
  assert.ok(fake.db.vl_sheets.get(A).def.how.startsWith('said'));
  assert.ok(fake.db.vl_sheets.get(A).preview.startsWith('data:image/jpeg'));
  await choose(ipad, A);
  await draw(ipad, A, ring(0.75, 0.3, 0.05));
  await p.click('#send');
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty), null, { timeout: 8000 });
  assert.strictEqual(fake.db.vl_sheets.get(A).status, 'sent');
  assert.strictEqual(fake.db.vl_sheets.get(A).package.strokes.length, 1);
  ok('signed in, sheets save with their letters and definitions; Send stores the package');

  fake.db.vl_ops.set('ai-1', { id: 'ai-1', model_id: 'blank', seq: 99, status: 'proposed', rev: null, batch: 'b', author: 'ai', sheet_id: A, note: null, op: { op: 'add', id: 'dish', shape: 'disc', color: 'blue', center: [8, 0, 8], axis: 'z', d: 4, t: 0.5 } });
  Object.assign(fake.db.vl_sheets.get(A), { status: 'read', reply: 'Added a water dish.', updated_at: new Date().toISOString() });
  await p.click('#refresh');
  await p.waitForFunction(() => document.querySelectorAll('#proposals .go').length === 1, null, { timeout: 8000 });
  await show(p, A);
  await p.waitForFunction(() => !window.vellum.state.sheets[0].partial && window.vellum.state.sheets[0].reply === 'Added a water dish.', null, { timeout: 8000 });
  await p.click('#proposals .go');
  await p.waitForFunction(() => window.vellum.state.entries.every((e) => !e.dirty));
  assert.strictEqual(fake.db.vl_ops.get('ai-1').status, 'accepted');
  ok('Refresh brings in the AI’s work, and Accept is saved');

  const strokes = fake.db.vl_sheets.get(A).strokes.length;
  const other = await device(browser, { width: 1180, height: 820 }, fake);
  await signIn(other.page);
  await other.page.waitForFunction(() => window.vellum.state.entries.some((e) => e.id === 'ai-1') && window.vellum.state.sheets.some((s) => s.letter === 'C'), null, { timeout: 8000 });
  await other.page.click('#closeDrawer');
  await show(other.page, A);
  await other.page.waitForFunction((n) => window.vellum.state.sheets[0].strokes.length === n && !window.vellum.state.sheets[0].partial, strokes, { timeout: 8000 });
  await other.page.waitForTimeout(3500);
  assert.strictEqual(fake.db.vl_sheets.get(A).strokes.length, strokes);
  assert.deepStrictEqual((await sheetList(other.page)).sort(), ['A:top', 'B:front', 'C:sketch', 'view:view']);
  await draw(other, A, [[0.1, 0.2], [0.2, 0.2]]);
  await show(p, A);
  await draw(ipad, A, [[0.1, 0.3], [0.2, 0.3]]);
  await other.page.evaluate(() => window.vellum.syncSheets());
  await p.evaluate(() => window.vellum.syncSheets());
  assert.strictEqual(fake.db.vl_sheets.get(A).strokes.length, strokes + 2);
  await switchTo(p, 'birdfeeder');
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty), null, { timeout: 8000 });
  await switchTo(p, 'blank');
  const boards = [...fake.db.vl_sheets.values()].map((r) => [r.board_id, r.id.split('-')[0]]);
  assert.ok(boards.length === 8 && boards.every(([board, id]) => board === id), JSON.stringify(boards));
  assert.deepStrictEqual(fake.problems, []);
  ok('a second device receives the sheets, nothing is overwritten, and each invention stays on its own board');

  for (const [name, size] of [['phone', { width: 390, height: 844 }], ['ipad-upright', { width: 820, height: 1180 }], ['laptop', { width: 1280, height: 800 }]]) {
    const d = await device(browser, size, fakeDatabase());
    await d.page.click('#gear');
    assert.ok(await d.page.locator('#drawer').isVisible());
    await d.page.emulateMedia({ media: 'print' });
    assert.ok(await d.page.locator('#gear').isHidden() && await d.page.locator('#tools').isHidden(), 'controls are not printed');
    await d.page.emulateMedia({ media: 'screen' });
    await d.page.click('#closeDrawer');
    const layout = await d.page.evaluate(() => {
      const gear = document.querySelector('#gear').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        offscreen: [...document.querySelectorAll('header > *, #toolRows button, #gear')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > window.innerWidth + 1 || r.left < -1); }).map((e) => e.id || e.textContent),
        clash: [...document.querySelectorAll('#toolRows button')].some((e) => { const r = e.getBoundingClientRect(); return r.right > gear.left && r.left < gear.right && r.bottom > gear.top && r.top < gear.bottom; }),
      };
    });
    assert.deepStrictEqual(layout, { overflow: 0, offscreen: [], clash: false }, name);
    await calm(d.page);
    await shot(d, '5-' + name);
    await d.page.click('#panelToggle');
    if (name === 'laptop') await d.page.click('#panelToggle');
    assert.ok(await d.page.locator('#copy').isVisible(), 'Copy for AI can be reached');
    await shot(d, '6-' + name + '-panel');
    assert.deepStrictEqual(d.errors, [], name);
    await d.context.close();
    ok(`${name}: fits, no errors`);
  }
  assert.deepStrictEqual(ipad.errors.concat(other.errors), []);
  ok('no JavaScript errors');
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
