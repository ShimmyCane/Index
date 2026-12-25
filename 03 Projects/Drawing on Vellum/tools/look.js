// Pictures of a model without touching the database: 3-D, 3-D cut, plan cut and two sections.
// Usage: node tools/look.js ops.json <out dir> [cut height in inches, default 48]
//   ops.json  a list of operations, or { "operations": [...] } as an AI replies (what tools/cmu_wall.js prints)
// Keep a real project's ops.json and pictures out of this public repo.
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { device } = require('../tests/page.js');

const [file, out, height = '48'] = process.argv.slice(2);
if (!out) { console.error('usage: node tools/look.js ops.json <out dir> [cut height in inches]'); process.exit(2); }
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const reply = JSON.stringify({ reply: 'look', operations: Array.isArray(data) ? data : data.operations });
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const d = await device(browser, {});               // a stand-in for the database: nothing leaves this computer
  const refused = await d.app(async (text) => {
    const { VL: V, vellum: app } = window;
    await app.data.newProject('Look');
    const r = V.package.readReply(app.model().model, text);
    app.doc.change('Look', (tx) => r.ops.forEach((op, i) => tx.put('ops', { id: `look-${i}`, seq: i + 1, rev: 1, status: 'accepted', batch: 'look', author: 'ai', op })));
    return r.refused;
  }, reply);
  // One sheet at a time, filling the screen, its window set to the model.
  const shot = async (name, kind, cut) => {
    await d.app(([kind, cut]) => {
      const { VL: V, vellum: app } = window, s = V.sheets.make({ id: V.uid('look'), number: 'L', kind, model: true, cut, w: 1000, h: 640, x: 0, y: 0, z: 99 });
      if (kind !== 'view') s.window = V.views.windowFor(app.model().model, s) || s.window;
      app.doc.change('Look', (tx) => tx.put('sheets', s));
      app.session.set({ sheet: s.id, full: s.id });
    }, [kind, cut]);
    await d.page.waitForTimeout(1500);
    await d.page.screenshot({ path: path.join(out, `${name}.png`) });
  };
  await shot('1-3d', 'view');
  await shot('2-3d-cut', 'view', { at: Number(height) });
  await shot('3-plan', 'plan', { at: Number(height) });
  await shot('4-section-north', 'section', { at: 0 });
  await shot('5-section-side', 'section', { line: { a: [0, -10], b: [0, 10] } });
  if (refused.length) console.log(`Not built: ${refused.join('; ')}`);
  console.log(d.errors.length ? d.errors.join('\n') : `5 pictures in ${out}`);
  await browser.close();
  process.exit(d.errors.length ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
