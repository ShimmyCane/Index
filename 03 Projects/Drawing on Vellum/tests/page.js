// What the browser tests share: a stand-in database that refuses what the real one would, and a page at a given size
// that fails the test on any error. Use: const { run, sizes } = require('./page.js'); run('name', async (t) => {...})
const fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const PAGE = process.env.VELLUM_PAGE || 'file://' + encodeURI(path.join(root, 'index.html'));   // or http://localhost:.../ to test as a site
const sizes = { pc: { width: 1366, height: 900 }, ipad: { width: 820, height: 1180 }, phone: { width: 390, height: 844 } };
const sql = fs.readFileSync(path.join(root, 'supabase', '003_vl2.sql'), 'utf8');
const columns = Object.fromEntries([...sql.matchAll(/create table if not exists public\.(vl2_\w+) \(([\s\S]*?)\n\);/g)]
  .map(([, t, body]) => [t, new Set(body.split('\n').map((l) => l.trim().split(' ')[0]).filter((w) => w && w !== 'constraint'))]));

const needed = Object.fromEntries([...sql.matchAll(/create table if not exists public\.(vl2_\w+) \(([\s\S]*?)\n\);/g)]
  .map(([, t, body]) => [t, body.split('\n').filter((l) => /not null|primary key/.test(l)).map((l) => l.trim().split(' ')[0])]));

