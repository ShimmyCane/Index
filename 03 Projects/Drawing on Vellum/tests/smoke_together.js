// Versions and maximize used together on one 3-D view. Run: node "03 Projects/Drawing on Vellum/tests/smoke_together.js" [screenshot dir]
const assert = require('assert');
const path = require('path');
const { chromium } = require('playwright');

const PAGE = 'file://' + encodeURI(path.join(__dirname, '..', 'index.html'));
const reply = (id, color) => JSON.stringify({ reply: 'ok', operations: [-9, 9].map((x) => ({ op: 'add', id: `${id}${x}`, shape: 'ball', name: id, color, center: [x, 0, 8], d: 12 })) });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  await context.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(PAGE);
  await page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
  for (const [id, color] of [['first-ball', 'red'], ['second-ball', 'blue']]) {
    await page.evaluate((t) => window.vellum.applyReply(t), reply(id, color));
    await page.click('#acceptAll');
  }
  await page.evaluate(() => { const v = window.vellum, s = v.state.sheets.find((x) => x.kind === 'view'); v.state.active = s.id; v.fit([s]); });
  const label = () => page.textContent('.viewbar b'), press = (act) => page.click(`.viewbar [data-act="${act}"]`);
  await page.waitForSelector('.viewbar');
  const top = await label();
  assert(/latest/i.test(top), top);
  await page.click('#maxOpen');
  await page.waitForSelector('body.maxed .viewbar');
  await press('back');
  await page.waitForFunction((t) => document.querySelector('.viewbar b').textContent !== t, top);
  await press('pin');
  await page.waitForFunction(() => /pinned/i.test(document.querySelector('.viewbar b').textContent));
  await press('turn');
  await page.waitForSelector('#live3d:not([hidden])');
  if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'together.png') });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.body.classList.contains('maxed'));
  assert(/pinned/i.test(await label()), 'the pin is kept after closing');
  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log('Together: version buttons work on a maximized view, and the pin is kept.');
})().catch((e) => { console.error(e); process.exit(1); });
