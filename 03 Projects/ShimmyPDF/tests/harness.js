// Shared by the tests: const t = await start({ width, height, touch }); await t.open('plan-a'); ... await t.done();
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.pdf': 'application/pdf', '.json': 'application/json' };
exports.assert = assert;
exports.start = async (o) => {
  o = o || {};
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split(/[?#]/)[0]).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: o.width || 1400, height: o.height || 900 }, hasTouch: !!o.touch, acceptDownloads: true });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  await page.goto(url); await page.waitForSelector('body[data-ready]');
  return {
    page, context, url, errors,
    async open(name) {
      const b64 = fs.readFileSync(path.join(__dirname, 'fixtures', name + '.pdf')).toString('base64');
      await page.evaluate(async ([b, n]) => { window.painted = false; SP.on('painted', () => { window.painted = true; }); await SP.openBytes(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), n); }, [b64, name + '.pdf']);
      await page.waitForFunction(() => !!window.painted);
    },
    // Screen position of a point given in page points.
    async at(pageId, x, y) { return page.evaluate(([id, px, py]) => { const el = SP.viewer.pageEl(id), b = el.getBoundingClientRect(), z = SP.viewer.zoom(); return { x: b.left + px * z, y: b.top + py * z }; }, [pageId, x, y]); },
    async drag(pageId, a, b) { const p = await this.at(pageId, ...a), q = await this.at(pageId, ...b); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2); await page.mouse.move(q.x, q.y); await page.mouse.up(); },
    async done() { await browser.close(); server.close(); assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | ')); },
  };
};
