// Headless browser check. Run: node "03 Projects/Drawing on Vellum/tests/smoke.js" [screenshot dir]
// Pencil and finger input are real pointer and touch events. The database is a stand-in that refuses columns
// the migration does not have; the live project is never contacted.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const PAGE = 'file://' + encodeURI(path.join(root, 'index.html'));
const shots = process.argv[2];
const sql = fs.readFileSync(path.join(root, 'supabase/001_vl.sql'), 'utf8');
const columns = Object.fromEntries([...sql.matchAll(/create table if not exists public\.(vl_\w+) \(([\s\S]*?)\n\);/g)]
  .map(([, t, body]) => [t, new Set(body.split('\n').map((l) => l.trim().split(' ')[0]).filter((w) => w && w !== 'constraint'))]));

function fakeDatabase() {
  const db = { vl_boards: new Map(), vl_models: new Map(), vl_sheets: new Map(), vl_ops: new Map(), vl_notes: new Map() };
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

async function device(browser, viewport, fake, extra) {
  const context = await browser.newContext(Object.assign({ viewport, hasTouch: true, permissions: ['microphone'] }, extra));
  await context.route('https://*.supabase.co/**', fake.handle);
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
const show = async (page, id) => { await page.evaluate((id) => window.vellum.fit(window.vellum.state.sheets.filter((s) => s.id === id)), id); await page.waitForTimeout(150); };

async function pencil(d, id, points) {
  const px = [];
  for (const p of points) px.push(await screen(d.page, id, p[0], p[1]));
  const send = (type, [x, y], buttons) => d.cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: 0.5 });
  await send('mousePressed', px[0], 1);
  for (let i = 1; i < px.length; i++) for (let j = 1; j <= 8; j++) await send('mouseMoved', [px[i - 1][0] + (px[i][0] - px[i - 1][0]) * j / 8, px[i - 1][1] + (px[i][1] - px[i - 1][1]) * j / 8], 1);
  await send('mouseReleased', px[px.length - 1], 0);
}
async function fingers(d, from, to) {
  const at = (t) => from.map((p, i) => ({ x: p[0] + (to[i][0] - p[0]) * t, y: p[1] + (to[i][1] - p[1]) * t, id: i }));
  await d.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let j = 1; j <= 6; j++) await d.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(j / 6) });
  await d.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const model = (page) => page.evaluate(() => {
  const m = window.VL.replay(window.vellum.state.entries);
  return { walls: m.walls.map((w) => w.id), openings: m.openings.map((o) => o.id), rev: window.VL.revision(window.vellum.state.entries) };
});
const sheet = (page, id) => page.evaluate((id) => { const s = window.vellum.state.sheets.find((x) => x.id === id); return JSON.parse(JSON.stringify(Object.assign({}, s, { thumb: undefined }))); }, id);
const shot = async (d, name) => { if (shots) { await d.page.waitForTimeout(500); await d.page.screenshot({ path: path.join(shots, name + '.png') }); } };
async function paste(page, reply) {
  await page.click('#gear');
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
  assert.deepStrictEqual(await model(p), { walls: ['wall-south', 'wall-east', 'wall-north', 'wall-west'], openings: ['door-1', 'window-1', 'window-2'], rev: 0 });
  assert.ok(await p.evaluate(() => !!window.vellum.view3d), '3-D view started');
  await shot(ipad, '1-board');
  ok('the board opens with four sheets and the first room');

  await show(p, 'sh-plan');
  await pencil(ipad, 'sh-plan', [[66, -2], [66, -142]]);
  let plan = await sheet(p, 'sh-plan');
  assert.strictEqual(plan.strokes.length, 1);
  assert.strictEqual(plan.made_at, 0);
  const pkg = await p.evaluate(() => window.vellum.packageOf(window.vellum.state.sheets[0]));
  assert.strictEqual(pkg.strokes[0].shape, 'line');
  for (const [got, want] of [[pkg.strokes[0].from, [66, 2]], [pkg.strokes[0].to, [66, 142]]]) got.forEach((n, i) => assert.ok(Math.abs(n - want[i]) < 1.5, `${got} near ${want}`));
  ok('a Pencil line on the plan is read in model inches');

  await p.click('#record');
  await p.waitForTimeout(1300);
  await p.click('#record');
  await p.waitForFunction(() => window.vellum.state.sheets[0].takes.length === 1, null, { timeout: 8000 });
  await p.fill('#note', 'A partition here, with a door 3 feet wide near the north end.');
  await p.waitForTimeout(500);
  const sound = await p.evaluate(async () => (await window.VL.store.get('audio:' + window.vellum.state.sheets[0].takes[0].id)).size);
  assert.ok(sound > 1000, `recording of ${sound} bytes`);
  ok('a recording and a note are kept on the sheet');

  await paste(p, { reply: 'Added a partition with a 3 foot door.', operations: [
    { op: 'add_wall', id: 'wall-5', start: [66, 0], end: [66, 144], strokes: [plan.strokes[0].id] },
    { op: 'add_opening', id: 'door-2', kind: 'door', wall: 'wall-5', offset: 90, width: 36 }] });
  assert.strictEqual(await p.locator('#proposals li').count(), 2);
  assert.strictEqual((await model(p)).walls.length, 4, 'a proposal is not yet part of the model');
  await show(p, 'sh-3d');
  await p.evaluate(() => { window.vellum.state.active = 'sh-3d'; window.vellum.fit(window.vellum.state.sheets.filter((s) => s.id === 'sh-3d')); });
  await p.waitForTimeout(200);
  assert.ok(await p.evaluate(() => window.vellum.view3d.meshes().some((m) => m.userData.of === 'wall-5' && m.userData.proposed)), 'proposed wall shows in 3-D');
  assert.ok(await p.locator('#live3d').isVisible());
  await shot(ipad, '2-proposed-3d');
  await show(p, 'sh-plan');
  await shot(ipad, '3-proposed-plan');
  await p.click('#acceptAll');
  assert.deepStrictEqual([(await model(p)).walls.length, (await model(p)).rev], [5, 1]);
  assert.strictEqual((await sheet(p, 'sh-plan')).strokes[0].built, true);
  ok('proposals show in red, and Accept makes revision 1');

  await show(p, 'sh-south');
  await p.evaluate(() => { window.vellum.state.active = 'sh-south'; });
  await pencil(ipad, 'sh-south', [[124, -30], [164, -30], [164, -78], [124, -78], [124, -31]]);
  const box = await p.evaluate(() => window.vellum.packageOf(window.vellum.state.sheets.find((s) => s.id === 'sh-south')));
  assert.strictEqual(box.strokes[0].shape, 'box');
  assert.strictEqual(box.strokes[0].on_wall.wall, 'wall-south');
  assert.ok(Math.abs(box.strokes[0].on_wall.offset - 124) < 1.5 && Math.abs(box.strokes[0].z[1] - 78) < 1.5, JSON.stringify(box.strokes[0]));
  await paste(p, { reply: 'Added a window.', operations: [{ op: 'add_opening', id: 'window-3', wall: 'wall-south', offset: 124, width: 40, sill: 30, head: 78, strokes: [box.strokes[0].stroke] }] });
  await p.click('#proposals .go');
  assert.strictEqual((await model(p)).rev, 2);
  const faded = async () => [(await sheet(p, 'sh-plan')).strokes[0].built, (await sheet(p, 'sh-south')).strokes[0].built];
  assert.deepStrictEqual(await faded(), [true, true]);
  await shot(ipad, '4-elevation-accepted');
  ok('a Pencil box on the elevation becomes a window, and its stroke fades');

  await p.click('#undoModel');
  assert.deepStrictEqual((await model(p)).openings.includes('window-3'), false);
  assert.strictEqual((await model(p)).rev, 1);
  assert.deepStrictEqual(await faded(), [true, undefined], 'undo brings back only the undone strokes');
  await p.click('#proposals .go');
  assert.strictEqual((await model(p)).rev, 2);
  assert.deepStrictEqual(await faded(), [true, true]);
  await p.click('#revisions li:last-child button');
  assert.ok(await p.locator('#back').isVisible());
  await shot(ipad, '5-revision-0');
  await p.click('#back');
  ok('undo, accept again, and looking back at revision 0 work');

  await p.evaluate(() => window.vellum.fit(window.vellum.state.sheets));
  await shot(ipad, '6-whole-board');
  await p.evaluate(() => { const v = window.vellum.state.view; v.z = 0.3; v.x = -300; v.y = -300; window.dispatchEvent(new Event('resize')); });
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => (window.vellum.cache.get(s.id) || {}).card), null, { timeout: 8000 });
  assert.strictEqual(await p.evaluate(() => window.vellum.cache.get('sh-plan').card.canvas.width), 256);
  await show(p, 'sh-plan');
  assert.strictEqual(await p.evaluate(() => { const s = window.vellum.state.sheets[0]; return window.vellum.level(s, window.vellum.screenRect(s)); }), 'live');
  ok('far away a sheet is a 256 px picture; zoomed in it is drawn live');

  await p.waitForTimeout(600);
  await p.reload();
  await p.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  assert.deepStrictEqual([(await model(p)).walls.length, (await model(p)).openings.length, (await model(p)).rev], [5, 5, 2]);
  plan = await sheet(p, 'sh-plan');
  assert.deepStrictEqual([plan.strokes.length, plan.takes.length, plan.note.startsWith('A partition')], [1, 1, true]);
  ok('a reload brings back the model, strokes, recording and note');

  await show(p, 'sh-plan');
  let before = await p.evaluate(() => Object.assign({}, window.vellum.state.view));
  const mid = await screen(p, 'sh-plan', 120, -70);
  await fingers(ipad, [mid], [[mid[0] + 80, mid[1] + 40]]);
  let after = await p.evaluate(() => window.vellum.state.view);
  assert.ok(Math.abs(after.x - before.x) > 5, 'one finger moves the board');
  assert.strictEqual((await sheet(p, 'sh-plan')).strokes.length, 1, 'a finger does not draw');
  before = Object.assign({}, after);
  await fingers(ipad, [[350, 400], [450, 400]], [[300, 400], [500, 400]]);
  after = await p.evaluate(() => window.vellum.state.view);
  assert.ok(after.z > before.z * 1.5, 'pinch zooms');
  ok('fingers move and pinch the board and never draw');

  await show(p, 'sh-plan');
  await p.click('[data-tool="erase"]');
  await pencil(ipad, 'sh-plan', [[60, -70], [72, -70]]);
  assert.strictEqual((await sheet(p, 'sh-plan')).strokes.length, 0);
  await p.click('[data-tool="pencil"]');
  await pencil(ipad, 'sh-plan', [[20, -40], [60, -40]]);
  assert.strictEqual((await model(p)).walls.length, 5, 'a stroke alone changes nothing');
  ok('erase works, and a stroke alone never changes the model');

  // ---------- the database stand-in ----------
  await p.click('#gear');
  await p.fill('#email', 'someone@example.com');
  await p.fill('#password', 'not-a-real-password');
  await p.click('#signIn button');
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty), null, { timeout: 8000 });
  await p.click('#closeDrawer');
  assert.strictEqual(fake.db.vl_sheets.size, 4);
  assert.ok(fake.db.vl_sheets.get('sh-plan').preview.startsWith('data:image/jpeg'));
  assert.strictEqual(fake.db.vl_sheets.get('sh-plan').strokes.length, 1);
  await p.waitForFunction(() => window.vellum.state.entries.every((e) => !e.dirty));
  assert.strictEqual([...fake.db.vl_ops.values()].filter((o) => o.status === 'accepted').length, 8 + 3);
  await p.click('#send');
  await p.waitForFunction(() => !window.vellum.state.sheets[0].dirty, null, { timeout: 8000 });
  assert.strictEqual(fake.db.vl_sheets.get('sh-plan').status, 'sent');
  assert.strictEqual(fake.db.vl_sheets.get('sh-plan').package.strokes.length, 1);
  ok('signing in saves each sheet and every operation; Send stores the package');

  // What the AI's side does: add a proposal and a reply, then the person presses Refresh.
  fake.db.vl_ops.set('ai-1', { id: 'ai-1', model_id: 'room-1', seq: 99, status: 'proposed', rev: null, batch: 'b', author: 'ai', sheet_id: 'sh-plan', note: null, op: { op: 'add_solid', id: 'counter-1', name: 'counter', center: [40, 120, 18], size: [60, 24, 36] } });
  Object.assign(fake.db.vl_sheets.get('sh-plan'), { status: 'read', reply: 'Added a counter.', updated_at: new Date().toISOString() });
  await p.click('#refresh');
  await p.waitForFunction(() => document.querySelectorAll('#proposals .go').length === 1, null, { timeout: 8000 });
  await show(p, 'sh-plan');
  await p.waitForFunction(() => !window.vellum.state.sheets[0].partial && window.vellum.state.sheets[0].reply === 'Added a counter.', null, { timeout: 8000 });
  await p.click('#proposals .go');
  await p.waitForFunction(() => window.vellum.state.entries.every((e) => !e.dirty));
  assert.strictEqual(fake.db.vl_ops.get('ai-1').status, 'accepted');
  ok('Refresh brings in the AI’s work, and Accept is saved');

  // A second device must receive the work, not wipe it.
  const strokes = fake.db.vl_sheets.get('sh-plan').strokes.length;
  const other = await device(browser, { width: 1180, height: 820 }, fake);
  await other.page.click('#gear');
  await other.page.fill('#email', 'someone@example.com');
  await other.page.fill('#password', 'not-a-real-password');
  await other.page.click('#signIn button');
  await other.page.waitForFunction(() => window.vellum.state.entries.some((e) => e.id === 'ai-1'), null, { timeout: 8000 });
  await other.page.click('#closeDrawer');
  await show(other.page, 'sh-plan');
  await other.page.waitForFunction(() => window.vellum.state.sheets[0].strokes.length === 1 && !window.vellum.state.sheets[0].partial, null, { timeout: 8000 });
  await other.page.waitForTimeout(3500);
  assert.strictEqual(fake.db.vl_sheets.get('sh-plan').strokes.length, strokes);
  assert.strictEqual((await model(other.page)).walls.length, 5);
  ok('a second device receives the sheets and does not overwrite them');

  // Both drew on the same sheet: nothing is lost.
  await pencil(other, 'sh-plan', [[20, -60], [60, -60]]);
  await show(p, 'sh-plan');
  await pencil(ipad, 'sh-plan', [[20, -90], [60, -90]]);
  await other.page.evaluate(() => window.vellum.syncSheets());
  await p.evaluate(() => window.vellum.syncSheets());
  assert.strictEqual(fake.db.vl_sheets.get('sh-plan').strokes.length, strokes + 2);
  ok('strokes drawn on two devices are both kept');
  assert.deepStrictEqual(fake.problems, []);

  for (const [name, size] of [['phone', { width: 390, height: 844 }], ['ipad-upright', { width: 820, height: 1180 }], ['laptop', { width: 1280, height: 800 }]]) {
    const d = await device(browser, size, fakeDatabase());
    await d.page.click('#gear');
    assert.ok(await d.page.locator('#drawer').isVisible());
    await d.page.click('#closeDrawer');
    const layout = await d.page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      offscreen: [...document.querySelectorAll('header > *, #tools button, #gear')].filter((e) => e.offsetParent !== null || e.id === 'gear').filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > window.innerWidth + 1 || r.left < -1); }).map((e) => e.id || e.textContent),
    }));
    assert.deepStrictEqual(layout, { overflow: 0, offscreen: [] }, name);
    await shot(d, '7-' + name);
    assert.deepStrictEqual(d.errors, [], name);
    await d.context.close();
    ok(`${name}: fits, no errors`);
  }
  assert.deepStrictEqual(ipad.errors.concat(other.errors), []);
  ok('no JavaScript errors');
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