// The rules of supabase/003_vl2.sql that a column's name does not tell.
function broken(table, r) {
  const out = [], one = (v, list) => v === null || v === undefined || list.includes(v);
  if (r.data !== undefined && (typeof r.data !== 'object' || r.data === null || Array.isArray(r.data))) out.push('data is not an object');
  if (table === 'vl2_ops') {
    if (!r.op || !r.op.op || !r.op.id) out.push('an operation needs op and id');
    if (!one(r.status, ['proposed', 'accepted', 'rejected'])) out.push(`status ${r.status}`);
    if (!one(r.author, ['seed', 'ai', 'user'])) out.push(`author ${r.author}`);
    if (r.status === 'accepted' && (r.rev === null || r.rev === undefined)) out.push('accepted without a revision');
  }
  if (table === 'vl2_notes' && ((r.body || '').length > 4000 || !one(r.status, ['new', 'done']))) out.push('note body or status');
  if (table === 'vl2_usage' && (r.command || '').length > 80) out.push('command too long');
  return out;
}
// Rows by table, as Supabase would answer. `old` holds 1.7.0's tables, read only.
function fakeDatabase(old) {
  const db = Object.fromEntries(Object.keys(columns).map((t) => [t, new Map()])), files = new Map(), problems = [], asked = [];
  let clock = Date.now();
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  async function handle(route) {
    const req = route.request(), url = new URL(req.url()), method = req.method();
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: body === undefined ? '' : JSON.stringify(body) });
    if (method === 'OPTIONS') return json(200);
    asked.push(`${method} ${url.pathname}`);
    if (url.pathname.startsWith('/auth/')) return json(200, { access_token: 'a', refresh_token: 'r' });
    if (url.pathname.startsWith('/storage/')) {
      const key = decodeURIComponent(url.pathname.split('/vl-media/')[1] || '');
      if (method === 'POST' || method === 'PUT') { files.set(key, { body: req.postDataBuffer(), type: req.headers()['content-type'] }); return json(200, {}); }
      if (method === 'DELETE') { files.delete(key); return json(200, {}); }
      const f = files.get(key);
      return f ? route.fulfill({ status: 200, contentType: f.type, headers: cors, body: f.body }) : json(404, { message: 'not found' });
    }
    const table = url.pathname.split('/').pop();
    if (method === 'DELETE' || method === 'PATCH') { problems.push(`${method} on ${table}`); return json(403, { message: 'permission denied' }); }
    if (method === 'POST') {
      if (!db[table]) { problems.push(`wrote to ${table}`); return json(404, { message: 'no such table' }); }
      for (const r of [].concat(req.postDataJSON())) {
        for (const k of Object.keys(r)) if (!columns[table].has(k)) problems.push(`${table} has no column ${k}`);
        for (const why of broken(table, r)) problems.push(`${table}: ${why}`);
        for (const k of needed[table]) if (r[k] === null || (r[k] === undefined && k === 'id')) problems.push(`${table}.${k} may not be empty`);
        const was = db[table].get(r.id);
        if (was && Date.parse(r.updated_at) < Date.parse(was.updated_at)) continue;
        db[table].set(r.id, Object.assign({}, was, JSON.parse(JSON.stringify(r)), { synced_at: new Date(clock += 5).toISOString() }));
      }
      return json(201);
    }
    let rows = db[table] ? [...db[table].values()] : (old && old[table]) || null;
    if (!rows) { problems.push(`asked for ${table}`); return json(404, { message: 'no such table' }); }
    for (const [k, v] of url.searchParams) {
      const m = /^(eq|gt|gte|lt|is|in)\.(.*)$/s.exec(v);
      if (!m || ['select', 'order', 'limit', 'offset'].includes(k)) continue;
      const list = m[1] === 'in' ? m[2].slice(1, -1).split(',').map((q) => q.replace(/^"|"$/g, '')) : [];
      rows = rows.filter((r) => { const x = r[k] === undefined ? null : r[k];
        return m[1] === 'eq' ? String(x) === m[2] : m[1] === 'gt' ? x > m[2] : m[1] === 'gte' ? x >= m[2] : m[1] === 'lt' ? x < m[2] : m[1] === 'is' ? x === (m[2] === 'null' ? null : m[2] === 'true') : list.includes(String(x)); });
    }
    for (const o of (url.searchParams.get('order') || 'id').split(',').reverse()) { const [k, way] = o.split('.'); rows = rows.slice().sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (way === 'desc' ? -1 : 1)); }
    const from = Number(url.searchParams.get('offset')) || 0;
    rows = rows.slice(from, from + Math.min(Number(url.searchParams.get('limit')) || 1000, 1000));
    const select = url.searchParams.get('select');
    if (select && select !== '*') rows = rows.map((r) => Object.fromEntries(select.split(',').map((q) => { const [as, from2] = q.includes(':') ? q.split(':') : [q, q]; return [as, r[from2] === undefined ? null : r[from2]]; })));
    return json(200, rows);
  }
  return { db, files, problems, asked, handle };
}
// A browser of its own (its own storage). o: { size, database, touch, signedIn, url }
async function device(browser, o) {
  const opt = Object.assign({ size: 'pc' }, o), database = opt.database || fakeDatabase();
  const context = await browser.newContext({ viewport: sizes[opt.size] || opt.size, hasTouch: true, deviceScaleFactor: opt.scale || 1 });
  await context.route(/^https?:/, (r) => (/\.supabase\.co\//.test(r.request().url()) ? database.handle(r) : /^http:\/\/localhost/.test(r.request().url()) ? r.continue() : r.abort()));
  if (opt.signedIn) await context.addInitScript(() => localStorage.setItem('vl.session', JSON.stringify({ access: 'a', refresh: 'r' })));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|WebGL/i.test(m.text())) errors.push(m.text()); });
  const ready = () => page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', null, { timeout: 15000 }).catch((e) => { throw new Error(`the page did not start: ${errors.join('\n') || e.message}`); });
  await page.goto(opt.url || PAGE);
  await ready();
  const d = {
    page, context, database, errors, ready,
    app: (fn, arg) => page.evaluate(fn, arg),       // window.vellum is the app
    // [u, v] on a sheet as a place on the page
    at: (sheet, points) => page.evaluate(([id, list]) => { const a = window.vellum, s = a.doc.sheet(id), b = a.board.el.getBoundingClientRect(); return list.map(([u, v]) => { const q = a.board.toScreen(s, u, v); return [q[0] + b.left, q[1] + b.top]; }); }, [sheet, points]),
    // Draws through points given in the sheet's inches. kind: 'mouse' (default) or 'pen'
    async draw(sheet, points, o2) {
      const list = await d.at(sheet, points), how = Object.assign({ kind: 'mouse', steps: 6 }, o2);
      if (how.kind === 'mouse') { await page.mouse.move(...list[0]); await page.mouse.down(); for (const p of list.slice(1)) await page.mouse.move(...p, { steps: how.steps }); await page.mouse.up(); return; }
      const cdp = d.cdp || (d.cdp = await context.newCDPSession(page));
      const send = (type, p) => cdp.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: 0.5 });
      await send('mousePressed', list[0]);
      for (let i = 1; i < list.length; i++) for (let k = 1; k <= how.steps; k++) await send('mouseMoved', list[i].map((n, j) => list[i - 1][j] + (n - list[i - 1][j]) * k / how.steps));
      await send('mouseReleased', list[list.length - 1]);
    },
    async done() { assert.deepStrictEqual(errors, [], 'errors on the page'); assert.deepStrictEqual(database.problems, [], 'what the database refused'); await context.close(); },
  };
  return d;
}
// Runs one test file: run('prints', async ({ open, shot }) => { const d = await open({ size: 'ipad' }); ...; await d.done(); })
function run(name, test) {
  const shots = process.argv[2];
  (async () => {
    const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    await test({ browser, open: (o) => device(browser, o), shot: async (d, what) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await d.page.screenshot({ path: path.join(shots, `${name}_${what}.png`) }); } }, sizes, fakeDatabase });
    await browser.close();
    console.log(`ok ${name}`);
  })().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { run, sizes, fakeDatabase, device, PAGE, root };
