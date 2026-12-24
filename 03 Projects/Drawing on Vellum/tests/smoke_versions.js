// Versions on the 3-D views, Refresh, pins and the notes list. Run: node "03 Projects/Drawing on Vellum/tests/smoke_versions.js" [screenshot dir]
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
    const off = Number(url.searchParams.get('offset') || 0);        // like the real one: 1000 rows at most
    return json(200, rows.slice(off, off + Math.min(Number(url.searchParams.get('limit') || 1000), 1000)));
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

const bar = (id) => `.viewbar[data-view="${id}"]`;
const says = (page, id) => page.textContent(`${bar(id)} b`);
const press = (page, id, act) => page.click(`${bar(id)} [data-act="${act}"]`);
const waitSays = (page, id, text) => page.waitForFunction(([s, t]) => (document.querySelector(s) || {}).textContent === t, [`${bar(id)} b`, text]);
const op = (i, rev, status) => ({ id: `e-${String(i).padStart(5, '0')}`, model_id: 'blank', seq: i, status: status || 'accepted', rev: status ? null : rev, batch: null, author: 'ai', sheet_id: null, note: null, op: { op: 'add', shape: 'box', id: `p${i}`, color: 'wood', center: [(i % 8) * 4, Math.floor(i / 8) * 4, 2 + i % 3], size: [3, 3, 3] } });
// What the view shows, as a picture: the middle of its sheet on the board (or the live canvas over it).
const picture = (d, id) => d.page.evaluate((id) => {
  const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === id)), k = window.devicePixelRatio;
  const c = document.querySelector('#board'), live = document.querySelector('#live3d');
  const data = c.getContext('2d').getImageData(Math.round((r.body.x + r.w * 0.15) * k), Math.round((r.body.y + r.h * 0.1) * k), Math.round(r.w * 0.7 * k), Math.round(r.h * 0.6 * k)).data;
  let n = 0; for (let i = 0; i < data.length; i += 4) n = (n * 31 + data[i] + data[i + 1] * 3 + data[i + 2] * 7) >>> 0;
  return { n, live: !live.hidden };
}, id);

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const fake = fakeDatabase();
  const ipad = await device(browser, { width: 1194, height: 834 }, fake, { deviceScaleFactor: 2 });
  const p = ipad.page, VIEW = 'blank-view';
  const calmly = () => p.waitForTimeout(600);

  await show(p, VIEW);
  await waitSays(p, VIEW, 'Latest · v0');
  await press(p, VIEW, 'refresh');
  await waitSays(p, VIEW, 'Sign in (⚙️) to refresh');
  ok('each 3-D view has its own Refresh, which says when you are not signed in');

  await signIn(p);
  await p.waitForFunction(() => document.querySelector('#pill').textContent === 'AUTOSAVE ON');
  await p.click('#closeDrawer');
  await calmly();
  await press(p, VIEW, 'refresh');
  await waitSays(p, VIEW, 'Up to date. Nothing new from the AI yet.');
  ok('Refresh says when there is nothing new');

  // Seven changes made elsewhere.
  for (let i = 1; i <= 7; i++) fake.db.vl_ops.set(op(i, i).id, op(i, i));
  await press(p, VIEW, 'refresh');
  await waitSays(p, VIEW, 'the model is now v7.');
  await show(p, VIEW);
  await waitSays(p, VIEW, 'Latest · v7');
  assert.strictEqual(await p.locator('#revisions li').count(), 5);
  await p.click('#allVersions');
  assert.strictEqual(await p.locator('#revisions li').count(), 8);
  await p.click('#allVersions');
  ok('the last five changes are listed, with all of them one tap away');

  await press(p, VIEW, 'back');
  await press(p, VIEW, 'back');
  await waitSays(p, VIEW, 'v5 · latest is v7');
  await press(p, VIEW, 'forward');
  await waitSays(p, VIEW, 'v6 · latest is v7');
  await press(p, VIEW, 'forward');
  await waitSays(p, VIEW, 'Latest · v7');
  assert.strictEqual((await sheet(p, VIEW)).rect.ver, undefined);
  ok('a view steps back and forward one version at a time');

  await press(p, VIEW, 'back');
  await press(p, VIEW, 'pin');
  await waitSays(p, VIEW, 'Pinned v6 · latest is v7');
  await calmly();
  const still = await picture(ipad, VIEW);
  assert.strictEqual(still.live, false, 'a pinned view is a still picture');
  const renders = await p.evaluate(() => window.vellum.stats().renders);
  for (let i = 0; i < 5; i++) await p.evaluate(() => window.vellum.draw());
  await calmly();
  assert.strictEqual(await p.evaluate(() => window.vellum.stats().renders), renders, 'and is not drawn again');
  await shot(ipad, '1-pinned');
  ok('a pinned view is a still picture, drawn once');

  // The model moves on, and a proposal arrives.
  for (const e of [op(8, 8), op(9, 0, 'proposed')]) fake.db.vl_ops.set(e.id, e);
  await press(p, VIEW, 'refresh');
  await waitSays(p, VIEW, '1 new proposal from the AI, the model is now v8.');
  await waitSays(p, VIEW, 'Pinned v6 · latest is v8');
  assert.strictEqual((await picture(ipad, VIEW)).n, still.n, 'the pinned picture has not changed');
  ok('a pinned view stays still when the model moves on');

  await press(p, VIEW, 'turn');
  await p.waitForFunction(() => !document.querySelector('#live3d').hidden);
  const at = await p.locator('#live3d').boundingBox();
  await p.mouse.move(at.x + at.width / 2, at.y + at.height / 3);
  await p.mouse.down();
  await p.mouse.move(at.x + at.width / 2 + 90, at.y + at.height / 3, { steps: 5 });
  await p.mouse.up();
  await calmly();
  const turned = await sheet(p, VIEW);
  assert.ok(turned.rect.cam && turned.rect.ver === 6 && turned.rect.pin);
  ok('a pinned view can be turned, and keeps its version');

  await p.click('#allVersions');
  await p.click('#revisions button[data-pin="3"]');
  await p.click('#allVersions');
  const second = await p.evaluate(() => window.vellum.state.active);
  await waitSays(p, second, 'Pinned v3 · latest is v8');
  await show(p, second);
  await calmly();
  assert.strictEqual((await picture(ipad, second)).live, false);
  ok('pinning from the list adds a 3-D view for that version');

  await p.evaluate(() => window.vellum.addView());
  const third = await p.evaluate(() => window.vellum.state.active);
  await waitSays(p, third, 'Latest · v8');
  await p.waitForFunction(() => !document.querySelector('#live3d').hidden);
  assert.ok(await p.locator('#proposals li button').count(), 'the proposal is waiting');
  assert.strictEqual(await p.evaluate(() => window.vellum.view3d.meshes().filter((m) => m.userData.proposed).length), 1);
  await calmly();
  await p.evaluate(() => window.vellum.fit(window.vellum.state.sheets));
  await calmly();
  assert.strictEqual(await p.evaluate(() => window.vellum.view3d.meshes().filter((m) => m.userData.proposed).length), 1, 'other views drawn meanwhile do not take over the live one');
  await shot(ipad, '2-views');
  ok('proposals show on a view that follows the latest');

  // Pins travel: another device sees them.
  await p.evaluate(() => window.vellum.syncSheets());
  assert.deepStrictEqual([fake.db.vl_sheets.get(VIEW).rect.ver, fake.db.vl_sheets.get(VIEW).rect.pin], [6, true]);
  ok('the pinned version is saved with the sheet');

  // A long history.
  for (let i = 10; i <= 2600; i++) { const e = op(i, 8 + Math.ceil((i - 9) / 10)); e.op.center = [(i % 50) * 4, Math.floor(i / 50) * 4, 2]; fake.db.vl_ops.set(e.id, e); }
  const began = Date.now();
  await p.evaluate(() => window.vellum.refresh());
  assert.strictEqual(await p.evaluate(() => window.vellum.state.entries.length), 2600);
  console.log('  refresh with 2600 operations took', Date.now() - began, 'ms');
  await waitSays(p, third, 'Latest · v268');
  assert.strictEqual(await p.locator('#revisions li').count(), 5);
  ok('2600 operations come through, past the 1000-row limit');

  // Notes: one from elsewhere, one done, one written here.
  fake.db.vl_notes.set('n-1', { id: 'n-1', sheet_id: VIEW, body: 'Make the view bigger <b>please</b>', status: 'new', created_at: '2026-01-02T00:00:00Z' });
  fake.db.vl_notes.set('n-2', { id: 'n-2', sheet_id: null, body: 'Already handled', status: 'done', created_at: '2026-01-01T00:00:00Z' });
  await p.evaluate(() => window.vellum.refresh());
  await p.click('#gear');
  await p.waitForFunction(() => document.querySelector('#noteCount').textContent === ' (1)');
  assert.deepStrictEqual(await p.locator('#noteList .body').allTextContents(), ['Make the view bigger <b>please</b>']);
  await p.fill('#feedback', 'A second note');
  await p.click('#saveNote');
  await p.waitForFunction(() => document.querySelector('#noteCount').textContent === ' (2)');
  await p.check('#showDone');
  assert.strictEqual(await p.locator('#noteList .body').count(), 3);
  assert.strictEqual(fake.db.vl_notes.size, 3);
  await p.locator('#noteList').scrollIntoViewIfNeeded();
  await p.click('#closeDrawer');
  await shot(ipad, '3-notes');
  ok('open notes are listed in settings, done ones behind a tick box');

  assert.deepStrictEqual(fake.problems, []);
  assert.deepStrictEqual(ipad.errors, []);
  await browser.close();
  console.log('all passed');
})().catch((e) => { console.error(e); process.exit(1); });
