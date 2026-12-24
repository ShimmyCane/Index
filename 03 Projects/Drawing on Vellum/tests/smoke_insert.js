// Pictures on a sheet in a browser, at 1366, 820 and 390 wide: paste, the Insert menu's file input, drop, painting,
// moving, resizing, the width box, the Pencil over a picture, Undo, Delete, reload, the bucket (upload once, a second
// device, delete on removal, delete with the sheet). The database is a stand-in in memory; the live project is never
// contacted. Run: node "03 Projects/Drawing on Vellum/tests/smoke_insert.js" [screenshot dir]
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
const SHEET = 'blank-A';
const SIZES = [[1366, 900], [820, 1180], [390, 844]];
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

// A PNG with a green disc in the middle: the picture's centre is green, so a painted pixel is easy to tell from paper.
const SNIP = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAASwAAADICAIAAADdvUsCAAAC5ElEQVR42u3dQQ2DABBEUbTUAp4qDk/V0ROhGuiBHZiXfAWzeeddjv0rabDFBBKEEoSSIJQglAShBKEkCCUIJUEoQSgJQglCSRBKEEqCUIJQEoQShJIglCCUBKEEoSQIJQglQShBKAlCCUJJEEoQSoJQglAShBKEkiCUIJQEoQShpBsh/KyrFBWEEoQQCkIIJQghFIQQShBCKAghlCCEUBBCKEEIoSCEUIIQQkEIoQQhhIIQQglCCAUhhBKEEApCCCUIIczrtb2NACGEF2E7m9EghHAAHpAQQphlj0YIIQzihyKEEEbwQxFCCCP4oQghhCkCOYQQv6AghJBADiGEsFtguUMICeQQQggJ7HYIIYEcQgghgd0OISSQQwghJLDbIYQQQgghhAR2O4SQQA4hhBBCCCEkkEMIIYQQQggJ5BBCCCGEEEICOYQQQgghhBBCCCGEkMAuhxBCCCGEEEIIIYQQQgghhAT2OoQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgL7HELIIYEQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQsghgRBCCCGEEEIIIYQQQgghhBwSCCGEEEIIIYQQQgghh/4TQgghhBBCyOGzTwYhhBBCCCGHxQIhhBBCCCHksFsghBwSCCGEEEIIIYcEQgghh70CIeSQQAgh5LBbIIQcEgghhBx2C4SQQwIhhJDDboEQoogfhBAWO3QCCDVG0ewQaoyiqSGEcIyieSGEcEajMSGEcACk0SCE8CKcRoAQQkEIoQQhhIIQQglCCAUhhBKEEApCCCUIIRSEEEoQQigIIZQghFAQQihBCKEghFCCEEJBCKEEIYSCMAyhJAglCCVBKEEoQWgFCUIJQkkQShBKglCCUBKEEoSSIJQglAShBKEkCCUIJUEoQSgJQglCSRBKEEqCUIJQEoQShJIglCCUBKEEoSQIJQglQShBKAlCCUJJf/cDp3kDrFwDZaAAAAAASUVORK5CYII=', 'base64');

