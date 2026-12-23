// Sketch library and detail painting, in Chromium at three widths. Run: node tests/smoke_detail.js [screenshot dir]
// The page is a stand-in written to a temp folder, loading the real js/detail.js and css/detail.css from this project.
// The cloud is a fake with six example drawings; the Detail Library site is routed to a stand-in (no real calls),
// except for the one real check at the end, which reaches https://shimmycane.github.io and reports what it got.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const EX = '/home/user/shimmycane/quick-detail/docs/examples';
const QD = '/home/user/shimmycane/quick-detail/sketch';
const shots = process.argv[2];
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const LIB = 'https://shimmycane.github.io/Detail-Library/';
const SIX = ['window-sill-wood-framed-sill-pan', 'gutter-eave-drip-edge', 'pipe-penetration-1hr-wall-firestop',
  'window-sill-concrete-12in', 'roof-curb-wood-framed', 'floor-1hr-concrete-topping'];
const THREE = ['window-sill-wood-framed-sill-pan', 'gutter-eave-drip-edge', 'pipe-penetration-1hr-wall-firestop'];

function readExample(id) {
  const d = JSON.parse(fs.readFileSync(path.join(EX, id + '.json'), 'utf8'));
  return { id, name: d.name || id, scale: d.scale || '', tags: d.tags || [], items: d.items || [] };
}

const LIBRARY_STANDIN = `window.LIBRARY_ITEMS = [
  { id: 'a', path: 'images/brick wall.png', title: 'Brick wall detail', kind: 'raster', ext: 'png', tags: ['brick', 'wall'], licence: 'CC0', credit: 'Test credit', source: 'stand-in' },
  { id: 'b', path: 'diagrams/roof.svg', title: 'Roof diagram', kind: 'svg', ext: 'svg', tags: ['roof'], licence: 'unverified', credit: '' },
  { id: 'c', path: 'docs/notes.pdf', title: 'Skipped PDF', kind: 'pdf', ext: 'pdf', tags: [], licence: 'CC0', credit: '' }
];`;

