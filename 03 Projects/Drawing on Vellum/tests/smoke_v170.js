// V1.7.0 (the archive) opens on its own with only its own files, keeps its work on the device, and leads back here.
// Its own tests are in v1.7.0/tests. Run: node tests/smoke_v170.js [screenshot dir]
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const { run, sizes, root } = require('./page.js');
const OLD = 'file://' + encodeURI(path.join(root, 'v1.7.0', 'index.html'));
run('v170', async ({ browser, shot }) => {
  for (const size of Object.keys(sizes)) {
    const context = await browser.newContext({ viewport: sizes[size], hasTouch: true });
    await context.route(/^https?:/, (r) => r.abort());
    const page = await context.newPage(), errors = [], outside = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => { if (r.url().startsWith('file:') && !decodeURI(r.url()).includes('/v1.7.0/')) outside.push(r.url()); });
    const ready = () => page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
    await page.goto(OLD); await ready();
    assert.match(await page.textContent('h1'), /V1\.7\.0/);
    assert.strictEqual(await page.textContent('#build'), 'v1.7.0');
    await page.waitForTimeout(1200);                 // the seeds show first; then it reads what the device has
    const id = await page.evaluate(() => {
      const v = window.vellum, s = v.state.sheets[0];
      s.strokes.push({ id: 'st-a', pts: [[1, 1, 0.5], [5, 5, 0.5]], t: null, take: null });
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });      // looked away from: it saves
      document.dispatchEvent(new Event('visibilitychange'));
      return s.id;
    });
    await page.waitForTimeout(700);
    await page.reload(); await ready();
    await page.waitForFunction((q) => window.vellum.state.sheets.find((s) => s.id === q).strokes.some((k) => k.id === 'st-a'), id, { timeout: 8000 }).catch(() => assert.fail('its work is not kept'));
    assert.deepStrictEqual(outside, [], 'the archive loads only its own files');
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href^=".."]')].map((a) => decodeURI(new URL(a.href).pathname)));
    assert.strictEqual(links.length, 3, 'back, V0.12 and the ideas page');
    for (const file of links) assert.ok(fs.existsSync(file), `${file} is there`);
    await shot({ page }, size);
    assert.deepStrictEqual(errors, []);
    await context.close();
  }
});
