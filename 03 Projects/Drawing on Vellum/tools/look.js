// Pictures of a model without touching the database: 3-D, 3-D cut, plan cut and two sections.
// Usage: node tools/look.js ops.json <out dir> [cut height in inches, default 48]
//   ops.json  a list of operations, or { "operations": [...] } as an AI replies (what tools/cmu_wall.js prints)
// Keep a real project's ops.json and pictures out of this public repo.
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const [file, out, height = '48'] = process.argv.slice(2);
if (!out) { console.error('usage: node tools/look.js ops.json <out dir> [cut height in inches]'); process.exit(2); }
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const reply = JSON.stringify({ reply: 'look', operations: Array.isArray(data) ? data : data.operations });
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await context.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + encodeURI(path.join(__dirname, '..', 'index.html')));
  await page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  await page.evaluate((t) => window.vellum.applyReply(t), reply);
  const shot = async (name) => { await page.waitForTimeout(900); await page.screenshot({ path: path.join(out, `${name}.png`) }); };
  const view = (cut) => page.evaluate((pos) => {
    const v = window.vellum, s = v.state.sheets.find((x) => x.kind === 'view');
    v.state.active = s.id; v.setCut(s, { pos }); v.fit([s]); v.rest();
  }, cut);
  await view(null); await shot('1-3d');
  await view(Number(height)); await shot('2-3d-cut');
  await page.evaluate((pos) => { const v = window.vellum; v.setCut(v.newCut('plan'), { pos }); }, Number(height));
  await shot('3-plan');
  await page.evaluate(() => window.vellum.newCut('section')); await shot('4-section-north');
  await page.selectOption('#look', 'west'); await shot('5-section-west');
  console.log(errors.length ? errors.join('\n') : `5 pictures in ${out}`);
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
