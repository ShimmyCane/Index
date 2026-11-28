// Show mockups: captures every screen of the Massage Map at phone and tablet size, with sample dots and
// the names from the fixture (the same rows as supabase/parts.json), so the screens can be reviewed.
// Writes PNGs to the folder given as the first argument (default: ./mockups). Sample dots live only in
// this browser context; nothing is written to anyone's device or database.
// Run: cd tests && node mockups.js /path/to/out
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, 'mockups'));
fs.mkdirSync(OUT, { recursive: true });
const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, 'parts_fixture.json'), 'utf8'));
const TECHNIQUES = JSON.parse(fs.readFileSync(path.join(__dirname, 'techniques_fixture.json'), 'utf8'));
const URL = 'file://' + path.join(ROOT, 'index.html');
const SAMPLE_RATINGS = {
  Ying: { 'sole.KI1': { verdict: 'like', notes: 'Firm, slow, about 5 seconds.' }, 'head.masseter': { verdict: 'favourite', notes: 'Loosens the jaw.' } },
  Jimmy: { 'top.LR3': { verdict: 'dislike', notes: 'Too sharp on the top.' }, 'side.BL65': { verdict: 'like', notes: '' } }
};
const SETTINGS = { lang: 'en', plate: 'sole', person: 'Ying', refs: true, videos: true };
const SIZES = [
  { name: 'phone', w: 390, h: 844, dpr: 2 },
  { name: 'tablet', w: 768, h: 1024, dpr: 2 }
];

async function open(browser, size, { dots = true, names = true, settings = SETTINGS, techniques = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.dpr });
  await ctx.addInitScript(([d, s]) => {
    if (!sessionStorage.getItem('mockup-init')) {
      sessionStorage.setItem('mockup-init', '1');
      localStorage.clear();
      if (d) localStorage.setItem('mm2.ratings', JSON.stringify(d));
      localStorage.setItem('mm2.settings', JSON.stringify(s));
    }
  }, [dots ? SAMPLE_RATINGS : null, settings]);
  const page = await ctx.newPage();
  if (names) {
    await page.route('**/rest/v1/mm_parts**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURE) }));
    await page.route('**/rest/v1/mm_techniques**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(TECHNIQUES) }));
  } else {
    await page.route('**/rest/v1/mm_parts**', r => r.abort());
    await page.route('**/rest/v1/mm_techniques**', r => r.abort());
  }
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { ctx, page };
}

async function shot(page, file, opts = {}) {
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, file), fullPage: !!opts.full });
  return file;
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  const made = [];
  for (const size of SIZES) {
    const t = size.name;
    // 1. Body map, sole with dots; panel below (portrait plate)
    let { ctx, page } = await open(browser, size);
    made.push(await shot(page, `${t}-1-body-map-sole.png`, { full: true }));
    // 2. Masseter selected: favourite, notes, links
    await page.click('#plateChips .chip >> nth=4');
    await page.click('#plateSvg g[data-part="head.masseter"]');
    made.push(await shot(page, `${t}-2-body-map-head-panel.png`, { full: true }));
    // 3. Side plate (landscape): panel beside it
    await page.click('#plateChips .chip >> nth=2');
    await page.click('#plateSvg g[data-part="side.BL65"]');
    made.push(await shot(page, `${t}-3-side-plate-panel.png`, { full: true }));
    // 4. Who likes what
    await page.click('.tab[data-tab="sum"]');
    made.push(await shot(page, `${t}-4-who-likes-what.png`, { full: true }));
    // 5. Techniques reference
    await page.click('.tab[data-tab="tech"]');
    made.push(await shot(page, `${t}-5-techniques.png`, { full: true }));
    // 6. Settings drawer
    await page.click('.tab[data-tab="map"]');
    await page.click('#gearBtn');
    made.push(await shot(page, `${t}-6-settings.png`, { full: false }));
    await ctx.close();

    // 7. Empty: no choices yet
    ({ ctx, page } = await open(browser, size, { dots: false }));
    made.push(await shot(page, `${t}-7-empty-body-map.png`, { full: true }));
    await ctx.close();

    // 8. Names not loaded (database unreachable, no device copy)
    ({ ctx, page } = await open(browser, size, { dots: false, names: false }));
    made.push(await shot(page, `${t}-8-names-not-loaded.png`, { full: true }));
    await ctx.close();

    // 9. Chinese names
    ({ ctx, page } = await open(browser, size, { settings: { ...SETTINGS, lang: 'cn' } }));
    made.push(await shot(page, `${t}-9-chinese.png`, { full: true }));
    await ctx.close();
  }
  // 9. First version (V1), for comparison
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const v1 = await ctx.newPage();
  await v1.goto('file://' + path.join(ROOT, 'v1', 'index.html'), { waitUntil: 'load' });
  made.push(await shot(v1, 'v1-first-version.png', { full: false }));
  await ctx.close();
  await browser.close();
  console.log(JSON.stringify(made));
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
