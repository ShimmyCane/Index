// Massage Map headless check. Main page: dots can be added and named, the summary lists them, settings
// toggle references and videos, nothing scrolls sideways, no JavaScript errors, at three sizes.
// V1 still loads without errors. Run: cd tests && npm install --no-save playwright@1.47.2 && npx playwright install --with-deps chromium && node smoke.js
// Locally, set CHROME_PATH to a Chromium binary to skip the Playwright browser download.
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SIZES = [[390, 844], [768, 1024], [1280, 800]];
const failures = [];
function check(ok, what) { if (!ok) failures.push(what); }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  for (const [w, h] of SIZES) {
    const tag = w + 'px';
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errs = [];
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await page.goto('file://' + path.join(ROOT, 'index.html'), { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });

    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(scroll === 0, tag + ': sideways scroll ' + scroll + 'px');

    // Mark two spots: a masseter on the head plate, and a spot on the sole
    await page.click('#plateChips .chip >> nth=4');
    // Tap a point given in plate pixels, using the SVG's own transform (the plate can be letterboxed on wide screens).
    const tap = async (px, py) => {
      const svg = await page.$('#plateSvg'); await svg.scrollIntoViewIfNeeded();
      const xy = await page.evaluate(([x, y]) => { const s = document.getElementById('plateSvg'); const m = s.getScreenCTM(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; }, [px, py]);
      await page.mouse.click(xy[0], xy[1]);
    };
    await tap(262, 252);
    const masseter = await page.textContent('#dotCard');
    check(masseter.includes('masseter'), tag + ': masseter not named');
    await page.click('#plateChips .chip >> nth=0');
    await page.click('.seg[data-key="person"] button[data-v="Jimmy"]');
    await page.click('.seg[data-key="verdict"] button[data-v="dislike"]');
    await tap(0.45 * 330, 0.42 * 800);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mm2.dots') || '[]').length);
    check(stored === 2, tag + ': expected 2 dots, found ' + stored);

    // Summary lists the dots
    await page.click('.tab[data-tab="sum"]');
    const sumText = await page.textContent('#summary');
    check(sumText.includes('Jimmy') && sumText.includes('Dislikes'), tag + ': summary missing Jimmy dislikes');

    // Settings: references and videos toggle on
    await page.click('.tab[data-tab="map"]');
    await page.click('#gearBtn');
    await page.check('#refsToggle');
    await page.check('#videosToggle');
    await page.click('#drawerClose');
    await page.click('#plateChips .chip >> nth=4');
    await page.click('#plateSvg g >> nth=0');
    const links = await page.$$eval('#dotCard a', a => a.length);
    check(links >= 1, tag + ': reference or video links missing');

    // V1 still loads
    const v1 = await browser.newPage({ viewport: { width: w, height: h } });
    const v1errs = [];
    v1.on('pageerror', e => v1errs.push(e.message));
    await v1.goto('file://' + path.join(ROOT, 'v1', 'index.html'), { waitUntil: 'load' });
    await v1.click('.tab[data-tab="learn"]');
    check(v1errs.length === 0, tag + ': V1 errors ' + v1errs.join(' | '));
    await v1.close();

    check(errs.length === 0, tag + ': ' + errs.join(' | '));
    console.log(JSON.stringify({ size: tag, errors: errs.length, dots: stored, scroll }));
    await page.close();
  }
  await browser.close();
  if (failures.length) { console.error('FAILED:\n' + failures.join('\n')); process.exit(1); }
  console.log('All headless checks passed at ' + SIZES.map(s => s[0]).join(', ') + ' px.');
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