function fakeDatabase(sketches = []) {
  const db = { vl_boards: new Map(), vl_models: new Map(), vl_sheets: new Map(), vl_ops: new Map(), vl_notes: new Map(), vl_key_profiles: new Map(), sketch_details: new Map() };
  for (const row of sketches) db.sketch_details.set(row.id, row);
  const state = { db, files: new Map(), posts: new Map(), reads: [], problems: [], delayNext: false, started: null };
  state.handle = async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: CORS, body: body === undefined ? '' : JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return json(200);
    if (url.pathname.startsWith('/auth/')) return json(200, { access_token: 'a', refresh_token: 'r' });
    if (url.pathname.startsWith('/storage/')) {                      // the private bucket, in memory
      const key = decodeURIComponent(url.pathname.replace(/^\/storage\/v1\/object\/(authenticated\/)?vl-media\//, ''));
      if (req.method() === 'POST') {
        if (state.delayNext) { state.delayNext = false; state.started = key; await new Promise((r) => setTimeout(r, 2500)); }   // a slow upload
        state.files.set(key, Buffer.from(req.postDataBuffer() || ''));
        state.posts.set(key, (state.posts.get(key) || 0) + 1);
        return json(200, {});
      }
      if (req.method() === 'DELETE') return state.files.delete(key) ? json(200, {}) : json(404, { message: 'Object not found' });
      if (req.method() === 'GET') {
        state.reads.push(key);
        if (!state.files.has(key)) return json(404, { message: 'Object not found' });
        return route.fulfill({ status: 200, contentType: 'image/png', headers: CORS, body: state.files.get(key) });
      }
    }
    const table = url.pathname.split('/').pop();
    if (!db[table]) { state.problems.push('unknown table ' + table); return json(404, { message: 'no table' }); }
    if (req.method() === 'POST') {
      const ignore = (req.headers().prefer || '').includes('ignore-duplicates');
      for (const r of [].concat(req.postDataJSON())) {
        for (const k of Object.keys(r)) if (columns[table] && !columns[table].has(k)) state.problems.push(`${table} has no column ${k}`);
        if (!(ignore && db[table].has(r.id))) db[table].set(r.id, Object.assign({}, db[table].get(r.id), r));
      }
      return json(201);
    }
    let rows = [...db[table].values()];
    for (const [k, v] of url.searchParams) if (v.startsWith('eq.')) rows = rows.filter((r) => String(r[k]) === v.slice(3));
    const select = url.searchParams.get('select');
    if (select && select !== '*') {
      const parts = select.split(',');                              // "thumb:metadata->>thumb" reads as thumb
      for (const k of parts) if (columns[table] && !columns[table].has(k)) state.problems.push(`${table} has no column ${k}`);
      rows = rows.map((r) => Object.fromEntries(parts.map((k) => { const name = k.split(':')[0]; return [name, r[name] === undefined ? null : r[name]]; })));
    }
    return json(200, rows);
  };
  return state;
}

async function device(browser, viewport, fake) {
  const context = await browser.newContext({ viewport, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  await context.route('https://*.supabase.co/**', fake.handle);
  const page = await context.newPage();
  const errors = [];
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.request().method()} ${r.url().slice(0, 120)}`); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(PAGE);
  await page.waitForFunction(() => window.vellum && window.vellum.inserts && window.vellum.state.sheets.length);
  const cdp = await context.newCDPSession(page);
  return { context, page, cdp, errors };
}

// Where a point on a sheet (inches) is on the page, in CSS pixels.
const spot = (page, sid, u, v) => page.evaluate(([sid, u, v]) => {
  const s = window.vellum.state.sheets.find((x) => x.id === sid), r = window.vellum.screenRect(s), k = r.body.w / s.win.w;
  return [r.body.x + (u - s.win.u0) * k, r.body.y + (v - s.win.v0) * k + document.querySelector('#board').offsetTop];
}, [sid, u, v]);
const pics = (page, sid) => page.evaluate((sid) => (window.vellum.state.sheets.find((x) => x.id === sid).rect.pics || []).map((p) => JSON.parse(JSON.stringify(p))), sid);
const picked = (page) => page.evaluate(() => { const p = window.vellum.inserts.picked(); return p ? p.id : null; });
const scale = (page, sid) => page.evaluate((sid) => { const s = window.vellum.state.sheets.find((x) => x.id === sid); return s.win.w / window.vellum.screenRect(s).body.w; }, sid);
// The colour under a point of the sheet, as the board paints it.
const colour = (page, sid, u, v) => page.evaluate(([sid, u, v]) => {
  const s = window.vellum.state.sheets.find((x) => x.id === sid), r = window.vellum.screenRect(s), k = r.body.w / s.win.w, d = window.devicePixelRatio || 1;
  const x = r.body.x + (u - s.win.u0) * k, y = r.body.y + (v - s.win.v0) * k;
  return Array.from(document.querySelector('#board').getContext('2d').getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data);
}, [sid, u, v]);
const isPicture = (c) => Math.abs(c[0] - 255) + Math.abs(c[1] - 253) + Math.abs(c[2] - 247) > 60;
const centre = (p) => [p.u + p.w / 2, p.v + p.h / 2];
// A point on picture `id` that no picture above it covers (a tap picks the topmost one), in sheet inches.
const freePoint = (page, sid, id) => page.evaluate(([sid, id]) => {
  const list = window.vellum.state.sheets.find((x) => x.id === sid).rect.pics, i = list.findIndex((q) => q.id === id), me = list[i];
  const above = list.slice(i + 1), inside = (q, u, v) => u >= q.u && u <= q.u + q.w && v >= q.v && v <= q.v + q.h;
  for (const fy of [0.5, 0.35, 0.65, 0.2, 0.8, 0.5]) for (const fx of [0.5, 0.3, 0.7, 0.15, 0.85]) {
    const u = me.u + fx * me.w, v = me.v + fy * me.h;
    if (!above.some((q) => inside(q, u, v))) return [u, v];
  }
  throw new Error('no free point on ' + id);
}, [sid, id]);
const show = async (page, sid) => { await page.evaluate((sid) => window.vellum.fit([window.vellum.state.sheets.find((s) => s.id === sid)]), sid); await page.waitForTimeout(250); };
const calm = (page) => page.waitForFunction(() => document.querySelector('#toast').hidden, null, { timeout: 8000 }).catch(() => {});
const b64 = SNIP.toString('base64');
async function pasteSnip(page) {
  await page.evaluate(async (b64) => {
    const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([u8], 'snip.png', { type: 'image/png' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, b64);
}
async function dropSnip(page, x, y) {
  await page.evaluate(async ([b64, x, y]) => {
    const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([u8], 'dropped.png', { type: 'image/png' }));
    document.querySelector('#board').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  }, [b64, x, y]);
}
// A pencil stroke, as a pen does it (CDP pen events), across page pixels.
async function pen(d, pts) {
  const send = (type, [x, y], buttons) => d.cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: 0.5 });
  await send('mousePressed', pts[0], 1);
  for (let i = 1; i < pts.length; i++) for (let j = 1; j <= 8; j++) await send('mouseMoved', [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * j / 8, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * j / 8], 1);
  await send('mouseReleased', pts[pts.length - 1], 0);
}
async function signIn(page) {
  await page.click('#gear');
  await page.fill('#email', 'someone@example.com');
  await page.fill('#password', 'not-a-real-password');
  await page.click('#signIn button');
  await page.waitForFunction(() => !document.querySelector('#signedIn').hidden, null, { timeout: 8000 });
  await page.click('#closeDrawer');
}

async function run(browser, [width, height], fake) {
  const tag = String(width);
  const shot = async (page, name) => { if (shots) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(shots, `insert-${tag}-${name}.png`) }); } };
  const flat = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${tag}: no sideways scroll`);
  const d = await device(browser, { width, height }, fake);
  const p = d.page;
  await show(p, SHEET);
  await calm(p);

  // The Insert menu: five choices, each 48 px or taller; Escape closes it; the tools do not run under the gear.
  await p.click('#chestOpen'); await p.click('#insertOpen');
  const rows = await p.$$eval('#insertMenu button', (bs) => bs.map((b) => b.getBoundingClientRect().height));
  assert.strictEqual(rows.length, 5, `${tag}: five menu choices`);
  assert.ok(rows.every((h) => h >= 48), `${tag}: menu choices are 48 px or taller`);
  await shot(p, '0-menu');
  await p.keyboard.press('Escape');
  assert.strictEqual(await p.isHidden('#insertMenu'), true, `${tag}: Escape closes the menu`);
  const tools = await p.evaluate(() => { const g = document.querySelector('#gear').getBoundingClientRect(); return [...document.querySelectorAll('#tools button')].map((b) => { const r = b.getBoundingClientRect(); return { ok: r.right <= innerWidth && r.bottom <= innerHeight && !(r.right > g.left && r.left < g.right && r.bottom > g.top && r.top < g.bottom), h: r.height }; }); });
  assert.ok(tools.every((t) => t.ok), `${tag}: tools fit and stay clear of the gear`);
  assert.ok(tools.every((t) => t.h >= 48), `${tag}: tool buttons are 48 px or taller`);
  await flat(p);

  // 1. Paste (a snip on a PC): into the sheet in use, picked, and painted.
  await pasteSnip(p);
  await p.waitForFunction((sid) => (window.vellum.state.sheets.find((s) => s.id === sid).rect.pics || []).length === 1, SHEET);
  const first = (await pics(p, SHEET))[0];
  assert.ok(first.w > 0 && first.h > 0 && Math.abs(first.w / first.h - 300 / 200) < 0.01, `${tag}: keeps the proportions`);
  assert.ok(first.w <= 0.6 * (await p.evaluate((sid) => window.vellum.state.sheets.find((s) => s.id === sid).win.w, SHEET)) + 1e-6, `${tag}: 60% of the window or less`);
  assert.strictEqual(await picked(p), first.id, `${tag}: the pasted picture is picked`);
  const mid = centre(first);
  assert.ok(isPicture(await colour(p, SHEET, mid[0], mid[1])), `${tag}: the picture is painted`);
  await shot(p, '1-pasted');

  // 2. The Insert menu's photo choice (the file chooser, as on a phone).
  await p.click('#pickDone');
  const chosen = p.waitForEvent('filechooser');
  await p.click('#chestOpen'); await p.click('#insertOpen');
  await p.click('#insertPhoto');
  await (await chosen).setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: SNIP });
  await p.waitForFunction((sid) => (window.vellum.state.sheets.find((s) => s.id === sid).rect.pics || []).length === 2, SHEET);
  const second = (await pics(p, SHEET))[1];
  assert.ok(second.u > first.u && second.v > first.v, `${tag}: the second one steps down and right`);
  await calm(p);

  // 3. Drop onto the sheet: lands where it was dropped.
  const dropAt = await spot(p, SHEET, await p.evaluate((sid) => { const s = window.vellum.state.sheets.find((x) => x.id === sid); return s.win.u0 + s.win.w * 0.2; }, SHEET), await p.evaluate((sid) => { const s = window.vellum.state.sheets.find((x) => x.id === sid); return s.win.v0 + s.win.h * 0.3; }, SHEET));
  await dropSnip(p, dropAt[0], dropAt[1]);
  await p.waitForFunction((sid) => (window.vellum.state.sheets.find((s) => s.id === sid).rect.pics || []).length === 3, SHEET);
  let third = (await pics(p, SHEET))[2];
  let c3 = centre(third);
  const k = await scale(p, SHEET);
  const want = await p.evaluate(([sid, x, y]) => { const s = window.vellum.state.sheets.find((q) => q.id === sid), r = window.vellum.screenRect(s), kk = s.win.w / r.body.w; return [s.win.u0 + (x - r.body.x) * kk, s.win.v0 + (y - r.body.y - 60) * kk]; }, [SHEET, dropAt[0], dropAt[1]]);
  assert.ok(Math.abs(c3[0] - want[0]) < 0.05 && Math.abs(c3[1] - want[1]) < 0.05, `${tag}: centred on the drop`);
  assert.ok(k > 0, 'scale');
  await calm(p);
  await shot(p, '2-three-pictures');

  // 4. Move tool: a tap picks the picture; a drag moves it (and the board does not pan).
  await p.click('[data-tool="hand"]');
  const before = await pics(p, SHEET);
  const f1 = await freePoint(p, SHEET, third.id);                // the top picture: always free to tap
  const at1 = await spot(p, SHEET, f1[0], f1[1]);
  await p.mouse.click(at1[0], at1[1]);
  assert.strictEqual(await picked(p), third.id, `${tag}: a tap with the Move tool picks the picture`);
  const view0 = await p.evaluate(() => JSON.stringify(window.vellum.state.view));
  await p.mouse.move(at1[0], at1[1]);
  await p.mouse.down();
  for (let i = 1; i <= 6; i++) await p.mouse.move(at1[0] + 12 * i, at1[1] + 6 * i);
  await p.mouse.up();
  const moved = (await pics(p, SHEET)).find((q) => q.id === third.id), kk = await scale(p, SHEET);
  assert.ok(Math.abs((moved.u - third.u) - 72 * kk) < 0.05 && Math.abs((moved.v - third.v) - 36 * kk) < 0.05, `${tag}: dragged where the pointer went`);
  third = moved;
  c3 = centre(third);
  assert.strictEqual(await p.evaluate(() => JSON.stringify(window.vellum.state.view)), view0, `${tag}: the board did not pan`);
  assert.ok(before.length === 3);
  await shot(p, '3-moved');

  // 5. The Pencil draws over a picture that is not picked.
  await p.click('#pickDone');
  await p.click('[data-tool="pencil"]');
  const strokes0 = (await p.evaluate((sid) => window.vellum.state.sheets.find((s) => s.id === sid).strokes.length, SHEET));
  const c2 = centre(second);                               // the Pencil does not pick: it draws over whatever is there
  const y2 = await spot(p, SHEET, c2[0], c2[1]);
  await pen(d, [[y2[0] - 60, y2[1]], [y2[0] + 60, y2[1] + 4]]);
  await p.waitForTimeout(250);
  assert.strictEqual(await p.evaluate((sid) => window.vellum.state.sheets.find((s) => s.id === sid).strokes.length, SHEET), strokes0 + 1, `${tag}: the Pencil drew over the picture`);
  assert.strictEqual((await pics(p, SHEET)).length, 3, `${tag}: the picture is still there`);

  // 6. The corner handle: resizes from the opposite corner, keeping the proportions.
  await p.click('[data-tool="hand"]');
  const t3 = await spot(p, SHEET, c3[0], c3[1]);
  await p.mouse.click(t3[0], t3[1]);
  assert.strictEqual(await picked(p), third.id, `${tag}: the dropped picture is picked`);
  const h0 = await (await p.waitForSelector('#pickHandle:not([hidden])')).boundingBox();
  const beforeSize = (await pics(p, SHEET)).find((q) => q.id === third.id);
  await p.mouse.move(h0.x + h0.width / 2, h0.y + h0.height / 2);
  await p.mouse.down();
  for (let i = 1; i <= 6; i++) await p.mouse.move(h0.x + h0.width / 2 + 10 * i, h0.y + h0.height / 2 + 4 * i);
  await p.mouse.up();
  const sized = (await pics(p, SHEET)).find((q) => q.id === third.id);
  assert.ok(sized.w > beforeSize.w + 0.5, `${tag}: the handle made it bigger`);
  assert.ok(Math.abs(sized.w / sized.h - 1.5) < 0.01, `${tag}: the handle keeps the proportions`);
  assert.ok(Math.abs(sized.u - beforeSize.u) < 1e-6 && Math.abs(sized.v - beforeSize.v) < 1e-6, `${tag}: the upper left stays`);
  await shot(p, '4-resized');

  // 7. The width box: typed as feet and inches, keeps the proportions.
  await p.fill('#pickWidth', '2\'-6"');
  await p.press('#pickWidth', 'Enter');
  await p.waitForTimeout(200);
  const typed = (await pics(p, SHEET)).find((q) => q.id === third.id);
  assert.ok(Math.abs(typed.w - 30) < 1e-6 && Math.abs(typed.w / typed.h - 1.5) < 0.01, `${tag}: a width of 2'-6" is 30 inches`);
  assert.strictEqual(await p.inputValue('#pickWidth'), '2\'-6"', `${tag}: the box reads back in feet and inches`);
  await p.fill('#pickWidth', 'rubbish');
  await p.press('#pickWidth', 'Enter');
  await p.waitForTimeout(150);
  assert.ok(Math.abs((await pics(p, SHEET)).find((q) => q.id === third.id).w - 30) < 1e-6, `${tag}: rubbish leaves the width alone`);
  await shot(p, '5-width');

  // 8. Remove, then Undo puts it back; then a picture is picked and removed with the Delete key.
  await p.click('#pickRemove');
  assert.strictEqual((await pics(p, SHEET)).length, 2, `${tag}: removed`);
  await p.click('#undoStroke');
  assert.strictEqual((await pics(p, SHEET)).length, 3, `${tag}: Undo puts it back`);
  assert.strictEqual(await picked(p), third.id);
  await p.click('#pickDone');

  // 9. Reload keeps it; signed in, every picture is uploaded once to its own path.
  await p.waitForTimeout(900);
  await p.reload();
  await p.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  await show(p, SHEET);
  assert.strictEqual((await pics(p, SHEET)).length, 3, `${tag}: reload keeps the pictures`);
  assert.ok(isPicture(await colour(p, SHEET, mid[0], mid[1])), `${tag}: and paints them again`);
  await shot(p, '6-reloaded');
  await signIn(p);
  await p.evaluate(() => window.vellum.syncSheets());
  const ids = (await pics(p, SHEET)).map((q) => q.id);
  for (const id of ids) assert.strictEqual(fake.posts.get(`${SHEET}/${id}`), 1, `${tag}: ${id} uploaded once`);
  assert.ok(ids.every((id) => fake.files.has(`${SHEET}/${id}`)), `${tag}: all three are in the bucket`);
  assert.ok((await pics(p, SHEET)).every((q) => q.sent === true), `${tag}: marked as sent`);
  await p.evaluate(() => window.vellum.syncSheets());
  assert.ok(ids.every((id) => fake.posts.get(`${SHEET}/${id}`) === 1), `${tag}: a second sync sends nothing again`);

  // 10. Removed and synced: the bucket file goes. Then the file is kept until the sheet is deleted.
  const gone = ids[2];                                   // the top one: its middle is free to tap
  const f2b = await freePoint(p, SHEET, gone);
  const t2 = await spot(p, SHEET, f2b[0], f2b[1]);
  await p.click('[data-tool="hand"]');
  await p.mouse.click(t2[0], t2[1]);
  assert.strictEqual(await picked(p), gone, `${tag}: the one to remove is picked`);
  await p.keyboard.press('Delete');
  assert.strictEqual((await pics(p, SHEET)).length, 2, `${tag}: Delete removes the picked picture`);
  await p.evaluate(() => window.vellum.syncSheets());
  assert.ok(!fake.files.has(`${SHEET}/${gone}`), `${tag}: its bucket file is deleted at the sync`);
  assert.ok(fake.files.has(`${SHEET}/${ids[0]}`) && fake.files.has(`${SHEET}/${ids[1]}`), `${tag}: the others stay`);
  await shot(p, '7-removed-synced');

  // 11. A second device, signed in, sees the pictures from the bucket.
  const d2 = await device(browser, { width, height }, fake);
  const q = d2.page;
  await signIn(q);
  await q.evaluate(() => window.vellum.refresh());
  await show(q, SHEET);
  await q.waitForFunction((sid) => { const s = window.vellum.state.sheets.find((x) => x.id === sid); return s && !s.partial && (s.rect.pics || []).length === 2; }, SHEET, { timeout: 10000 });
  await q.waitForTimeout(700);
  assert.ok(fake.reads.some((key) => key === `${SHEET}/${ids[0]}`), `${tag}: the second device fetched the picture from the bucket`);
  const c1 = centre((await pics(q, SHEET))[0]);
  assert.ok(isPicture(await colour(q, SHEET, c1[0], c1[1])), `${tag}: the second device paints it`);
  await shot(q, '8-second-device');
  await flat(q);
  await d2.context.close();

  // 12. Delete the sheet: its pictures are deleted from the bucket and from this device.
  const kept = await p.evaluate((id) => window.VL.store.get(`pic:${id}`).then((b) => !!b), ids[0]);
  assert.ok(kept, `${tag}: the file is kept on this device`);
  await p.evaluate(() => window.vellum.askDeleteSheet(window.vellum.state.sheets.find((s) => s.id === 'blank-A')));
  await p.click('#confirmYes');
  await p.waitForTimeout(300);
  await p.evaluate(() => window.vellum.syncSheets());
  assert.ok(![...fake.files.keys()].some((k) => k.startsWith(`${SHEET}/`)), `${tag}: the sheet's files are gone from the bucket`);
  assert.strictEqual(await p.evaluate((id) => window.VL.store.get(`pic:${id}`).then((b) => !!b), ids[0]), false, `${tag}: and from this device`);
  await shot(p, '9-deleted');

  await flat(p);
  assert.deepStrictEqual(fake.problems, [], `${tag}: the database has the columns it needs`);
  assert.deepStrictEqual(d.errors, [], `${tag}: no page errors`);
  assert.deepStrictEqual(d2.errors, [], `${tag}: no page errors on the second device`);
  await d.context.close();
  console.log(`ok ${tag} wide: menu, paste, file, drop, move, Pencil, handle, width, undo, reload, bucket, second device, delete`);
}

