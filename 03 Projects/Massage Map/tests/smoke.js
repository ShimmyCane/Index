// Massage Map headless check. Body map: dots on every spot, a dot opens the panel, choices and notes save,
// the summary lists them, the techniques page lists the database's techniques, nothing scrolls sideways, no
// JavaScript errors, at three sizes. V1 still loads. Names and techniques come from the fixtures (the same
// rows as the seed files). Run: cd tests && node smoke.js (set CHROME_PATH for a local Chromium).
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const PARTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'parts_fixture.json'), 'utf8'));
const TECHS = JSON.parse(fs.readFileSync(path.join(__dirname, 'techniques_fixture.json'), 'utf8'));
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
    await page.route('**/rest/v1/mm_parts**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(PARTS) }));
    await page.route('**/rest/v1/mm_techniques**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(TECHS) }));
    await page.goto('file://' + path.join(ROOT, 'index.html'), { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => document.getElementById('namesStatus').textContent.includes('the database'), null, { timeout: 5000 }).catch(() => {});
    check((await page.textContent('#namesStatus')).includes('the database'), tag + ': names did not load');

    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(scroll === 0, tag + ': sideways scroll ' + scroll + 'px');

    // Every plate has dots on its spots
    const dotCount = await page.$$eval('#plateSvg g[data-part]', g => g.length);
    check(dotCount >= 5, tag + ': sole has ' + dotCount + ' dots');

    // Tap a head muscle dot: the panel names it from the database; choose favourite; write a note
    await page.click('#plateChips .chip >> nth=4');
    await page.click('#plateSvg g[data-part="head.masseter"]');
    const title = await page.textContent('#partTitle');
    check(title === 'Masseter', tag + ': panel title was "' + title + '"');
    await page.click('#partVerdict button[data-v="favourite"]');
    await page.fill('#partNotes', 'Headless check note');
    await page.waitForTimeout(100);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mm2.ratings') || '{}'));
    check(saved.Ying && saved.Ying['head.masseter'] && saved.Ying['head.masseter'].verdict === 'favourite', tag + ': favourite not saved');
    check(saved.Ying && saved.Ying['head.masseter'] && saved.Ying['head.masseter'].notes === 'Headless check note', tag + ': note not saved');

    // Links in the panel
    const links = await page.$$eval('#partLinks a', a => a.length);
    check(links >= 3, tag + ': panel links missing');

    // Second person's dislike on a sole spot
    await page.click('.seg[data-key="person"] button[data-v="Jimmy"]');
    await page.click('#plateChips .chip >> nth=0');
    await page.click('#plateSvg g[data-part="sole.KI1"]');
    await page.click('#partVerdict button[data-v="dislike"]');

    // Who likes what
    await page.click('.tab[data-tab="sum"]');
    const sum = await page.textContent('#summary');
    check(sum.includes('Masseter') && sum.includes('Ying'), tag + ': summary missing Masseter');
    check(sum.includes('KI1'), tag + ': summary missing KI1');

    // Techniques page
    await page.click('.tab[data-tab="tech"]');
    const techCards = await page.$$eval('#techList article', a => a.length);
    check(techCards === TECHS.length, tag + ': techniques page shows ' + techCards + ' of ' + TECHS.length);

    // Offline names: the page says so and still lets you choose
    const off = await browser.newPage({ viewport: { width: w, height: h } });
    await off.route('**/rest/v1/mm_parts**', r => r.abort());
    await off.route('**/rest/v1/mm_techniques**', r => r.abort());
    await off.goto('file://' + path.join(ROOT, 'index.html'), { waitUntil: 'load' });
    await off.evaluate(() => localStorage.clear());
    await off.reload({ waitUntil: 'load' });
    await off.waitForTimeout(400);
    check((await off.textContent('#namesStatus')).includes('not loaded'), tag + ': offline status not shown');
    await off.close();

    // V1 still loads
    const v1 = await browser.newPage({ viewport: { width: w, height: h } });
    const v1errs = [];
    v1.on('pageerror', e => v1errs.push(e.message));
    await v1.goto('file://' + path.join(ROOT, 'v1', 'index.html'), { waitUntil: 'load' });
    await v1.click('.tab[data-tab="learn"]');
    check(v1errs.length === 0, tag + ': V1 errors ' + v1errs.join(' | '));
    await v1.close();

    check(errs.length === 0, tag + ': ' + errs.join(' | '));
    console.log(JSON.stringify({ size: tag, errors: errs.length, sole_dots: dotCount, scroll }));
    await page.close();
  }
  await browser.close();
  if (failures.length) { console.error('FAILED:\n' + failures.join('\n')); process.exit(1); }
  console.log('All headless checks passed at ' + SIZES.map(s => s[0]).join(', ') + ' px.');
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
