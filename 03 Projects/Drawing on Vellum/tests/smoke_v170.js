// V1.7.0 (the archive) opens on its own, shows the same projects as the current page, keeps fields it does not know, and
// leads back. Run: node tests/smoke_v170.js [screenshot dir]
const assert = require('assert');
const path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const NOW = 'file://' + encodeURI(path.join(root, 'index.html'));
const OLD = 'file://' + encodeURI(path.join(root, 'v1.7.0', 'index.html'));
const shots = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  for (const viewport of [{ width: 1366, height: 900 }, { width: 820, height: 1180 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true });
    await context.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await context.newPage(), errors = [], outside = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const ready = () => page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
    await page.goto(NOW); await ready();
    const id = await page.evaluate(async () => {
      const v = window.vellum, s = v.state.sheets[0];
      s.strokes.push({ id: 'st-a', pts: [[1, 1, 0.5], [5, 5, 0.5]], t: null, take: null });
      s.strokes.push({ id: 'st-dim', tool: 'dim', mode: 'aligned', pts: [[0, 0], [12, 0]], t: null, take: null });
      s.rect = Object.assign({}, s.rect, { later: { any: 'thing' }, cut: { pos: 4 }, paper: 'trace' });
      await v.newProject(); await v.open(v.prefs.projects[0].id);
      return v.state.sheets[0].id;
    });
    await page.waitForTimeout(600);

    page.on('request', (r) => { if (r.url().startsWith('file:') && !decodeURI(r.url()).includes('/v1.7.0/')) outside.push(r.url()); });
    await page.goto(OLD); await ready();
    assert.deepStrictEqual(outside, [], 'the archive loads only its own files');
    assert.match(await page.textContent('h1'), /V1\.7\.0/);
    const seen = await page.evaluate((id) => {
      const v = window.vellum, s = v.state.sheets.find((x) => x.id === id);
      return { strokes: s.strokes.map((k) => k.id), later: s.rect.later, build: document.querySelector('#build').textContent, projects: v.prefs.projects.length };
    }, id);
    assert.deepStrictEqual(seen, { strokes: ['st-a', 'st-dim'], later: { any: 'thing' }, build: 'v1.7.0', projects: seen.projects });
    assert.ok(seen.projects >= 2, 'the same projects are listed');
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href^=".."]')].map((a) => decodeURI(new URL(a.href).pathname)));
    assert.strictEqual(links.length, 3, 'back, V0.12 and the ideas page');
    for (const file of links) assert.ok(require('fs').existsSync(file), `${file} is there`);

    await page.evaluate((id) => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === id); s.rect = Object.assign({}, s.rect, { x: s.rect.x + 10 }); v.autosave(); }, id);
    await page.click('#addSheet'); await page.waitForTimeout(600);
    if (shots) await page.screenshot({ path: path.join(shots, `v170_${viewport.width}.png`) });
    await page.click('a.home'); await page.waitForURL(/Drawing(%20| )on(%20| )Vellum\/index\.html$/); await ready();
    const back = await page.evaluate((id) => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === id); return { rect: { later: s.rect.later, cut: s.rect.cut, paper: s.rect.paper }, tools: s.strokes.map((k) => k.tool), letters: v.state.sheets.map((x) => x.letter).filter(Boolean) }; }, id);
    assert.deepStrictEqual(back.rect, { later: { any: 'thing' }, cut: { pos: 4 }, paper: 'trace' }, 'fields survive a visit to the archive');
    assert.strictEqual(back.tools[1], 'dim');
    assert.ok(back.letters.includes('B'), 'a sheet added in the archive is here');
    assert.deepStrictEqual(errors, []);
    console.log(`ok V1.7.0 at ${viewport.width}`);
    await context.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