// The Sketch detail library puts a sketch on the sheet; then a slow upload is raced: while the bucket holds one file,
// the top picture is moved, a picture is added, and the picture being uploaded is removed. Nothing done meanwhile is lost,
// and the removed file is deleted from the bucket.
async function sketchAndRace(browser, [width, height]) {
  const tag = String(width);
  const sketch = { id: 'sk1', name: 'Bracket', scale: '3"=1\'-0"', tags: 'steel', updated_at: '2026-12-01T00:00:00Z', thumb: null, source: null,
    items: [{ kind: 'stroke', pts: [[0, 0], [4, 0], [4, 2], [0, 2], [0, 0]] }] };
  const fake = fakeDatabase([sketch]);
  const d = await device(browser, { width, height }, fake);
  const p = d.page;
  const shot = async (page, name) => { if (shots) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(shots, `insert-${tag}-${name}.png`) }); } };
  await show(p, SHEET);
  await signIn(p);
  // the library: a sketch goes on the sheet at real size
  await pasteSnip(p);
  await p.waitForFunction((sid) => (window.vellum.state.sheets.find((s) => s.id === sid).rect.pics || []).length === 1, SHEET);
  await p.click('#chestOpen'); await p.click('#insertOpen');
  await p.click('#insertDetail');
  const card = p.locator('.dl-card[data-id="sk1"]');
  await card.waitFor({ timeout: 10000 });
  await card.click();
  await p.waitForSelector('.dl-put:not([disabled])', { timeout: 10000 });
  await p.click('.dl-put');
  await p.waitForFunction((sid) => { const l = window.vellum.state.sheets.find((s) => s.id === sid).rect.pics; return l.length === 2 && l[1].kind === 'detail'; }, SHEET, { timeout: 10000 });
  const detail = (await pics(p, SHEET))[1];
  assert.ok(detail.kind === 'detail' && detail.w >= 4 && detail.w < 5, `${tag}: a sketch 4 real inches wide is 4 inches on the sheet, whatever its scale`);
  await shot(p, '10-sketch-detail');
  await p.evaluate(() => window.vellum.inserts.unpick());
  await p.keyboard.press('Escape');
  // the race: hold the next upload, then move, add and remove while it waits
  await p.waitForTimeout(300);
  await p.evaluate(() => window.vellum.inserts.unpick());
  fake.delayNext = true;
  const syncing = p.evaluate(() => window.vellum.syncSheets());
  await until(() => fake.started);
  const inflight = fake.started.split('/')[1];
  await p.click('[data-tool="hand"]');
  const top = (await pics(p, SHEET))[1];
  const f = await freePoint(p, SHEET, top.id);
  const at = await spot(p, SHEET, f[0], f[1]);
  await p.mouse.click(at[0], at[1]);
  await p.mouse.move(at[0], at[1]);
  await p.mouse.down();
  for (let i = 1; i <= 5; i++) await p.mouse.move(at[0] + 10 * i, at[1] + 4 * i);
  await p.mouse.up();
  const movedU = (await pics(p, SHEET)).find((q) => q.id === top.id).u;
  assert.ok(Math.abs(movedU - top.u) > 0.01, `${tag}: the top picture moved during the upload`);
  await p.evaluate(async (b64) => {
    const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    await window.vellum.inserts.add(new File([u8], 'added.png', { type: 'image/png' }));
  }, b64);
  await p.evaluate((id) => {
    const s = window.vellum.state.sheets.find((x) => x.id === 'blank-A');
    window.vellum.inserts.pick(s, s.rect.pics.find((q) => q.id === id));
  }, inflight);
  await p.keyboard.press('Delete');
  await syncing;
  await p.waitForTimeout(200);
  const after = await pics(p, SHEET);
  assert.ok(!after.some((q) => q.id === inflight), `${tag}: the removed picture is gone`);
  assert.strictEqual(after.find((q) => q.id === top.id).u, movedU, `${tag}: the move made during the upload is kept`);
  assert.strictEqual(after.length, 2, `${tag}: the added picture is there (detail and added)`);
  assert.ok(!fake.files.has(`${SHEET}/${inflight}`), `${tag}: the removed picture's bucket file is deleted`);
  await p.evaluate(() => window.vellum.syncSheets());
  for (const q of await pics(p, SHEET)) assert.ok(fake.files.has(`${SHEET}/${q.id}`), `${tag}: ${q.id} is in the bucket`);
  // the splat choice opens its own dialog, with no error
  await p.click('#chestOpen'); await p.click('#insertOpen');
  await p.click('#insertSplat');
  await p.waitForTimeout(300);
  assert.deepStrictEqual(d.errors, [], `${tag}: no page errors in the sketch and race scenario`);
  console.log(`ok ${tag} wide: sketch detail from the library, slow upload raced (move, add, remove)`);
  await d.context.close();
}
async function until(fn) {
  for (let i = 0; i < 400; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 25)); }
  throw new Error('timed out waiting');
}

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  for (const size of SIZES) {
    const fake = fakeDatabase();
    await run(browser, size, fake);
    await sketchAndRace(browser, size);
  }
  await browser.close();
  console.log('ok insert smoke');
})().catch((e) => { console.error(e); process.exit(1); });
