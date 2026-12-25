// Projects in the page: brought over from 1.7.0, saved as a file and opened, seen through a window, and PDFs from elsewhere.
// Made-up work. node tests/smoke_files.js
const { run, fakeDatabase } = require('./page.js'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const T = '2026-05-01T10:00:00.000Z', PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGM4EWCDFTEMLQkAWbdVAWo82ZEAAAAASUVORK5CYII=', 'base64');
const win = { u0: -20, v0: -14.375, w: 40, h: 28.75 }, wave = (v) => Array.from({ length: 30 }, (_, i) => [i - 15, v + Math.sin(i / 3) * 2, 0.5]);
const sheet = (id, letter, kind, x, rect) => ({ id, board_id: 'kite', letter, kind, def: { how: 'chosen' }, name: 'Kite', rect: Object.assign({ x, y: 0 }, rect), win, status: 'draft', reply: '', note: '', updated_at: T,
  strokes: [{ id: `${id}k1`, pts: wave(-4) }, { id: `${id}k2`, pts: wave(3), c: 'blue', weight: 'w3' }, { id: `${id}n`, tool: 'note', pts: [[0, 0, 0.5], [6, -9, 0.5]], text: 'spar', h: 0.8, box: 4, c: 'black' }], speech: [], takes: [] });
const old = () => ({
  vl_boards: [{ id: 'kite', name: 'Kite', view: {}, updated_at: T }, { id: 'birdfeeder', name: 'Birdfeeder', view: {}, updated_at: T }], vl_models: [], vl_ops: [], vl_key_profiles: [],
  vl_sheets: [sheet('k-A', 'A', 'front', 0, { pics: [{ id: 'photo1', kind: 'photo', name: 'tail', u: 5, v: 4, w: 8, h: 8, fade: 1, type: 'image/png', sent: true, from: {} }] }), sheet('k-B', 'B', 'top', 700)],
  vl_notes: [{ id: 'n1', sheet_id: 'k-A', body: 'longer tail', status: 'new', created_at: T }],
});
const until = (d, fn, arg) => d.page.waitForFunction(fn, arg, { timeout: 15000 });
const fits = async (d) => assert.ok(await d.app(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
const press = (d, name) => d.page.getByRole('button', { name, exact: true }).click();

// Registered: each service played by a stand-in, so only the wiring is tested, not the services.
const PARTS = {
  'https://www.dropbox.com/static/api/2/dropins.js': 'window.Dropbox = { choose: (o) => o.success([{ link: "https://dl.example/a.pdf", name: "a.pdf" }]) };',
  'https://accounts.google.com/gsi/client': 'window.google = { accounts: { oauth2: { initTokenClient: (o) => ({ requestAccessToken: () => o.callback({ access_token: "g", expires_in: 3600 }) }) } } };',
  'https://apis.google.com/js/api.js': `window.gapi = { load: (n, o) => { const B = function () { const b = new Proxy({}, { get: (t, k) => (k === "build" ? () => ({ setVisible: () => b.cb({ action: "picked", docs: [{ id: "f1", name: "b.pdf" }] }) }) : k === "cb" ? t.cb : (v) => { if (k === "setCallback") t.cb = v; return b; }) }); return b; };
    const V = function () { const v = { setMimeTypes: () => v, setMode: () => v }; return v; }; google.picker = { PickerBuilder: B, DocsView: V, ViewId: {}, DocsViewMode: {}, Action: { PICKED: "picked", CANCEL: "cancel" } }; o.callback(); } };`,
  'https://cdn01.boxcdn.net/platform/elements/26.3.0/en-US/picker.js': 'window.Box = { FilePicker: function () { this.on = {}; this.addListener = (k, f) => { this.on[k] = f; }; this.hide = () => {}; this.show = () => this.on.choose([{ id: "7", name: "c.pdf" }]); } };',
};
async function services(browser) {
  const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const server = require('http').createServer((q, a) => {
    const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; }
    a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); a.end(fs.readFileSync(f));
  });
  await new Promise((yes) => server.listen(0, yes));
  const context = await browser.newContext(), asked = [], site = `http://localhost:${server.address().port}`;
  await context.route(/^https:/, (q) => {
    const url = q.request().url(), headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.request().method() === 'OPTIONS') return q.fulfill({ status: 200, headers });
    asked.push([url, q.request().headers().authorization || '']);
    if (PARTS[url]) return q.fulfill({ contentType: 'text/javascript', body: PARTS[url] });
    if (url.startsWith('https://account.box.com/')) return q.fulfill({ status: 302, headers: { location: `${site}/js/data/box.html?code=c&state=${new URL(url).searchParams.get('state')}` } });
    if (url === 'https://fn.example/box') return q.fulfill({ headers, contentType: 'application/json', body: '{"access_token":"x","expires_in":3600}' });
    return q.fulfill({ headers, contentType: 'application/pdf', body: '%PDF' });
  });
  const page = await context.newPage();
  await page.goto(`${site}/index.html`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes');
  await page.evaluate(() => {
    VL.SERVICES = { dropbox: { appKey: 'k' }, google: { clientId: 'c', apiKey: 'k', project: '1' }, box: { clientId: 'c', tokenUrl: 'https://fn.example/box' } };
    window.got = [];
    const run = window.vellum.run;
    window.vellum.run = (id, arg) => (id === 'prints.import' ? !!window.got.push([arg.name, arg.type, arg.size]) : run(id, arg));
  });
  for (const [id, name] of [['dropbox', 'a.pdf'], ['drive', 'b.pdf'], ['box', 'c.pdf']]) {
    await page.evaluate((c) => window.vellum.run(`cloud.${c}`), id);
    await page.getByRole('button', { name: 'Choose a PDF' }).click();
    await page.waitForFunction((n) => window.got.some((g) => g[0] === n && g[1] === 'application/pdf' && g[2] === 4), name, { timeout: 8000 });
  }
  assert.deepStrictEqual(asked.filter(([, a]) => a).map(([, a]) => a), ['Bearer g', 'Bearer x']);
  await context.close(); server.close();
}

run('files', async ({ browser, open, shot }) => {
  await services(browser);
  // Signed in for the first time: it is offered, once, and all of it comes.
  const database = fakeDatabase(old());
  database.files.set('k-A/photo1', { body: PNG, type: 'image/png' });
  const d = await open({ database, signedIn: true });
  await d.page.getByText('Bring over your projects from 1.7.0?').waitFor();
  await shot(d, 'offer');
  await press(d, 'Bring them over');
  await until(d, () => window.vellum.doc.project().id === 'kite');
  assert.deepStrictEqual(await d.app(() => ({ s: window.vellum.doc.sheets().length, i: window.vellum.doc.items('k-A').length, n: window.vellum.doc.all('notes').length })), { s: 2, i: 4, n: 1 });
  await d.app(() => window.vellum.board.fit(null));
  await d.page.waitForTimeout(700);
  await shot(d, 'brought');
  await d.app(() => window.vellum.data.syncNow());
  assert.ok(database.db.vl2_items.has('k-A.k-Ak1') && !database.asked.some((a) => /^(POST|DELETE).*k-A/.test(a)), 'sent as new rows; 1.7.0’s files are left alone');
  // Asked again there is nothing more, and a change made since is not undone.
  await d.app(() => window.vellum.doc.change('x', (tx) => tx.patch('sheets', 'k-A', { name: 'Mine' })));
  assert.deepStrictEqual((await d.app(() => window.vellum.data.from17.bring(['kite']))).brought, []);
  assert.strictEqual(await d.app(() => window.vellum.doc.sheet('k-A').name), 'Mine');

  // Saved as a file, and opened: the same drawing, under its own ids.
  const [down] = await Promise.all([d.page.waitForEvent('download'), d.app(() => window.vellum.run('file.save'))]);
  assert.match(down.suggestedFilename(), /^Kite \d{4}-\d\d-\d\d\.vellum$/);
  const file = path.join(os.tmpdir(), `vellum-${process.pid}.vellum`);
  await down.saveAs(file);
  const choose = async (p) => { const [c] = await Promise.all([d.page.waitForEvent('filechooser'), d.app(() => window.vellum.run('file.open'))]); await c.setFiles(p); };
  await choose(file);
  await until(d, () => window.vellum.doc.project().name === 'Kite (copy)');
  const plain = () => { const a = window.vellum.doc; return a.sheets().map((s) => [s.number, s.x, s.kind, a.items(s.id).map((i) => [i.kind, i.z, i.pts || i.text || i.u, i.color, i.weight])]).sort(); };
  const copy = await d.app(plain), pic = await d.app(async () => { const m = window.vellum.doc.all('media')[0]; return [m.path, (await window.vellum.data.media.get(m.id)).size]; });
  assert.match(pic[0], /^2\//); assert.strictEqual(pic[1], PNG.length);
  await d.app(() => window.vellum.data.openProject('kite'));
  assert.deepStrictEqual(copy, await d.app(plain));
  fs.writeFileSync(file, fs.readFileSync(file).subarray(0, 900));
  await choose(file);
  await d.page.getByText('cut short').first().waitFor();
  assert.strictEqual((await d.app(() => window.vellum.data.projects())).length, 2, 'a broken file makes no project');
  fs.unlinkSync(file);
  assert.ok(d.errors.length && d.errors.splice(0).every((e) => /cut short/.test(e)));

  // The panel.
  await d.app(() => { window.vellum.ui.open('projects'); });
  await d.page.locator('.projects .one').first().waitFor();
  await shot(d, 'panel');

  // A window into the other project: linked, following it, then bound.
  const other = await d.app(async () => (await window.vellum.data.newProject('House')).id);
  await d.app(() => { window.vellum.ui.open(null); window.vellum.run('link.sheet'); });
  await d.page.selectOption('.dialog select', 'kite');
  await d.page.locator('.windows .one').first().waitFor();
  await d.page.waitForTimeout(700);
  await shot(d, 'window');
  await d.page.locator('.windows .one').first().click();
  await until(d, () => window.vellum.doc.sheets().some((s) => s.link));
  await d.page.waitForTimeout(700);
  await shot(d, 'linked');
  const link = await d.app(() => { const s = window.vellum.sheet(); return [s.link.mode, s.link.sheet, window.vellum.doc.items(s.id).length]; });
  assert.deepStrictEqual(link, ['link', 'k-A', 0]);
  const ink = () => d.app(() => { const s = window.vellum.sheet(), c = window.vellum.board.picture(s, 300), q = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < q.length; i += 4) if (q[i] + q[i + 1] + q[i + 2] < 500 && q[i + 3] > 100) n++; return n; });
  assert.ok(await ink() > 100, 'the other sheet shows');
  await d.app(() => window.vellum.run('link.bind'));
  await until(d, () => window.vellum.doc.items(window.vellum.sheet().id).length === 4);
  assert.ok(await ink() > 100);
  await d.app(() => window.vellum.run('app.undo'));
  await until(d, () => window.vellum.sheet().link.mode === 'link');
  await d.app(() => window.vellum.run('link.open'));
  await until(d, () => window.vellum.doc.project().id === 'kite' && window.vellum.sheet().id === 'k-A');
  void other;

  // PDFs from elsewhere: not registered yet, so it says what to do, and nothing of theirs is loaded.
  for (const id of ['cloud.dropbox', 'cloud.drive', 'cloud.box']) {
    await d.app((c) => window.vellum.run(c), id);
    await d.page.locator('.dialog .steps li').first().waitFor();
    if (id === 'cloud.box') await shot(d, 'box');
    await d.page.keyboard.press('Escape');
  }
  assert.strictEqual(await d.app(() => document.querySelectorAll('script[src^="http"]').length), 0);
  await d.done();

  // Not signed in: 1.7.0's work on this device is offered, and its own store is as it was.
  const alone = await open({ size: 'ipad' });
  await alone.app(async (s) => {
    const db = await new Promise((yes) => { const r = indexedDB.open('vl.drawing-on-vellum', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => yes(r.result); });
    const t = db.transaction('kv', 'readwrite').objectStore('kv');
    t.put({ projects: [{ id: 'kite', name: 'Kite' }], invention: 'kite', notes: [] }, 'prefs');
    t.put({ sheets: s, entries: [] }, 'state:kite');
    t.put(new Blob(['x'], { type: 'image/png' }), 'pic:photo1');
    await new Promise((yes) => { t.transaction.oncomplete = yes; });
    db.close();
  }, old().vl_sheets.map((s) => Object.assign(s, { updated: s.updated_at })));
  await alone.page.reload(); await alone.ready();
  await alone.page.getByText('Bring over your projects from 1.7.0?').waitFor();
  await press(alone, 'Bring them over');
  await until(alone, () => window.vellum.doc.project().id === 'kite');
  assert.strictEqual(await alone.app(() => window.vellum.doc.items('k-B').length), 3);
  assert.strictEqual(await alone.app(async () => (await window.vellum.data.media.get('photo1')).size), 1);
  assert.deepStrictEqual(alone.database.asked, []);
  await alone.app(() => window.vellum.ui.open('projects'));
  await alone.page.waitForTimeout(300); await fits(alone); await shot(alone, 'panel-ipad');
  await alone.app(() => window.vellum.run('project.bring'));
  await alone.page.getByText('is here already').waitFor();
  await press(alone, 'Close');
  // Start over: this device is empty, 1.7.0's store is not.
  await Promise.all([alone.page.waitForNavigation(), alone.app(() => { window.vellum.data.startOver(); })]);
  await alone.ready();
  assert.deepStrictEqual(await alone.app(async () => [window.vellum.data.projects().length, (await window.vellum.data.from17.list()).filter((p) => !p.untouched).length]), [0, 1]);
  await alone.context.close();

  const phone = await open({ size: 'phone' });
  await phone.app(() => window.vellum.ui.open('projects'));
  await phone.page.waitForTimeout(300); await fits(phone); await shot(phone, 'panel-phone');
  await phone.app(() => window.vellum.run('cloud.drive'));
  await phone.page.waitForTimeout(200); await fits(phone);
  await phone.done();
});
