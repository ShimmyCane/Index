// Slide and zoom, see-through, lock, stretch, moving a drawing in its frame, files, quick delete, the save light.
// Run: node "03 Projects/Drawing on Vellum/tests/smoke_tools.js" [screenshot dir]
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

const camera = (page) => page.evaluate(() => { const s = window.vellum.state.sheets.find((x) => x.id === 'blank-view'); return JSON.parse(JSON.stringify(s.rect.cam || {})); });
const inch = (page, id, u, v) => page.evaluate(([id, u, v]) => { const s = window.vellum.state.sheets.find((x) => x.id === id), r = window.vellum.screenRect(s), k = r.body.w / s.win.w; return [r.body.x + (u - s.win.u0) * k, r.body.y + (v - s.win.v0) * k]; }, [id, u, v]);
const close = (a, b, by) => assert.ok(a.every((x, i) => Math.abs(x - b[i]) < (by || 0.02)), `${a} is not ${b}`);
const drag = async (page, from, to, button) => { await page.mouse.move(...from); await page.mouse.down({ button: button || 'left' }); await page.mouse.move(...to, { steps: 8 }); await page.mouse.up({ button: button || 'left' }); await page.waitForTimeout(80); };
const middle = async (page, sel) => { const b = await page.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const fake = fakeDatabase();
  for (let i = 1; i <= 24; i++) fake.db.vl_ops.set(`e-${String(i).padStart(5, '0')}`, op(i, 1));
  let down = false;
  const d = await device(browser, { width: 1194, height: 834 }, { handle: (r) => (down ? r.abort() : fake.handle(r)) });
  const p = d.page, A = 'blank-A', B = 'blank-B', VIEW = 'blank-view';
  const level = () => p.getAttribute('#pill', 'data-level');
  assert.deepStrictEqual([await level(), await p.textContent('#pill span')], ['local', 'LOCAL ONLY']);
  await signIn(p);
  await p.waitForFunction(() => document.querySelector('#pill').dataset.level === 'on', null, { timeout: 8000 });
  await p.click('#closeDrawer');
  assert.strictEqual(await p.textContent('#pill span'), 'AUTOSAVE ON');
  ok('LOCAL ONLY before signing in, AUTOSAVE ON after');

  // 1. 3-D: slide and zoom
  await choose(d, VIEW);
  await p.waitForFunction(() => !document.querySelector('#live3d').hidden && document.querySelector('#live3d').dataset.rest === 'false');
  const mid = await middle(p, '#live3d'), to = [mid[0] + 90, mid[1] + 40];
  await drag(p, mid, to);
  let c0 = await camera(p);
  close(c0.pan, [0, 0, 0], 1e-9);
  await p.keyboard.down('Shift'); await drag(p, mid, to); await p.keyboard.up('Shift');
  let c1 = await camera(p);
  assert.ok(Math.hypot(...c1.pan) > 1 && c1.theta === c0.theta && c1.phi === c0.phi, JSON.stringify([c0, c1]));
  await drag(p, to, mid, 'right');
  close((await camera(p)).pan, [0, 0, 0], 0.02);
  await p.keyboard.down('Control'); await drag(p, mid, [mid[0], mid[1] - 60]); await p.keyboard.up('Control');
  let c2 = await camera(p);
  assert.ok(c2.radius < c1.radius * 0.8);
  await p.mouse.move(...mid); await p.mouse.wheel(0, 200); await p.waitForTimeout(80);
  assert.ok((await camera(p)).radius > c2.radius);
  await fingers(d, [[mid[0] - 40, mid[1]], [mid[0] + 40, mid[1]]], [[mid[0] - 10, mid[1] + 50], [mid[0] + 70, mid[1] + 50]]);
  assert.ok(Math.hypot(...(await camera(p)).pan) > 1, 'two fingers slide');
  await press(p, VIEW, 'centre');
  close((await camera(p)).pan, [0, 0, 0], 1e-9);
  ok('3-D: drag turns; Shift, right button and two fingers slide; Ctrl and the wheel zoom; ⌖ goes back');

  // 4. files
  for (const [kind, check] of [['dxf', (b) => b.toString().split('3DFACE').length - 1 === 24 * 12], ['glb', (b) => b.toString('latin1', 0, 4) === 'glTF' && b.readUInt32LE(8) === b.length], ['json', (b) => JSON.parse(b).parts.length === 24]]) {
    await press(p, VIEW, 'export');
    const [file] = await Promise.all([p.waitForEvent('download'), p.click(`#exportBox [data-file="${kind}"]`)]);
    assert.ok(file.suggestedFilename().endsWith(`-v1.${kind}`), file.suggestedFilename());
    const at = await file.path();
    assert.ok(check(fs.readFileSync(at)), kind);
    if (shots) fs.copyFileSync(at, path.join(shots, `tools.${kind}`));
  }
  ok('the 3-D view saves DXF, GLB and JSON');

  // 5. stretch, bake, shrink
  await p.evaluate(() => { window.vellum.state.view.z *= 0.6; window.vellum.draw(); });
  await p.waitForTimeout(100);
  let g = await middle(p, '#grip');
  await drag(p, g, [g[0] + 150, g[1] - 60]);
  let v = await sheet(p, VIEW);
  assert.ok(v.rect.w > 760 && v.rect.h < 440, JSON.stringify(v.rect));
  const shape = await p.evaluate(() => { const c = document.querySelector('#live3d').getBoundingClientRect(); return c.width / c.height; });
  close([shape], [v.rect.w / v.rect.h], 0.02);
  const before = await picture(d, VIEW);
  await p.evaluate(() => window.vellum.rest());
  await p.waitForTimeout(150);
  assert.strictEqual(await p.getAttribute('#live3d', 'data-rest'), 'true');
  assert.ok(await p.evaluate(() => window.vellum.stills.has('blank-view')));
  const renders = await p.evaluate(() => window.vellum.stats().renders);
  await p.evaluate(() => { for (let i = 0; i < 10; i++) window.vellum.draw(); });
  assert.strictEqual(await p.evaluate(() => window.vellum.stats().renders), renders, 'a baked view is not drawn again');
  assert.notStrictEqual((await picture(d, VIEW)).n, before.n);
  await p.evaluate(() => { window.vellum.state.view.z = 0.05; window.vellum.draw(); });
  await p.waitForTimeout(100);
  assert.strictEqual(await p.evaluate(() => window.vellum.stills.size), 0, 'far away: the big picture is let go');
  ok('a 3-D view stretches, bakes to a picture at rest, and lets go of it far away');

  await choose(d, A);
  await draw(d, A, square(0.3, 0.3, 0.6, 0.6));
  const a0 = await sheet(p, A);
  g = await middle(p, '#grip');
  await p.evaluate(() => { window.vellum.state.view.z *= 0.6; window.vellum.draw(); }); await p.waitForTimeout(100);
  g = await middle(p, '#grip');
  await drag(p, g, [g[0] + 100, g[1] + 30]);
  const a1 = await sheet(p, A);
  close([a1.win.w / a1.rect.w, a1.win.u0, a1.win.v0], [a0.win.w / 640, a0.win.u0, a0.win.v0], 1e-6);
  assert.deepStrictEqual(a1.strokes.map((s) => s.pts), a0.strokes.map((s) => s.pts));
  ok('a stretched drawing keeps its scale and its strokes');

  // 2. lay over, see-through, lock
  await p.click('#addSheet');
  await p.waitForTimeout(200);
  await p.evaluate(([A, B]) => { const S = window.vellum.state.sheets, a = S.find((s) => s.id === A), b = S.find((s) => s.id === B); b.rect = Object.assign({}, b.rect, { x: a.rect.x + 60, y: a.rect.y + 60 }); window.vellum.fit([a, b]); }, [A, B]);
  await p.waitForTimeout(150);
  await p.click('#lockOpen');
  assert.strictEqual((await sheet(p, B)).rect.on, A);
  await p.click('#fadeOpen');
  await p.fill('#fade', '60');
  assert.deepStrictEqual([(await sheet(p, B)).rect.fade, await p.textContent('#fadeSaid')], [0.6, '60%']);
  await p.keyboard.press('Escape');
  ok('◑ sets how see-through; 🔓 locks over the sheet below');

  // 6. the drawing moves inside its frame, both sheets of the stack together
  await p.click('#insideOpen');
  await p.waitForSelector('#insideBar', { state: 'visible', timeout: 3000 });
  const was = await inch(p, A, 0, 0), wasB = await inch(p, B, 0, 0), strokes = (await sheet(p, B)).strokes.length;
  const box = await p.evaluate((B) => { const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === B)); return [r.body.x + r.body.w / 2, r.body.y + r.body.h / 2 + document.querySelector('#board').offsetTop]; }, B);
  await drag(p, box, [box[0] + 70, box[1] - 30]);
  close(await inch(p, A, 0, 0), [was[0] + 70, was[1] - 30], 1);
  close(await inch(p, B, 0, 0), [wasB[0] + 70, wasB[1] - 30], 1);
  const w0 = (await sheet(p, A)).win.w;
  await p.mouse.move(...box); await p.mouse.wheel(0, -200); await p.waitForTimeout(350);
  assert.ok((await sheet(p, A)).win.w < w0);
  const w1 = (await sheet(p, A)).win.w;
  await fingers(d, [[box[0] - 40, box[1]], [box[0] + 40, box[1]]], [[box[0] - 80, box[1]], [box[0] + 80, box[1]]]);
  await p.waitForTimeout(100);
  const a2 = await sheet(p, A), b2 = await sheet(p, B);
  close([w1 / a2.win.w], [2], 0.1);
  assert.deepStrictEqual([a2.win, a2.rect.hand, b2.rect.hand, b2.strokes.length], [b2.win, true, true, strokes]);
  await shot(d, 'tools-inside');
  // a bigger model does not move it
  await p.evaluate(() => window.vellum.applyReply(JSON.stringify({ reply: 'x', operations: [{ op: 'add', id: 'far', shape: 'box', color: 'red', center: [0, 0, 300], size: [200, 10, 10] }] })));
  await p.waitForTimeout(200);
  assert.deepStrictEqual((await sheet(p, A)).win, a2.win);
  await p.click('#insideCentre');
  assert.ok(!(await sheet(p, A)).rect.hand);
  await p.click('#insideDone');
  await p.waitForSelector('#insideBar', { state: 'hidden', timeout: 3000 });
  await p.click('#lockOpen');
  assert.strictEqual((await sheet(p, B)).rect.on, undefined);
  ok('✥ moves and zooms the drawing in its frame, the stack together, and a bigger model leaves it alone');

  // 9. a name of your own; the model under a drawing only when asked for, and it moves on its own
  await p.evaluate((A) => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === A); v.state.active = A; v.define(s, 'front', 'picked'); v.fit([s]); }, A);
  await p.waitForTimeout(150);
  await p.fill('#rename', 'Boot'); await p.press('#rename', 'Enter');
  assert.strictEqual(await p.textContent('#sheetName'), 'Sheet A · Boot');
  await p.selectOption('#define', 'side'); await p.selectOption('#define', 'front');
  assert.strictEqual((await sheet(p, A)).name, 'Boot', 'a new definition keeps the name');
  const plain = (await picture(d, A)).n;
  assert.strictEqual((await sheet(p, A)).rect.model, undefined, 'off to begin with');
  await p.click('#underOpen');
  await p.waitForSelector('#insideWhat', { state: 'visible', timeout: 3000 });
  assert.notStrictEqual((await picture(d, A)).n, plain);
  assert.strictEqual(await p.getAttribute('[data-moves="model"]', 'aria-pressed'), 'true');
  const pt = async () => { const s = await sheet(p, A); return inch(p, A, s.strokes[0].pts[0][0], s.strokes[0].pts[0][1]); };
  const line0 = await pt(), org0 = await inch(p, A, 0, 0), mid2 = await p.evaluate((A) => { const r = window.vellum.screenRect(window.vellum.state.sheets.find((s) => s.id === A)); return [r.body.x + r.body.w / 2, r.body.y + r.body.h / 2 + document.querySelector('#board').offsetTop]; }, A);
  await drag(p, mid2, [mid2[0] + 60, mid2[1] + 25]);
  close(await pt(), line0, 1);
  close(await inch(p, A, 0, 0), [org0[0] + 60, org0[1] + 25], 1);
  await shot(d, 'tools-underlay');
  await p.click('[data-moves="all"]');
  await drag(p, mid2, [mid2[0] - 60, mid2[1] - 25]);
  close(await pt(), [line0[0] - 60, line0[1] - 25], 1);
  await p.uncheck('#underlay');
  await p.waitForSelector('#insideBar', { state: 'hidden', timeout: 3000 });
  assert.strictEqual((await sheet(p, A)).rect.model, undefined);
  ok('a sheet can be renamed; the model under it is off until asked for, and moves alone or with the drawing');

  // 2. a 3-D view over a drawing: see-through, and the Pencil still draws below
  await p.evaluate(([A, V]) => { const S = window.vellum.state.sheets, f = (id) => S.find((s) => s.id === id); window.vellum.layOver(f(V), f(A)); window.vellum.state.active = A; window.vellum.fit([f(A)]); }, [A, VIEW]);
  await p.waitForTimeout(200);
  v = await sheet(p, VIEW);
  const a3 = await sheet(p, A);
  assert.deepStrictEqual([v.rect.on, v.rect.see, v.rect.w, v.rect.h], [A, true, a3.rect.w, a3.rect.h]);
  await draw(d, A, [[0.2, 0.8], [0.8, 0.8]]);
  assert.strictEqual((await sheet(p, A)).strokes.length, a3.strokes.length + 1);
  await shot(d, 'tools-view-over');
  ok('a 3-D view lies over a drawing, and the Pencil draws through it');

  // 7. the light, and the database at least once a minute
  await p.waitForFunction(() => window.vellum.state.sheets.every((s) => !s.dirty), null, { timeout: 12000 });
  assert.deepStrictEqual(fake.db.vl_sheets.get(A).win, (await sheet(p, A)).win);
  down = true;
  await draw(d, A, [[0.2, 0.9], [0.8, 0.9]]);
  await p.waitForFunction(() => document.querySelector('#pill').textContent === 'LOCAL ONLY', null, { timeout: 8000 });
  down = false;
  await p.evaluate(() => window.vellum.autosave());
  assert.strictEqual(await level(), 'on');
  await p.evaluate(() => { window.vellum.saver.storage = false; window.vellum.status(); });
  assert.strictEqual(await p.textContent('#pill span'), 'ISSUES');
  await p.click('#pill');
  assert.ok((await p.textContent('#toast')).includes('could not keep a copy'));
  await shot(d, 'tools-issues');
  await p.evaluate(() => { window.vellum.saver.storage = true; window.vellum.status(); });
  ok('the light: yellow when the database is out of reach, red with a reason, green again');

  // 3. deleting several
  const letters = await p.evaluate(() => { for (let i = 0; i < 3; i++) window.vellum.addSheet('sheet'); return window.vellum.state.sheets.filter((s) => s.letter).slice(-3).map((s) => s.id); });
  const kill = (id) => p.evaluate((id) => window.vellum.askDeleteSheet(window.vellum.state.sheets.find((s) => s.id === id)), id);
  await kill(letters[0]);
  await shot(d, 'tools-delete');
  await p.click('#confirmQuiet');
  await kill(letters[1]);
  await p.waitForTimeout(150);
  assert.ok(await p.isHidden('#confirm'));
  assert.deepStrictEqual(await p.evaluate((ids) => ids.map((id) => !!window.vellum.state.sheets.find((s) => s.id === id).rect.deleted), letters), [true, true, false]);
  await p.clock.install(); await p.clock.fastForward(61000);
  await kill(letters[2]);
  assert.ok(await p.isVisible('#confirm'));
  await p.click('#confirmNo');
  ok('Delete, and don’t ask for 1 minute');

  assert.deepStrictEqual(fake.problems, []);
  assert.deepStrictEqual(d.errors.filter((e) => !/Failed to load resource/.test(e)), []);
  // iPad held upright, and a phone: the buttons stay on the screen
  for (const [w, h] of [[834, 1194], [390, 844]]) {
    const o = await device(browser, { width: w, height: h }, fake);
    await o.page.evaluate(() => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === 'blank-A'); v.state.active = s.id; v.fit([s]); });
    await o.page.waitForTimeout(200);
    assert.ok(await o.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    for (const id of ['#fadeOpen', '#insideOpen', '#maxOpen', '#grip', '#pill']) if (await o.page.isVisible(id)) { const q = await o.page.locator(id).boundingBox(); assert.ok(q.x >= 0 && q.x + q.width <= w && q.y >= 0 && q.y + q.height <= h, `${id} at ${w}`); }
    await shot(o, `tools-${w}`);
    assert.deepStrictEqual(o.errors, []);
  }
  ok('no JavaScript errors; everything stays on the screen');
  await browser.close();
})().catch((e) => { console.error('FAIL', e.stack.split('\n').slice(0, 14).join('\n')); process.exit(1); });