function pageHtml(examples) {
  const css = 'file://' + path.join(ROOT, 'css', 'detail.css');
  const js = 'file://' + path.join(ROOT, 'js', 'detail.js');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>detail stand-in</title>
<link rel="stylesheet" href="${css}">
<style>:root{--paper:#eef5f4;--card:#fffdf7;--ink:#2d2a26;--line:#2d2a26} html,body{margin:0;background:#eef5f4;font:15px system-ui} #open{min-height:48px;margin:16px;padding:0 14px}</style>
</head><body><button id="open" type="button">Open library</button>
<script src="${js}"></script>
<script>
window.EXAMPLES = ${JSON.stringify(examples)};
window.signed = true;
window.log = { detail: [], picture: [] };
window.toasts = [];
window.cloud = {
  sketches: async () => window.EXAMPLES.map((r) => ({ id: r.id, name: r.name, scale: r.scale, tags: r.tags })),
  sketch: async (id) => { const r = window.EXAMPLES.find((x) => x.id === id); if (!r) throw new Error('no row'); return r; }
};
window.lib = VL.createLibrary({
  cloud: window.cloud,
  signedIn: () => window.signed,
  insertDetail: async (x) => { window.log.detail.push({ name: x.name, factor: x.factor, from: x.from, n: x.items.length }); },
  insertPicture: async (x) => { window.log.picture.push({ name: x.name, type: x.blob.type, size: x.blob.size, from: x.from }); },
  toast: (m) => window.toasts.push(m)
});
document.getElementById('open').addEventListener('click', () => window.lib.open());
</script></body></html>`;
}

// No sideways scroll anywhere: the page and the dialog.
const noSideways = () => {
  const d = document.querySelector('.dl-dialog');
  const de = document.documentElement;
  return (!d || d.scrollWidth <= d.clientWidth + 1) && de.scrollWidth <= de.clientWidth + 1;
};

async function renders(browser, tmp) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#fffdf7">
<canvas id="c" width="760" height="520" style="width:760px;height:520px;display:block"></canvas>
<script src="file://${path.join(ROOT, 'js', 'detail.js')}"></script>
<script src="file://${path.join(QD, 'units.js')}"></script>
<script src="file://${path.join(QD, 'hatch.js')}"></script>
<script src="file://${path.join(QD, 'annot.js')}"></script>
<script src="file://${path.join(QD, 'paint.js')}"></script>
</body></html>`;
  const file = path.join(tmp, 'render.html');
  fs.writeFileSync(file, html);
  await page.goto('file://' + file);
  await page.waitForFunction(() => window.SK && window.SK.paint && window.VL && window.VL.detail);
  const report = {};
  for (const id of THREE) {
    const ex = readExample(id);
    for (const who of ['detail', 'quickdetail']) {
      // The same placement for both: fit my bounds to the canvas, then give Quick Detail the matching view.
      await page.evaluate(({ items, scale, who }) => {
        const cv = document.getElementById('c'), ctx = cv.getContext('2d');
        const W = 760, H = 520, pad = 40, factor = window.VL.detail.factorOf(scale);
        const b = window.VL.detail.bounds(items, factor);
        const k = Math.min((W - 2 * pad) / b.w, (H - 2 * pad) / b.h, 200);
        const ox = (W - b.w * k) / 2 - b.u0 * k, oy = (H - b.h * k) / 2 - b.v0 * k;
        ctx.fillStyle = '#fffdf7'; ctx.fillRect(0, 0, W, H);
        if (who === 'detail') {
          window.VL.detail.paint(ctx, items, factor, { x: ox, y: oy, k });
        } else {
          const SK = window.SK, ac = { factor, caps: true, roundTo: 1 / 16, measure: SK.measure };
          SK.paint(ctx, items, { x: -ox / k, y: -oy / k, z: k }, { ac, ink: '#2d2a26', paper: '#fffdf7', bg: '#fffdf7', w: W, h: H, ratio: 1 });
        }
      }, { items: ex.items, scale: ex.scale, who });
      const png = await page.locator('#c').screenshot();
      const name = `${id}-${who === 'detail' ? 'detail' : 'quickdetail'}.png`;
      if (shots) fs.writeFileSync(path.join(shots, name), png);
      report[name] = png.length;
    }
  }
  assert.deepStrictEqual(errors, [], 'page errors while rendering');
  await page.close();
  return report;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'detail-smoke-'));
  const examples = SIX.map(readExample);
  fs.writeFileSync(path.join(tmp, 'index.html'), pageHtml(examples));
  const url = 'file://' + path.join(tmp, 'index.html');
  const browser = await chromium.launch();
  const libReply = (route) => route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: LIBRARY_STANDIN });
  const picReply = (route) => route.fulfill({ status: 200, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' }, body: PNG1 });
  const routeLibrary = async (ctx, offline) => {
    await ctx.route(LIB + 'library-data.js', (r) => (offline ? r.abort() : libReply(r)));
    await ctx.route(LIB + '**', (r) => (r.request().url().endsWith('library-data.js') ? r.fallback() : picReply(r)));
  };
  try {
    for (const viewport of [{ width: 1366, height: 900 }, { width: 820, height: 1180 }, { width: 390, height: 844 }]) {
      const tag = viewport.width + 'px';
      const context = await browser.newContext({ viewport, hasTouch: true });
      await routeLibrary(context, false);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
      await page.goto(url);
      const dialogOpen = () => page.waitForSelector('.dl-dialog', { state: 'visible' });

      // Open: a role=dialog, the six sketch cards and the two library pictures (the pdf is skipped).
      await page.click('#open');
      await dialogOpen();
      assert.strictEqual(await page.getAttribute('.dl-dialog', 'role'), 'dialog');
      await page.waitForFunction(() => document.querySelectorAll('.dl-card').length === 8, null, { timeout: 5000 });
      // The first card's picture is drawn (its meta line gains the size once its sketch has loaded).
      await page.waitForFunction(() => /·/.test(document.querySelector('.dl-card .dl-meta').textContent), null, { timeout: 5000 });
      await page.waitForFunction(() => { const c = document.querySelector('.dl-card canvas'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 && d[i + 3] > 0) return true; return false; }, null, { timeout: 5000 });
      assert.strictEqual(await page.evaluate(noSideways), true, `sideways scroll at ${tag}`);
      assert.strictEqual(await page.locator('.dl-card img[src*="Detail-Library"]').count(), 2, 'skipped the pdf');

      // Search matches name and tags.
      await page.fill('.dl-search', 'gutter');
      await page.waitForFunction(() => document.querySelectorAll('.dl-card:not([hidden])').length === 1);
      await page.fill('.dl-search', 'brick');
      await page.waitForFunction(() => document.querySelectorAll('.dl-card:not([hidden])').length === 1);
      await page.fill('.dl-search', '');
      await page.waitForFunction(() => document.querySelectorAll('.dl-card:not([hidden])').length === 8);

      // Preview a sketch, then put it on the sheet: the dialog closes and the right thing is inserted.
      await page.fill('.dl-search', 'pipe');
      await page.click('.dl-card:not([hidden])');
      await page.waitForSelector('.dl-put:not([disabled])');
      const facts = await page.textContent('.dl-facts');
      assert.match(facts, /Real size: /, 'real size is shown');
      assert.match(facts, /Scale: 3"=1'-0"/);
      if (shots) await page.screenshot({ path: path.join(shots, `sketch-preview-${tag}.png`) });
      await page.click('.dl-put');
      await page.waitForSelector('.dl-backdrop', { state: 'hidden' });
      const put = await page.evaluate(() => window.log.detail[window.log.detail.length - 1]);
      assert.strictEqual(put.name, examples.find((e) => e.id === 'pipe-penetration-1hr-wall-firestop').name);
      assert.strictEqual(put.factor, 4);
      assert.strictEqual(put.from.detail, 'pipe-penetration-1hr-wall-firestop');
      assert.strictEqual(put.from.scale, '3"=1\'-0"');
      assert.ok(put.n > 0);

      // Reopen: a library picture shows its credit and licence, and is fetched and put on the sheet.
      await page.click('#open');
      await dialogOpen();
      await page.waitForFunction(() => document.querySelectorAll('.dl-card img[src*="Detail-Library"]').length === 2);
      await page.fill('.dl-search', 'brick');
      await page.click('.dl-card:not([hidden]):has(img[src*="Detail-Library"])');
      await page.waitForSelector('.dl-put:not([disabled])');
      const credit = await page.textContent('.dl-credit');
      assert.match(credit, /Credit: Test credit/);
      assert.match(credit, /Licence: CC0/);
      await page.click('.dl-put');
      await page.waitForSelector('.dl-backdrop', { state: 'hidden' });
      const pic = await page.evaluate(() => window.log.picture[window.log.picture.length - 1]);
      assert.strictEqual(pic.type, 'image/png');
      assert.ok(pic.size > 0);
      assert.deepStrictEqual(pic.from, { library: 'images/brick wall.png', credit: 'Test credit', licence: 'CC0' });

      // An unverified licence says so, in plain words.
      await page.click('#open');
      await dialogOpen();
      await page.fill('.dl-search', 'roof');
      await page.click('.dl-card:not([hidden]):has(img[src*="Detail-Library"])');
      await page.waitForSelector('.dl-credit:has-text("Licence not checked")');
      assert.match(await page.textContent('.dl-credit'), /Licence not checked: for your own reference\./);
      await page.click('.dl-back');
      await page.waitForSelector('.dl-search:visible');
      await page.keyboard.press('Escape');
      await page.waitForSelector('.dl-backdrop', { state: 'hidden' });

      // A tap on the backdrop closes it too.
      await page.click('#open');
      await dialogOpen();
      await page.mouse.click(4, 4);
      await page.waitForSelector('.dl-backdrop', { state: 'hidden' });

      // Signed out: no sketches, and the plain words say why.
      await page.evaluate(() => { window.signed = false; });
      await page.click('#open');
      await dialogOpen();
      await page.waitForFunction(() => document.querySelector('.dl-group .dl-msg') && /Sign in/.test(document.querySelector('.dl-group .dl-msg').textContent));
      assert.strictEqual(await page.locator('.dl-card canvas').count(), 0);
      assert.strictEqual(await page.locator('.dl-card img[src*="Detail-Library"]').count(), 2, 'library still listed');
      await page.keyboard.press('Escape');
      await page.evaluate(() => { window.signed = true; });

      assert.strictEqual(await page.evaluate(noSideways), true, `sideways scroll at ${tag}`);
      if (shots) {
        await page.click('#open');
        await dialogOpen();
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(shots, `library-${tag}.png`) });
        await page.keyboard.press('Escape');
      }
      assert.deepStrictEqual(errors, [], `page errors at ${tag}`);
      await context.close();

      // Offline: the library says so, with a try again button.
      const off = await browser.newContext({ viewport, hasTouch: true });
      await routeLibrary(off, true);
      const op = await off.newPage();
      const oerr = [];
      op.on('pageerror', (e) => oerr.push(e.message));
      await op.goto(url);
      await op.click('#open');
      await op.waitForSelector('.dl-retry:not([hidden])');
      assert.match(await op.textContent('.dl-group:nth-of-type(2) .dl-msg'), /The library could not be reached\. Are you online\?/);
      assert.strictEqual(await op.locator('.dl-retry:not([hidden])').textContent(), 'Try again');
      assert.deepStrictEqual(oerr, [], `offline page errors at ${tag}`);
      await off.close();
      console.log(`ok ${tag}: open, search, preview, put (sketch and picture), unverified, escape, backdrop, signed out, offline, no sideways scroll`);
    }

    const rendered = await renders(browser, tmp);
    console.log('ok renders', rendered);

    // The one real check: the live Detail Library list, and one real picture, from this machine.
    const rp = await browser.newPage();
    await rp.goto(url);
    try {
      await rp.addScriptTag({ url: LIB + 'library-data.js' });
      const count = await rp.evaluate(() => (Array.isArray(window.LIBRARY_ITEMS) ? window.LIBRARY_ITEMS.length : -1));
      const pics = await rp.evaluate(() => (window.LIBRARY_ITEMS || []).filter((i) => i.kind === 'raster' || i.kind === 'svg'));
      console.log(`real library: list loaded with ${count} items, ${pics.length} raster or svg pictures`);
      if (pics.length) {
        const u2 = LIB + pics[0].path.split('/').map(encodeURIComponent).join('/');
        const got = await rp.evaluate(async (u) => { try { const r = await fetch(u); if (!r.ok) return 'HTTP ' + r.status; const b = await r.blob(); return `fetched ${b.size} bytes, ${b.type}`; } catch (e) { return 'fetch failed: ' + e.message; } }, u2);
        console.log(`real picture ${pics[0].path}: ${got}`);
      }
    } catch (e) {
      console.log('real library: could not be reached from this machine: ' + e.message);
    }
    console.log('smoke_detail: all checks passed');
  } catch (e) {
    console.error('smoke_detail FAILED:', e.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})();
