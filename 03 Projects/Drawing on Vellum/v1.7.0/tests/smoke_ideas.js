// The ideas page (ideas/index.html) in a real browser: every sketch answers a
// touch, the tests give sensible numbers, and the picks survive a reload and copy.
// Run: node tests/smoke_ideas.js [screenshot dir]
const { chromium } = require('playwright');
const path = require('path'), { pathToFileURL } = require('url');
const url = pathToFileURL(path.join(__dirname, '..', 'ideas', 'index.html')).href, dir = process.argv[2];
let bad = 0;
const ok = (w, what, yes, extra = '') => { if (!yes) { bad++; console.log(`FAIL ${w}: ${what} ${extra}`); } };

async function run(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await ctx.newPage(), errors = [];
  await p.route('https://fonts.*/**', (r) => r.abort());
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url);
  const show = (id) => p.evaluate((q) => document.getElementById(q).scrollIntoView({ block: 'start' }), id).then(() => p.waitForTimeout(250));
  const box = (id) => p.locator(`#c-${id}`).boundingBox();
  const drag = async (id, pts) => { const b = await box(id), at = ([x, y]) => [b.x + x * b.width, b.y + y * b.height]; await p.mouse.move(...at(pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...at(q), { steps: 8 }); await p.mouse.up(); };
  // How many pixels differ between two looks at one sketch.
  const look = (id) => p.evaluate((q) => { const c = document.getElementById(`c-${q}`), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, o = []; for (let i = 0; i < d.length; i += 4 * 37) o.push(d[i] + d[i + 1] + d[i + 2]); return o; }, id);
  const changed = (a, b) => a.filter((n, i) => Math.abs(n - b[i]) > 24).length / a.length;
  const text = (id) => p.textContent(`#r-${id}`), num = (s) => +/[\d.]+/.exec(s)[0];
  const slide = (id, v) => p.evaluate(([q, n]) => { const e = document.getElementById(q); e.value = n; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);

  ok(width, 'twelve ideas', await p.locator('.idea').count() === 12);
  ok(width, 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const small = await p.evaluate(() => [...document.querySelectorAll('button, .chip')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 47.5).length);
  ok(width, 'nothing to tap is under 48 px', small === 0, `${small} are`);

  await show('table'); await p.waitForTimeout(500);
  let a = await look('table'); await drag('table', [[0.6, 0.3], [0.97, 0.2]]); await p.waitForTimeout(900);
  ok(width, 'the table grows for a sheet at its edge', changed(a, await look('table')) > 0.15);
  await p.click('#tableReset'); let back = 1; for (let i = 0; i < 40 && back >= 0.02; i++) { await p.waitForTimeout(250); back = changed(a, await look('table')); } ok(width, 'and shrinks back', back < 0.02);
  await show('sheets'); a = await look('sheets'); await slide('age', 100); await p.waitForTimeout(150); ok(width, 'sheets age', changed(a, await look('sheets')) > 0.05);
  await show('stack'); a = await look('stack'); await slide('lift', 0); await p.waitForTimeout(150); ok(width, 'the stack lies flat', changed(a, await look('stack')) > 0.1);
  await show('flip'); a = await look('flip'); await p.click('#flipIt'); await p.waitForTimeout(1000); await p.click('[data-mat="3"]'); await drag('flip', [[0.3, 0.2], [0.5, 0.25], [0.3, 0.3], [0.5, 0.35]]);
  await p.click('#flipIt'); await p.waitForTimeout(1000); const shaded = await look('flip'); ok(width, 'shading on the back shows on the front', changed(a, shaded) > 0.002);
  await show('lying'); a = await look('lying'); const l = await box('lying'); await p.mouse.click(l.x + l.width * 0.84, l.y + l.width * 0.17); ok(width, 'a tool can be picked up', /2B/.test(await p.textContent('#lyingNow')), await p.textContent('#lyingNow'));
  await drag('lying', [[0.2, 0.6], [0.5, 0.7]]); ok(width, 'and draws', changed(a, await look('lying')) > 0.002);
  await show('chest'); await p.click('[data-open="Pens"]'); await p.click('[data-take="marker"]'); ok(width, 'a tool goes into my bar', await p.locator('[data-back]').count() === 3);
  await p.click('[data-back="0"]'); ok(width, 'and back again', await p.locator('[data-back]').count() === 2);

  await show('gravity'); ok(width, 'the feeder stands', /stands/.test(await text('gravity'))); await slide('gF', 6); await p.waitForTimeout(300); ok(width, 'and tips when pushed', /tips/.test(await text('gravity')));
  await show('material'); await p.waitForTimeout(200); const fir = num((await text('material')).split('sags')[1]); await p.click('[data-mat2="acrylic"]'); await p.waitForTimeout(200); const ac = num((await text('material')).split('sags')[1]);
  ok(width, 'fir sags 0.22 in, acrylic about four times that', Math.abs(fir - 0.22) < 0.011 && ac / fir > 3.8 && ac / fir < 4.8, `${fir} ${ac}`);
  await show('wind'); await p.waitForTimeout(1500); ok(width, 'wind speeds up around a building', num(await text('wind')) > 1.2 && num(await text('wind')) < 2.9, await text('wind'));
  await show('quake'); await p.click('#qTune'); await p.waitForTimeout(3000); const loud = num((await text('quake')).split('so far:')[1]); await p.click('[data-q="brace"]'); await p.waitForTimeout(3000); const quiet = num((await text('quake')).split('so far:')[1]);
  ok(width, 'bracing calms it', quiet < loud / 3, `${loud} ${quiet}`);
  await show('water'); await p.click('[data-w="drip"]'); await p.click('[data-w="dam"]'); await p.waitForTimeout(5000); const dry = await text('water'); ok(width, 'a groove and an upturn keep the wall dry', num(dry) <= 2, dry);
  await p.click('[data-w="drip"]'); await p.click('[data-w="dam"]'); await p.waitForTimeout(5000); const wet = await text('water'); ok(width, 'without them it leaks', num(wet) > 25, wet);
  if (dir) await p.screenshot({ path: path.join(dir, `ideas_${width}.png`) });

  await p.locator('label:has(#table-go-0)').click(); await p.locator('label:has(#table-opt-1)').click(); await p.fill('#table-note', 'Bigger still'); await p.locator('label:has(#wind-go-1)').click();
  await p.reload(); ok(width, 'picks survive a reload', /1 to build, 1 later/.test(await p.textContent('#count')) && await p.inputValue('#table-note') === 'Bigger still');
  await p.click('#copy'); const copied = await p.evaluate(() => navigator.clipboard.readText()); ok(width, 'picks copy as text', /1\. One large table: Build\. Which surface\? Maple\. Note: Bigger still/.test(copied) && /12\. /.test(copied), copied.slice(0, 200));
  ok(width, 'no page errors', !errors.length, errors.join(' | '));
  await ctx.close(); console.log(`done ${width}px`);
}
(async () => { const b = await chromium.launch(); await Promise.all([1366, 820, 390].map((w) => run(b, w))); await b.close(); console.log(bad ? `${bad} problem(s)` : 'smoke_ideas: all checks passed'); process.exit(bad ? 1 : 0); })();
