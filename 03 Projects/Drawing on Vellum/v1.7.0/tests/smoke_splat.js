// Headless check of the splat dialog. Run: node "03 Projects/Drawing on Vellum/tests/smoke_splat.js" <screenshot dir>
// Each viewport runs twice: once over a local http server and once from file:// (fetch cannot read file://, so the
// sample list entry falls back to splats/birdfeeder.splat.js). A tiny harness page is written to a temp folder and
// loads the project's own files. No outside site is contacted: other hosts are stubbed or blocked.
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const PROJECT = path.join(__dirname, '..');
const SHOTS = process.argv[2];
if (!SHOTS) { console.error('Give a screenshot folder as the first argument.'); process.exit(2); }
fs.mkdirSync(SHOTS, { recursive: true });
const VIEWS = [[1366, 900], [820, 1180], [390, 844]];
const SAMPLE = fs.readFileSync(path.join(PROJECT, 'splats', 'birdfeeder.splat'));
const errors = [];
const results = [];
const check = (ok, what) => { results.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) errors.push(what); };

function harness(base) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>splat harness</title>
<link rel="stylesheet" href="${base}css/vellum.css"><link rel="stylesheet" href="${base}css/splat.css"></head><body>
<button id="open" type="button">Open splats</button>
<script>
window.__gl = []; window.__toasts = []; window.__pics = [];
const getC = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (t, o) { const c = getC.call(this, t, o); if (c && /webgl/.test(t)) window.__gl.push(c); return c; };
</script>
<script src="${base}vendor/three/three.min.js"></script>
<script>window.__pageThree = window.THREE; window.VL = window.VL || {};</script>
<script src="${base}js/store.js"></script>
<script src="${base}js/splat.js"></script>
<script>
const store = window.VL.store;
window.__splat = VL.createSplats({
  toast: (m) => { window.__toasts.push(String(m)); },
  store,
  insertStill: async (o) => {
    const id = 'p' + (__pics.length + 1);
    if (o.splat) await store.put('splat:' + id, o.splat);
    __pics.push({ id, blob: o.blob, aspect: o.aspect, from: o.from, hadSplat: !!o.splat });
    return id;
  },
  updateStill: async (id, o) => { const p = __pics.find((x) => x.id === id); Object.assign(p, { blob: o.blob, aspect: o.aspect, from: o.from, updated: true }); return id; },
});
document.getElementById('open').addEventListener('click', () => __splat.open());
</script></body></html>`;
}

// Static server for the project folder, plus the harness at /harness.html
function serve() {
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.md': 'text/plain', '.png': 'image/png', '.splat': 'application/octet-stream' };
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]);
      if (url === '/harness.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(harness('/')); }
      const file = path.normalize(path.join(PROJECT, url));
      if (!file.startsWith(PROJECT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('no'); }
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

async function runOne(browser, mode, [w, h], harnessUrl) {
  const tag = `${mode}-${w}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`page error (${tag}): ${e.message}`));
  // only this project's files, the harness, data: and blob: URLs, and the stand-in splat hosts may be read
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('https://splat.test/')) return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/octet-stream' }, body: SAMPLE });
    if (u.startsWith('https://raw.githubusercontent.com/')) return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: SAMPLE });
    // Playwright does not enforce CORS on fulfilled routes, so a blocked read is simulated as a failed request:
    // fetch then throws the same TypeError a CORS refusal gives.
    if (u.startsWith('https://blocked.test/')) return route.abort('failed');
    if (u.startsWith('http://127.0.0.1') || u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    return route.abort();
  });
  await page.goto(harnessUrl);
  const T = `[${tag}]`;
  check(await page.evaluate(() => !window.MSVendor && !document.querySelector('script[src*="spark-bundle"]') && !document.querySelector('script[src*="splats/list"]')), `${T} the viewer and the list are not loaded at page load`);
  await page.click('#open');
  await page.waitForSelector('.splat-dialog:not([hidden])');
  check(await page.getAttribute('.splat-dialog', 'role') === 'dialog', `${T} dialog has role=dialog`);
  await page.waitForSelector('.splat-list button');
  check((await page.textContent('.splat-list button .splat-name')) === 'Birdfeeder (sample)', `${T} the list shows the sample`);
  await page.screenshot({ path: path.join(SHOTS, `start-${tag}.png`) });
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1 || document.querySelector('.splat-box').getBoundingClientRect().width > window.innerWidth + 1);
  check(!(await sideways()), `${T} start page: no sideways scroll`);

  // open the sample: the bundle loads now
  await page.click('.splat-list button');
  await page.waitForFunction(() => {
    const v = document.querySelector('.splat-viewer'), c = document.querySelector('.splat-stage canvas'), p = document.querySelector('[data-part="progressText"]');
    if (window.__toasts.length) return 'fail';
    return v && !v.hidden && c && !p.textContent.trim() && !!window.MSVendor ? 'ok' : false;
  }, null, { timeout: 240000, polling: 250 }).then(async (handle) => handle.jsonValue()).then((state) => check(state === 'ok', `${T} the sample opens`));
  check(await page.evaluate(() => window.THREE === window.__pageThree && !!window.__pageThree), `${T} the page's window.THREE is the same object after the bundle loads`);
  check(!(await page.evaluate(() => window.__toasts.length)), `${T} no toast while opening`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `viewer-${tag}.png`) });
  check(!(await sideways()), `${T} viewer: no sideways scroll`);

  // turn it: a drag changes the picture
  const canvas = page.locator('.splat-stage canvas');
  const snap = () => page.evaluate(() => document.querySelector('.splat-stage canvas').toDataURL());
  const before = await snap();
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2 + 20, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction((b) => document.querySelector('.splat-stage canvas').toDataURL() !== b, before, { timeout: 60000 }).catch(() => {});
  check((await snap()) !== before, `${T} a drag turns the splat`);
  // Upright flips it, and a second press puts it back
  await page.click('[data-act="upright"]');
  check((await page.getAttribute('[data-act="upright"]', 'aria-pressed')) === 'true', `${T} Upright is on after one press`);
  await page.click('[data-act="upright"]');
  check((await page.getAttribute('[data-act="upright"]', 'aria-pressed')) === 'false', `${T} Upright is off after the second press`);
  check(await page.isChecked('.splat-check input'), `${T} transparent background is ticked by default`);
  await page.waitForTimeout(300);
  const beforePut = await snap();

  // put on the sheet
  await page.click('[data-act="sheet"]');
  await page.waitForFunction(() => window.__pics.length === 1 && document.querySelector('.splat-dialog').hidden, null, { timeout: 120000 });
  const pic = await page.evaluate(async () => {
    const p = __pics[0];
    const reader = new FileReader();
    const url = await new Promise((res) => { reader.onload = () => res(reader.result); reader.readAsDataURL(p.blob); });
    return { id: p.id, type: p.blob.type, size: p.blob.size, aspect: p.aspect, from: p.from, url };
  });
  check(pic.type === 'image/png' && pic.aspect > 0, `${T} the still is a PNG with an aspect (${pic.aspect && pic.aspect.toFixed(3)})`);
  check(pic.from.splat === 'birdfeeder' && pic.from.name === 'Birdfeeder (sample)' && pic.from.camera && pic.from.camera.position.length === 3, `${T} the still records the list id, name and camera`);
  const still = await page.evaluate(async (u) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = u; });
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
    return { w: img.width, h: img.height, drawn: n / (c.width * c.height) };
  }, pic.url);
  check(still.drawn > 0.05, `${T} the still is not blank (${(still.drawn * 100).toFixed(1)}% of it is drawn, ${still.w}x${still.h})`);
  check(Math.max(still.w, still.h) <= 1600 && Math.max(still.w, still.h) >= 400, `${T} the still's longest side is at most 1600 px, cropped to the drawing when transparent (${still.w}x${still.h})`);
  fs.writeFileSync(path.join(SHOTS, `still-${tag}.png`), Buffer.from(pic.url.split(',')[1], 'base64'));
  await page.screenshot({ path: path.join(SHOTS, `after-sheet-${tag}.png`) });

  // reopen: the camera comes back
  await page.evaluate((id) => __splat.reopen(__pics.find((p) => p.id === id)), pic.id);
  await page.waitForFunction(() => { const v = document.querySelector('.splat-viewer'); return v && !v.hidden && !!document.querySelector('.splat-stage canvas') && !document.querySelector('[data-part="progressText"]').textContent.trim(); }, null, { timeout: 240000 });
  await page.waitForTimeout(500);
  const again = await snap();
  const same = await page.evaluate(async ([a, b]) => {
    const load = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = u; });
    const [x, y] = await Promise.all([load(a), load(b)]);
    const w = Math.min(x.width, y.width), h = Math.min(x.height, y.height);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(x, 0, 0, w, h); const da = g.getImageData(0, 0, w, h).data;
    g.clearRect(0, 0, w, h); g.drawImage(y, 0, 0, w, h); const db = g.getImageData(0, 0, w, h).data;
    let diff = 0, n = 0;
    for (let i = 0; i < da.length; i += 4) { if (da[i + 3] > 8 || db[i + 3] > 8) { n++; if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 60) diff++; } }
    return { frac: n ? diff / n : 0, n };
  }, [beforePut, again]);
  check(same.n > 0 && same.frac < 0.05, `${T} reopen restores the camera (${(same.frac * 100).toFixed(2)}% of drawn pixels differ)`);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('.splat-dialog').hidden);
  check(await page.evaluate(() => __pics.length === 1), `${T} reopen then close does not add a second picture`);
  check(await page.evaluate(() => window.__gl.length > 0 && window.__gl.every((g) => g.isContextLost())), `${T} close frees every WebGL context (${await page.evaluate(() => __gl.length)} made)`);
  check(!(await sideways()), `${T} no sideways scroll after close`);

  // a file from this device, then reopen it from the store
  await page.click('#open');
  await page.waitForSelector('.splat-dialog:not([hidden])');
  await page.setInputFiles('.splat-dialog input[type=file]', path.join(PROJECT, 'splats', 'birdfeeder.splat'));
  await page.waitForFunction(() => !!document.querySelector('.splat-viewer') && !document.querySelector('.splat-viewer').hidden && !document.querySelector('[data-part="progressText"]').textContent.trim() && !!document.querySelector('.splat-stage canvas'), null, { timeout: 240000 });
  await page.click('[data-act="sheet"]');
  await page.waitForFunction(() => window.__pics.length === 2 && document.querySelector('.splat-dialog').hidden, null, { timeout: 120000 });
  const p2 = await page.evaluate(async () => { const p = __pics[1]; const back = await VL.store.get('splat:' + p.id); return { from: p.from, hadSplat: p.hadSplat, stored: back instanceof Blob ? back.size : -1 }; });
  check(p2.from.splat === 'file' && p2.hadSplat && p2.stored === SAMPLE.length, `${T} a file is kept on this device under its picture (${p2.stored} bytes)`);
  await page.click('#open');
  await page.evaluate(() => __splat.reopen(__pics[1]));
  await page.waitForFunction(() => !!document.querySelector('.splat-stage canvas') && !document.querySelector('[data-part="progressText"]').textContent.trim() && !document.querySelector('.splat-viewer').hidden, null, { timeout: 240000 });
  check(true, `${T} a file picture reopens from this device`);
  await page.keyboard.press('Escape');
  // the file is not on this device any more: say so, and show the file button
  await page.evaluate(() => __splat.reopen({ id: 'nothere', from: { splat: 'file', name: 'room.splat', camera: null } }));
  await page.waitForSelector('.splat-dialog:not([hidden])');
  check(await page.evaluate(() => __toasts.some((m) => m.includes('on the device it came from'))), `${T} a missing file says so in a toast`);
  check(await page.evaluate(() => !document.querySelector('.splat-start').hidden), `${T} a missing file shows the start page with the file button`);
  await page.screenshot({ path: path.join(SHOTS, `missing-${tag}.png`) });
  await page.keyboard.press('Escape');

  // links: plain http is refused, https works, github /blob/ becomes raw, a site that blocks reads gets a plain message
  await page.click('#open');
  await page.click('[data-act="linkopen"]');
  await page.fill('.splat-linkbox input', 'http://splat.test/room.splat');
  await page.press('.splat-linkbox input', 'Enter');
  check(await page.evaluate(() => __toasts.some((m) => m.includes('https'))), `${T} a link that is not https is refused in words`);
  await page.fill('.splat-linkbox input', 'https://splat.test/a/room.splat');
  await page.press('.splat-linkbox input', 'Enter');
  await page.waitForFunction(() => !!document.querySelector('.splat-stage canvas') && !document.querySelector('[data-part="progressText"]').textContent.trim() && !document.querySelector('.splat-viewer').hidden, null, { timeout: 240000 });
  check(await page.evaluate(() => true), `${T} an https link opens`);
  await page.keyboard.press('Escape');
  await page.click('#open');
  await page.click('[data-act="linkopen"]');
  await page.fill('.splat-linkbox input', 'https://github.com/someone/somewhere/blob/main/scan/room.splat');
  await page.press('.splat-linkbox input', 'Enter');
  await page.waitForFunction(() => !!document.querySelector('.splat-stage canvas') && !document.querySelector('.splat-viewer').hidden && !document.querySelector('[data-part="progressText"]').textContent.trim(), null, { timeout: 240000 });
  const gh = await page.evaluate(() => __pics.length);
  await page.keyboard.press('Escape');
  check(gh === 2, `${T} a github /blob/ link opens`);
  await page.click('#open');
  await page.click('[data-act="linkopen"]');
  const toastsBefore = await page.evaluate(() => __toasts.length);
  await page.fill('.splat-linkbox input', 'https://blocked.test/room.splat');
  await page.press('.splat-linkbox input', 'Enter');
  await page.waitForFunction((n) => __toasts.length > n, toastsBefore, { timeout: 30000 }).catch(() => {});
  const blockedToast = await page.evaluate(() => __toasts[__toasts.length - 1] || '(no toast)');
  check(blockedToast.includes('does not allow other pages'), `${T} a site that blocks reads gets the plain message (got: ${blockedToast.slice(0, 90)})`);
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => window.THREE === window.__pageThree), `${T} window.THREE untouched at the end`);
  await page.screenshot({ path: path.join(SHOTS, `end-${tag}.png`) });
  await ctx.close();
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'splat-harness-'));
  const fileHarness = path.join(dir, 'harness.html');
  fs.writeFileSync(fileHarness, harness(pathToFileURL(PROJECT).href + '/'));
  const browser = await chromium.launch();
  try {
    // about a minute by default: the full flow at 1366 over http and at 390 from file://.
    // SPLAT_ALL=1 runs the full matrix (both modes at all three widths), which takes several minutes.
    const runs = process.env.SPLAT_ALL ? VIEWS.flatMap((v) => [['http', v], ['file', v]]) : [['http', VIEWS[0]], ['file', VIEWS[2]]];
    for (const [mode, v] of runs) {
      await runOne(browser, mode, v, mode === 'http' ? `${base}/harness.html` : pathToFileURL(fileHarness).href);
    }
  } catch (e) {
    errors.push(`harness: ${e.message}`);
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(results.join('\n'));
  console.log(errors.length ? `\n${errors.length} problem(s):\n${errors.join('\n')}` : `\nall checks passed (${results.length})`);
  process.exit(errors.length ? 1 : 0);
})();
