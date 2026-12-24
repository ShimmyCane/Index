// V0.12 (the archive) opens from settings, shows the same projects, and leads back. Run: node tests/smoke_v012.js [screenshot dir]
const assert = require('assert');
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + encodeURI(path.join(__dirname, '..', 'index.html'));
const shots = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  for (const viewport of [{ width: 1366, height: 900 }, { width: 820, height: 1180 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true });
    await context.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const ready = () => page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
    await page.goto(PAGE); await ready();

    // A project made in the current version, with one stroke and a field V0.12 has never heard of.
    const id = await page.evaluate(async () => {
      const v = window.vellum, s = v.state.sheets[0];
      s.strokes.push({ id: 'st-v1', pts: [[1, 1, 0.5], [5, 5, 0.5]], t: null, take: null });
      s.strokes.push({ id: 'st-pen', tool: 'bold', pts: [[2, 6, 0.5], [9, 6, 0.5]], t: null, take: null });
      s.rect = Object.assign({}, s.rect, { later: { any: 'thing' }, paper: 'trace', back: [{ id: 'bk-1', c: 'brick', w: 1, pts: [[1, 1], [4, 4]] }], wear: { e: 2, m: 1, g: [[[0, 0], [3, 3]]] } });
      v.addTest('rain');
      await v.newProject(); await v.open(v.prefs.projects[0].id);
      return v.state.sheets[0].id;
    });
    await page.waitForTimeout(600);
    await page.click('#gear');
    await page.click('#openOld'); await page.waitForURL(/\/v0\.12\/index\.html$/); await ready();
    assert.match(await page.textContent('h1'), /V0\.12/);
    const seen = await page.evaluate((id) => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === id); return { strokes: s.strokes.map((k) => k.id), later: s.rect.later, build: document.querySelector('#build').textContent, projects: v.prefs.projects.length }; }, id);
    assert.deepStrictEqual(seen.strokes, ['st-v1', 'st-pen'], 'V0.12 shows the same drawing');
    assert.strictEqual(seen.build, 'v0.12.0');
    assert.ok(seen.projects >= 2, 'V0.12 lists the same projects');

    // V0.12 moves the sheet; the field it does not know must survive.
    await page.evaluate((id) => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === id); s.rect = Object.assign({}, s.rect, { x: s.rect.x + 10 }); v.autosave(); }, id);
    await page.click('#addSheet'); await page.waitForTimeout(600);
    if (shots) await page.screenshot({ path: path.join(shots, `v012_${viewport.width}.png`) });
    await page.click('a.home'); await page.waitForURL(/Vellum\/index\.html$/); await ready();
    const back = await page.evaluate((id) => { const v = window.vellum, s = v.state.sheets.find((x) => x.id === id), t = v.state.sheets.find((x) => x.rect.test); return { later: s.rect.later, kept: [s.rect.paper, s.rect.back.length, s.rect.wear.e, s.strokes[1].tool, t && t.rect.on === id], sheets: v.state.sheets.length }; }, id);
    assert.deepStrictEqual(back.later, { any: 'thing' }, 'a newer field survives a visit to V0.12');
    assert.deepStrictEqual(back.kept, ['trace', 1, 2, 'bold', true], 'paper, shading, past, pen and test survive it too');
    assert.strictEqual(back.sheets, 4, 'a sheet added in V0.12 is here');
    assert.deepStrictEqual(errors, []);
    console.log(`ok V0.12 at ${viewport.width}`);
    await context.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
