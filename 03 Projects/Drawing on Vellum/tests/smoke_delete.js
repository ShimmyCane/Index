// Headless browser check of archive and delete. Run: node "03 Projects/Drawing on Vellum/tests/smoke_delete.js" [screenshot dir]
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
  const problems = [], files = new Set();
  async function handle(route) {
    const req = route.request(), url = new URL(req.url());
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: body === undefined ? '' : JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return json(200);
    if (url.pathname.startsWith('/auth/')) return json(200, { access_token: 'a', refresh_token: 'r' });
    if (url.pathname.startsWith('/storage/')) {
      const name = url.pathname.split('/vl-media/')[1];
      if (req.method() === 'DELETE') { if (!files.has(name)) return json(400, { message: 'Object not found' }); files.delete(name); } else files.add(name);
      return json(200, {});
    }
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
  return { db, problems, files, handle };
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

const stroke = { id: 'st1', pts: [[0, 0, 0.5], [5, 5, 0.5]] };
// Put a drawing, words, a note and a recording on a sheet, as drawing and talking would.
const fill = (page, id) => page.evaluate(async ([id, stroke]) => {
  const s = window.vellum.state.sheets.find((x) => x.id === id);
  const take = 'take-' + id;
  await window.VL.store.put('audio:' + take, new Blob(['sound'], { type: 'audio/webm' }));
  Object.assign(s, { strokes: [stroke], speech: [{ take, t: 1, text: 'secret words' }], takes: [{ id: take, ms: 900 }], note: 'secret note', dirty: true, updated: new Date().toISOString() });
}, [id, stroke]);
const local = (page, key) => page.evaluate((k) => window.VL.store.get(k).then((v) => v === undefined ? null : v.size || JSON.stringify(v)), key);
const push = (page) => page.evaluate(() => window.vellum.syncSheets());
const shownIds = (page) => page.evaluate(() => window.VL.shownSheets(window.vellum.state.sheets).map((s) => s.id));
const openSheets = async (page) => { if (await page.locator('#addView').isHidden()) await page.click('#side .panelHead:has(#sheetCount)'); };
const pick = async (page, id) => { await openSheets(page); await page.click(`#sheetList li[data-id="${id}"] button >> nth=0`); };

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const fake = fakeDatabase();
  const one = await device(browser, { width: 1194, height: 834 }, fake);
  const p = one.page;
  await signIn(p);
  await p.click('#closeDrawer');
  await p.click('#addSheet');
  await p.click('#addSheet');
  await fill(p, 'blank-A');
  await fill(p, 'blank-B');
  await push(p);
  assert.deepStrictEqual([...fake.files].sort(), ['blank-A/take-blank-A', 'blank-B/take-blank-B']);

  // A second device takes a copy, then goes offline with changes of its own.
  const two = await device(browser, { width: 1180, height: 820 }, fake);
  const q = two.page;
  await signIn(q);
  await q.click('#closeDrawer');
  await q.waitForFunction(() => window.vellum.state.sheets.length >= 4, null, { timeout: 8000 });
  await q.evaluate(() => window.vellum.fit(window.vellum.state.sheets.filter((s) => s.id === 'blank-B')));
  await q.waitForFunction(() => { const s = window.vellum.state.sheets.find((x) => x.id === 'blank-B'); return s && !s.partial && s.strokes.length === 1; }, null, { timeout: 8000 });

  await pick(p, 'blank-B');
  await p.click('#archiveSheet');
  assert.ok(!(await shownIds(p)).includes('blank-B'));
  await push(p);
  assert.strictEqual(fake.db.vl_sheets.get('blank-B').rect.archived, true);
  assert.strictEqual(fake.db.vl_sheets.get('blank-B').strokes.length, 1);
  const pkg = await p.evaluate(() => window.vellum.boardPackage().sheets.map((s) => s.sheet));
  assert.deepStrictEqual(pkg, ['A']);
  await p.click('#archivedSheets button[data-restore="blank-B"]');
  assert.ok((await shownIds(p)).includes('blank-B'));
  await push(p);
  assert.strictEqual(fake.db.vl_sheets.get('blank-B').rect.archived, false);
  ok('a sheet is archived out of the roll and the AI package, and restored');

  await pick(p, 'blank-B');
  await p.click('#deleteSheet');
  assert.ok(await p.locator('#confirm').isVisible());
  await p.click('#confirmNo');
  assert.ok((await shownIds(p)).includes('blank-B'), 'Cancel keeps it');
  await p.click('#deleteSheet');
  await p.click('#confirmYes');
  await push(p);
  await p.waitForTimeout(500);
  const gone = fake.db.vl_sheets.get('blank-B');
  assert.deepStrictEqual([gone.rect.deleted, gone.strokes, gone.speech, gone.takes, gone.note, gone.preview, gone.package], [true, [], [], [], '', null, null]);
  assert.deepStrictEqual([...fake.files], ['blank-A/take-blank-A']);
  assert.strictEqual(await local(p, 'audio:take-blank-B'), null);
  assert.ok(!(await local(p, 'state:blank')).includes('take-blank-B'));
  await p.click('#addSheet');
  assert.ok((await shownIds(p)).includes('blank-D'), 'the letter B is not used again');
  ok('delete asks first, then empties the sheet here, in the database and in the bucket');

  // The second device changed its old copy while away.
  await q.evaluate(() => { const s = window.vellum.state.sheets.find((x) => x.id === 'blank-B'); s.strokes.push({ id: 'late', pts: [[1, 1, 0.5], [2, 2, 0.5]] }); s.dirty = true; s.updated = new Date().toISOString(); });
  await push(q);
  await push(q);
  assert.deepStrictEqual([fake.db.vl_sheets.get('blank-B').rect.deleted, fake.db.vl_sheets.get('blank-B').strokes], [true, []]);
  assert.ok(!(await shownIds(q)).includes('blank-B'));
  assert.strictEqual(await local(q, 'audio:take-blank-B'), null);
  ok('another device’s older copy does not bring a deleted sheet back');

  // Projects.
  await p.click('#projectName >> xpath=ancestor::section//button[contains(@class,"panelHead")]');
  assert.ok(await p.locator('#deleteProject').isDisabled() && await p.locator('#archiveProject').isDisabled(), 'the only project stays');
  await p.selectOption('#invention', '+new');
  await p.waitForFunction(() => window.vellum.prefs.invention !== 'blank' && window.vellum.state.sheets.length === 2);
  const id = await openId(p);
  await waitOpen(p, id);
  await fill(p, `${id}-A`);
  await push(p);
  await p.evaluate(() => window.vellum.syncProjects());
  await q.evaluate(() => window.vellum.syncProjects());
  await q.selectOption('#invention', id);
  await waitOpen(q, id);
  await q.evaluate((w) => window.vellum.fit(window.vellum.state.sheets.filter((s) => s.id === w + '-A')), id);
  await q.waitForFunction(() => !window.vellum.state.sheets.find((s) => s.letter === 'A').partial, null, { timeout: 8000 });

  await p.click('#archiveProject');
  await waitOpen(p, 'blank');
  await p.waitForFunction((w) => !window.vellum.prefs.projects.find((x) => x.id === w).flag, id, { timeout: 8000 });
  assert.strictEqual(fake.db.vl_boards.get(id).view.archived, true);
  assert.ok(!(await p.locator('#invention option').allTextContents()).includes('Project 2'));
  await p.click(`#archivedProjects button[data-restore="${id}"]`);
  await p.waitForFunction(() => window.vellum.prefs.projects.every((x) => !x.flag), null, { timeout: 8000 });
  assert.strictEqual(fake.db.vl_boards.get(id).view.archived, false);
  ok('a project is archived out of the picker and restored');

  await p.selectOption('#invention', id);
  await waitOpen(p, id);
  await p.click('#deleteProject');
  await p.click('#confirmYes');
  await waitOpen(p, 'blank');
  await p.waitForFunction((w) => !window.vellum.prefs.projects.find((x) => x.id === w).purge, id, { timeout: 8000 });
  assert.strictEqual(fake.db.vl_boards.get(id).view.deleted, true);
  for (const s of [...fake.db.vl_sheets.values()].filter((r) => r.board_id === id)) assert.deepStrictEqual([s.rect.deleted, s.strokes, s.takes, s.note, s.preview], [true, [], [], '', null]);
  assert.ok(![...fake.files].some((f) => f.startsWith(id)));
  assert.deepStrictEqual([await local(p, 'state:' + id), await local(p, `audio:take-${id}-A`)], [null, null]);
  ok('deleting a project empties every sheet and recording');

  // The second device still has the project open with its old copy, and changes it.
  const before = JSON.stringify([...fake.db.vl_sheets.values()].filter((r) => r.board_id === id));
  await q.evaluate(() => { const s = window.vellum.state.sheets.find((x) => x.letter === 'A'); s.note = 'still here'; s.dirty = true; s.updated = new Date().toISOString(); window.vellum.addSheet(); });
  await push(q);
  await q.evaluate(() => window.vellum.syncProjects());
  await waitOpen(q, 'blank');
  assert.strictEqual(JSON.stringify([...fake.db.vl_sheets.values()].filter((r) => r.board_id === id)), before);
  assert.strictEqual(fake.db.vl_boards.get(id).view.deleted, true);
  assert.deepStrictEqual([await local(q, 'state:' + id), await local(q, `audio:take-${id}-A`)], [null, null]);
  await q.reload();
  await q.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  assert.ok(!(await q.locator('#invention option').allTextContents()).includes('Project 2'));
  ok('another device drops its copy and writes nothing back');

  // Offline: delete here, reaching the database at the next sign-in.
  const fake3 = fakeDatabase();
  const d = await device(browser, { width: 390, height: 844 }, fake3);
  await d.page.click('#panelToggle');
  await openSheets(d.page);
  await fill(d.page, 'blank-A');
  await d.page.click('#deleteSheet');
  await shot(d, 'delete-confirm-phone');
  await d.page.click('#confirmYes');
  assert.deepStrictEqual(await shownIds(d.page), ['blank-view']);
  await d.page.waitForTimeout(500);
  await d.page.reload();
  await d.page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  assert.deepStrictEqual(await shownIds(d.page), ['blank-view']);
  await signIn(d.page);
  await d.page.click('#closeDrawer');
  await d.page.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty), null, { timeout: 8000 });
  assert.deepStrictEqual([fake3.db.vl_sheets.get('blank-A').rect.deleted, fake3.db.vl_sheets.get('blank-A').strokes, fake3.files.size], [true, [], 0]);
  assert.strictEqual(await d.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
  ok('a sheet deleted offline stays deleted and reaches the database later');

  await shot(one, 'delete-laptop');
  assert.deepStrictEqual([one.errors, two.errors, d.errors, fake.problems, fake3.problems], [[], [], [], [], []]);
  assert.deepStrictEqual([await problems(p), await problems(q), await problems(d.page)], [[], [], []]);
  ok('no JavaScript errors, and no unknown columns');
  await browser.close();
})().catch((e) => { console.error('FAIL', e.stack); process.exit(1); });
