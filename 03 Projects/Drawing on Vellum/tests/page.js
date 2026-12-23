// What the newer browser tests share: a stand-in database, a page at a given size, and drawing on a sheet.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const PAGE = 'file://' + encodeURI(path.join(root, 'index.html'));
const sql = fs.readdirSync(path.join(root, 'supabase')).filter((f) => /^\d.*\.sql$/.test(f)).sort().map((f) => fs.readFileSync(path.join(root, 'supabase', f), 'utf8')).join('\n');
const columns = Object.fromEntries([...sql.matchAll(/create table if not exists public\.(vl_\w+) \(([\s\S]*?)\n\);/g)]
  .map(([, t, body]) => [t, new Set(body.split('\n').map((l) => l.trim().split(' ')[0]).filter((w) => w && w !== 'constraint'))]));

// Refuses a column the real tables do not have.
function fakeDatabase() {
  const db = { vl_boards: new Map(), vl_models: new Map(), vl_sheets: new Map(), vl_ops: new Map(), vl_notes: new Map(), vl_key_profiles: new Map() }, problems = [];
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
    if (select && select !== '*') rows = rows.map((r) => Object.fromEntries(select.split(',').map((k) => [k, r[k] === undefined ? null : r[k]])));
    return json(200, rows);
  }
  return { db, problems, handle };
}
async function device(browser, w, h, fake, extra) {
  const context = await browser.newContext(Object.assign({ viewport: { width: w, height: h }, hasTouch: true }, extra));
  await context.route('https://*.supabase.co/**', fake.handle);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(PAGE);
  await page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length && window.vellum.table());
  return { context, page, errors, cdp: await context.newCDPSession(page) };
}
// Shares of the sheet in use (0 0 is the upper left of its paper) as places on the page.
const places = (page, shares) => page.evaluate((f) => { const r = window.vellum.screenRect(window.vellum.inUse()), top = document.querySelector('#board').offsetTop; return f.map(([a, b]) => [r.body.x + a * r.body.w, r.body.y + b * r.body.h + top]); }, shares);
async function draw(d, shares, steps) {
  const p = await places(d.page, shares);
  await d.page.mouse.move(...p[0]); await d.page.mouse.down();
  for (const q of p.slice(1)) await d.page.mouse.move(...q, { steps: steps || 5 });
  await d.page.mouse.up();
}
const show = async (page) => { await page.evaluate(() => window.vellum.fit([window.vellum.inUse()])); await page.waitForTimeout(80); };
const inUse = (page) => page.evaluate(() => { const s = window.vellum.inUse(); return JSON.parse(JSON.stringify(Object.assign({}, s, { thumb: undefined }))); });
// A tool out of the toolchest, as a hand would take it; Redo and Insert are in there too.
async function take(page, id) {
  await page.click('#chestOpen');
  if (!(await page.isVisible(`[data-pick="${id}"]`))) await page.click(`[data-drawer="${await page.evaluate((t) => window.VL.tools.TOOLS[t].group, id)}"]`);
  await page.click(`[data-pick="${id}"]`);
}
const redo = async (page) => { await page.click('#chestOpen'); await page.click('#redoStroke'); await page.click('#chestClose'); };
async function signIn(page) {
  await page.click('#gear');
  await page.fill('#email', 'someone@example.com');
  await page.fill('#password', 'not-a-real-password');
  await page.click('#signIn button');
  await page.click('#closeDrawer');
}
// Every visible button is on the screen and large enough, and nothing scrolls sideways.
const layout = (page, box) => page.evaluate((box) => {
  const bad = [];
  if (document.documentElement.scrollWidth > window.innerWidth) bad.push('the page scrolls sideways');
  for (const b of document.querySelectorAll(`${box} button, ${box} select`)) {
    const r = b.getBoundingClientRect();
    if (!r.width) continue;
    if (r.left < -1 || r.right > window.innerWidth + 1) bad.push(`${b.id || b.textContent} is off the side`);
    if (r.width < 47 || r.height < 47) bad.push(`${b.id || b.textContent} is ${Math.round(r.width)} by ${Math.round(r.height)}`);
  }
  return bad;
}, box);
const run = (main) => (async () => {
  const browser = await chromium.launch();
  try { await main(browser); } catch (e) { console.log('FAIL', e.message, (e.stack || '').split('\n').filter((l) => /tests/.test(l))[0] || ''); process.exitCode = 1; } finally { await browser.close(); }
})();
const SIZES = { phone: [390, 844], tablet: [820, 1180], laptop: [1366, 860] };
const shooter = (dir) => async (d, name) => { if (dir) await d.page.screenshot({ path: path.join(dir, `${name}.png`) }); };
const ok = (name) => console.log('ok', name);
module.exports = { fakeDatabase, device, places, draw, show, inUse, take, redo, signIn, layout, run, SIZES, shooter, ok };
