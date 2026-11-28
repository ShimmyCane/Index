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
const URL = 'file://' + path.join(ROOT, 'index.html');
const SAMPLE_DOTS = [
  { id: 's1', at: '2026-11-28T10:00:00Z', person: 'Ying', verdict: 'like', plate: 'sole', x: 160, y: 475, part: 'sole.KI1' },
  { id: 's2', at: '2026-11-28T10:05:00Z', person: 'Ying', verdict: 'like', plate: 'head', x: 262, y: 252, part: 'head.masseter' },
  { id: 's3', at: '2026-11-28T10:10:00Z', person: 'Jimmy', verdict: 'dislike', plate: 'top', x: 168, y: 299, part: 'top.LR3' },
  { id: 's4', at: '2026-11-28T10:15:00Z', person: 'Jimmy', verdict: 'like', plate: 'side', x: 340, y: 300, part: 'side.BL65' },
  { id: 's5', at: '2026-11-28T10:20:00Z', person: 'Ying', verdict: 'dislike', plate: 'ankle', x: 100, y: 632, part: 'ankle.SP6' },
  { id: 's6', at: '2026-11-28T10:25:00Z', person: 'Jimmy', verdict: 'like', plate: 'head', x: 310, y: 170, part: 'head.temporal_fascia_muscle' }
];
const SETTINGS = { lang: 'en', plate: 'sole', person: 'Ying', verdict: 'like', hints: false, refs: true, videos: true };
const SIZES = [
  { name: 'phone', w: 390, h: 844, dpr: 2 },
  { name: 'tablet', w: 768, h: 1024, dpr: 2 }
];

async function open(browser, size, { dots = true, names = true, settings = SETTINGS } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.dpr });
  await ctx.addInitScript(([d, s]) => {
    if (!sessionStorage.getItem('mockup-init')) {
      sessionStorage.setItem('mockup-init', '1');
      localStorage.clear();
      if (d) localStorage.setItem('mm2.dots', JSON.stringify(d));
      localStorage.setItem('mm2.settings', JSON.stringify(s));
    }
  }, [dots ? SAMPLE_DOTS : null, settings]);
  const page = await ctx.newPage();
  if (names) {
    await page.route('**/rest/v1/mm_parts**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURE) }));
  } else {
    await page.route('**/rest/v1/mm_parts**', r => r.abort());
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
    // 1. Body map, sole with sample dots
    let { ctx, page } = await open(browser, size);
    made.push(await shot(page, `${t}-1-body-map-sole.png`, { full: true }));
    // 2. Head plate with the masseter dot card (references and videos on)
    await page.click('#plateChips .chip >> nth=4');
    await page.click('#plateSvg g >> nth=0');
    await page.waitForTimeout(150);
    made.push(await shot(page, `${t}-2-body-map-head-dot-card.png`, { full: true }));
    // 3. Plate picker and marking bar (sole, no dot selected)
    await page.click('#plateChips .chip >> nth=0');
    await page.click('#plateChips .chip >> nth=0');
    made.push(await shot(page, `${t}-3-plate-picker.png`, { full: false }));
    // 4. Who likes what
    await page.click('.tab[data-tab="sum"]');
    made.push(await shot(page, `${t}-4-who-likes-what.png`, { full: true }));
    // 5. Settings drawer
    await page.click('.tab[data-tab="map"]');
    await page.click('#gearBtn');
    made.push(await shot(page, `${t}-5-settings.png`, { full: false }));
    await ctx.close();

    // 6. Empty: no dots yet
    ({ ctx, page } = await open(browser, size, { dots: false }));
    made.push(await shot(page, `${t}-6-empty-body-map.png`, { full: true }));
    await ctx.close();

    // 7. Names not loaded (database unreachable, no device copy)
    ({ ctx, page } = await open(browser, size, { dots: false, names: false }));
    made.push(await shot(page, `${t}-7-names-not-loaded.png`, { full: true }));
    await ctx.close();

    // 8. Chinese names
    ({ ctx, page } = await open(browser, size, { settings: { ...SETTINGS, lang: 'cn' } }));
    made.push(await shot(page, `${t}-8-chinese.png`, { full: true }));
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
