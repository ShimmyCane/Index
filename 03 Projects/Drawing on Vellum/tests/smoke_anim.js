// The animation in a 3-D view: the 🎬 button, two skates on the figure 8, play, pause, the slider; stop in full screen.
// Run: node "03 Projects/Drawing on Vellum/tests/smoke_anim.js" [screenshot dir]. No network: the database is never contacted.
const assert = require('assert');
const path = require('path');
const { chromium } = require('playwright');

const PAGE = 'file://' + encodeURI(path.join(__dirname, '..', 'index.html'));
const shots = process.argv[2];

(async () => {
  const args = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  for (const [name, viewport] of [['laptop', { width: 1180, height: 820 }], ['ipad', { width: 1024, height: 768 }]]) {
    const browser = await chromium.launch({ args });
    const context = await browser.newContext({ viewport });
    await context.route((url) => !url.href.startsWith('file:'), (r) => r.abort());
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(PAGE, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
    await page.evaluate(() => { const v = window.vellum; v.state.active = v.state.sheets.find((s) => s.kind === 'view').id; v.fit([v.state.sheets.find((s) => s.kind === 'view')]); v.draw(); });
    await page.waitForTimeout(300);
    assert.strictEqual(await page.isVisible('#animOpen'), true, `${name}: 🎬 shows on a 3-D view`);
    const anim = await page.locator('#animOpen').boundingBox(), max = await page.locator('#maxOpen').boundingBox();
    assert.ok(anim.x < max.x, `${name}: 🎬 sits left of ⤢`);

    await page.click('#animOpen');
    assert.strictEqual(await page.isVisible('.animPanel'), true, `${name}: panel opens`);
    await page.waitForTimeout(700);
    const lap = await page.textContent('.animLap');
    assert.ok(/^Lap \d+/.test(lap), `${name}: lap label: ${lap}`);
    // two laps, then it waits for Play (the slider skips most of each lap)
    await page.fill('.animSlider', '970');
    await page.waitForFunction(() => document.querySelector('.animLap').textContent.startsWith('Lap 2'), null, { timeout: 20000 });
    assert.ok(!(await page.textContent('.animLap')).includes('paused'), `${name}: goes on after one lap`);
    await page.fill('.animSlider', '970');
    await page.waitForFunction(() => document.querySelector('.animLap').textContent.includes('paused'), null, { timeout: 20000 });
    assert.ok((await page.textContent('.animLap')).includes('paused'), `${name}: pauses after two laps`);
    const frozen = await page.inputValue('.animSlider');
    await page.waitForTimeout(800);
    assert.strictEqual(await page.inputValue('.animSlider'), frozen, `${name}: paused holds still`);

    await page.click('.animPlay');
    await page.waitForTimeout(1500);
    assert.notStrictEqual(await page.inputValue('.animSlider'), frozen, `${name}: play moves`);
    await page.click('.animPause');
    const paused = await page.inputValue('.animSlider');
    await page.waitForTimeout(600);
    assert.strictEqual(await page.inputValue('.animSlider'), paused, `${name}: pause stops`);
    await page.click('#maxOpen');                     // the whole screen has every control
    await page.waitForSelector('.animStop', { state: 'visible' });
    await page.click('.animStop');
    assert.strictEqual(await page.inputValue('.animSlider'), '0', `${name}: stop goes back to the start`);
    assert.ok((await page.textContent('.animLap')).startsWith('Lap 1'), `${name}: stop resets the lap`);

    await page.fill('.animSlider', '500');
    await page.waitForTimeout(200);
    assert.ok(Math.abs(Number(await page.inputValue('.animSlider')) - 500) < 2, `${name}: slider moves the lap`);
    if (shots) await page.screenshot({ path: path.join(shots, `anim-${name}.png`) });

    await page.click('.animClose');
    assert.strictEqual(await page.isVisible('.animPanel'), false, `${name}: close hides the panel`);
    assert.deepStrictEqual(errors, [], `${name}: no page errors`);
    await context.close();
    await browser.close();
    console.log(`ok ${name}`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
