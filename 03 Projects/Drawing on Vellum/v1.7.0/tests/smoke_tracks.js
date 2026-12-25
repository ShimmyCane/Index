// Browser check of the animation in its frame on the board, and of track sheets, with a stand-in database.
// Run: node tests/smoke_tracks.js [screenshot dir]
const assert = require('assert');
const { fakeDatabase, device, places, draw, show, inUse, signIn, run, SIZES, shooter, ok } = require('./page.js');
const shot = shooter(process.argv[2]);
const LOOP = [[0.2, 0.5], [0.3, 0.2], [0.7, 0.2], [0.8, 0.5], [0.7, 0.8], [0.3, 0.8], [0.21, 0.52]];
const list = (p) => p.$$eval('.animTrack option', (l) => l.map((o) => o.textContent));
const view = async (p) => { await p.evaluate(() => { const v = window.vellum, s = v.state.sheets.find((q) => q.kind === 'view'); v.state.active = s.id; v.fit([s]); }); await p.waitForTimeout(80); };
// The frame of the 3-D view and the place of the animation, on the page.
const frames = (p) => p.evaluate(() => { const v = window.vellum, r = v.screenRect(v.state.sheets.find((q) => q.kind === 'view')).body, o = document.querySelector('#board').offsetTop, a = document.querySelector('.animPanel').getBoundingClientRect(); return [[r.x, r.y + o, r.w, r.h], [a.x, a.y, a.width, a.height]]; });
const fits = async (p, why) => { const [a, b] = await frames(p); a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 1, `${why}: ${a} and ${b}`)); };
const lap = (p) => p.inputValue('.animSlider').then(Number);
const moves = async (p, why) => { const a = await lap(p); await p.waitForFunction((a) => Number(document.querySelector('.animSlider').value) !== a, a, { timeout: 8000 }).catch(() => { throw new Error(why); }); };

run(async (browser) => {
  await Promise.all(Object.entries(SIZES).map(async ([size, [w, h]]) => {
    const fake = fakeDatabase(), d = await device(browser, w, h, fake), p = d.page;
    // A drawing is not offered as a path until it is made a track
    await show(p);
    await draw(d, LOOP);
    await view(p);
    await p.click('#animOpen');
    assert.deepStrictEqual(await list(p), ['Figure 8', '＋ New track…']);
    await fits(p, 'it plays in the frame of the 3-D view');
    await moves(p, 'it starts by itself');
    assert.deepStrictEqual(await p.evaluate(() => ['.animPlay', '.animStop', '.animVersions', '#viewbars .viewbar', '#animOpen'].map((q) => { const e = document.querySelector(q); return !!e && e.getBoundingClientRect().width > 0; })), [false, false, false, false, false], 'a short strip only');
    const strip = await p.evaluate(() => { const g = document.querySelector('#grip').getBoundingClientRect(), f = document.querySelector('.animPanel').getBoundingClientRect(); return [...document.querySelectorAll('.animPanel button, .animPanel select, .animPanel input')].map((e) => [e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width).map(([id, r]) => [id, r.left >= f.left && r.right <= f.right && r.bottom <= f.bottom + 1, !(r.right > g.left && r.bottom > g.top && r.left < g.right && r.top < g.bottom), /animSlider/.test(id) || (r.width >= 47 && r.height >= 47)]); });
    assert.ok(strip.length >= 5 && strip.every((x) => x[1] && x[2] && x[3]), JSON.stringify(strip));
    await shot(d, `${size}-1-quick`);

    // Work goes on around it: it moves with the board, and a view not in use lets the touch through
    await p.evaluate(() => { const v = window.vellum; v.state.active = v.state.sheets[0].id; v.fit(v.state.sheets); });
    await p.waitForTimeout(250);
    await fits(p, 'it follows the board');
    await moves(p, 'it plays on while another sheet is in use');
    assert.strictEqual(await p.isVisible('.animPause'), false);
    await shot(d, `${size}-2-board`);
    const [at] = await frames(p);
    await p.mouse.click(at[0] + at[2] / 2, at[1] + at[3] / 2);
    await p.waitForFunction(() => window.vellum.inUse().kind === 'view');

    // Made a track, the drawing joins the list; the view keeps the one that was chosen
    await p.evaluate(() => { const v = window.vellum; v.state.active = v.state.sheets[0].id; const q = document.querySelector('#define'); q.value = 'track'; q.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForFunction(() => document.querySelectorAll('.animTrack option').length === 3);
    assert.deepStrictEqual(await list(p), ['Figure 8', 'A · Skating track', '＋ New track…']);
    assert.deepStrictEqual(await p.evaluate(() => { const s = window.vellum.state.sheets[0]; return [s.kind, s.rect.track, document.querySelector('#define').value, window.vellum.boardPackage().sheets.length]; }), ['top', true, 'track', 0], 'a plan with a mark, and not for the AI');
    await view(p);
    await p.selectOption('.animTrack', { index: 1 });
    assert.strictEqual(await p.evaluate(() => window.vellum.inUse().rect.path), await p.evaluate(() => window.vellum.state.sheets[0].id));
    // The drawing changes: the track follows
    const long = () => p.evaluate(() => window.vellum.anim().track().total);
    const before = await long();
    await p.evaluate(() => { const v = window.vellum, s = v.state.sheets[0]; const q = s.strokes[0]; q.pts = q.pts.map(([a, b, c]) => [a, b * 0.4, c]).concat([[q.pts[0][0], q.pts[0][1] * 0.4, 0.5]]); v.touch ? v.touch(s) : 0; v.draw(); });
    await p.waitForFunction((n) => Math.abs(window.vellum.anim().track().total - n) > 20, before);

    // Full screen is asked for with ⤢; Close brings it back to its frame, still playing
    await p.click('#maxOpen');
    await p.waitForFunction(() => document.querySelector('.animPanel').classList.contains('full'));
    const full = await p.evaluate(() => { const a = document.querySelector('.animPanel').getBoundingClientRect(), b = document.querySelector('#maxBar').getBoundingClientRect(); return [a.width, a.bottom, a.top >= b.bottom, document.documentElement.scrollWidth <= window.innerWidth]; });
    assert.deepStrictEqual(full, [w, h, true, true]);
    assert.ok(await p.isVisible('.animVersions') && await p.isVisible('.animStop') && await p.isVisible('.animPause'));
    await shot(d, `${size}-3-full`);
    await p.click('#maxClose');
    await p.waitForFunction(() => /quick/.test(document.querySelector('.animPanel').className));
    await fits(p, 'back in its frame');
    await moves(p, 'and still playing');

    // A sheet laid over the view covers it: the board paints the animation under that sheet
    await p.evaluate(() => { const v = window.vellum, s = v.addSheet(), q = v.state.sheets.find((x) => x.kind === 'view'); Object.assign(s.rect, { x: q.rect.x + 320, y: q.rect.y + 100, z: 99 }); v.state.active = s.id; v.fit([q]); v.draw(); });
    await p.waitForFunction(() => document.querySelector('.animPanel').hidden);
    await p.waitForTimeout(120);
    const look = () => p.evaluate(() => { const v = window.vellum, r = v.screenRect(v.state.sheets.find((q) => q.kind === 'view')).body, b = document.querySelector('#board'), k = b.width / b.clientWidth, c = b.getContext('2d'); const a = c.getImageData((r.x + 4) * k, (r.y + 4) * k, r.w * k * 0.48, r.h * k * 0.9).data; let n = 0, sum = 0; for (let i = 0; i < a.length; i += 4) { n += a[i] < 200; sum = (sum * 31 + a[i] + a[i + 2]) % 1e9; } return [n, sum]; });
    const one = await look();
    assert.ok(one[0] > 5, 'the track shows on the board');
    let moved = false;                               // the skater may be behind the sheet for a while
    for (let i = 0; i < 40 && !moved; i++) { await p.waitForTimeout(300); moved = (await look())[1] !== one[1]; }
    assert.ok(moved, 'and it moves there');
    // Zoomed while it is covered and playing, the picture is made again at the new size
    const wide = () => p.evaluate(() => { const v = window.vellum, r = v.screenRect(v.state.sheets.find((q) => q.kind === 'view')).body; return Math.abs(v.anim().canvas().width / Math.min(window.devicePixelRatio || 1, 2) - r.w); });
    await p.evaluate(() => { const v = window.vellum; v.state.view.z *= 0.8; v.draw(); });
    for (let i = 0; i < 40 && (await wide()) > 2; i++) await p.waitForTimeout(150);
    assert.ok((await wide()) <= 2, 'sharp again after a zoom');
    await shot(d, `${size}-4-under`);
    await p.evaluate(() => { const v = window.vellum, q = v.state.sheets.find((x) => x.kind === 'view'), s = v.inUse(); Object.assign(s.rect, { x: q.rect.x, y: q.rect.y + 600 }); v.state.active = q.id; v.fit([q]); v.draw(); });
    await p.waitForFunction(() => !document.querySelector('.animPanel').hidden);

    // Off the screen it waits; back again it goes on
    await p.evaluate(() => { const v = window.vellum; v.state.view.x += 9000; v.draw(); });
    await p.waitForTimeout(150);
    const rests = await lap(p);
    await p.waitForTimeout(300);
    assert.strictEqual(await lap(p), rests, 'out of sight it waits');
    await view(p);
    await moves(p, 'in sight it goes on');

    // A new track from the list: a blank sheet, wide enough for a skater, that joins the list once drawn on
    await p.selectOption('.animTrack', 'new');
    await p.waitForFunction(() => window.vellum.inUse().rect.track);
    let s = await inUse(p);
    assert.deepStrictEqual([s.kind, s.win.w, s.name], ['top', 430, 'Skating track']);
    await draw(d, LOOP);
    await p.waitForFunction(() => document.querySelectorAll('.animTrack option').length === 4);
    assert.ok(await p.evaluate(() => window.vellum.anim().track().id === window.vellum.state.sheets[0].id), 'the one that plays is not changed');
    // Not a track any more: it leaves the list, and stays a plan
    await p.evaluate(() => { const q = document.querySelector('#define'); q.value = 'top'; q.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForFunction(() => document.querySelectorAll('.animTrack option').length === 3);
    s = await inUse(p);
    assert.deepStrictEqual([s.kind, s.rect.track, s.name], ['top', false, 'Plan']);
    ok(`the animation plays in its frame, and only track sheets are offered (${size})`);

    if (size === 'laptop') {
      // Another device: the mark, and the view's track, come along; a track not loaded yet is fetched for the list
      await signIn(p);
      await p.waitForFunction(() => !window.vellum.state.sheets.some((q) => q.dirty && q.updated));
      const rows = [...fake.db.vl_sheets.values()], mine = rows.find((r) => r.kind === 'view');
      assert.deepStrictEqual([fake.db.vl_sheets.get('blank-A').rect.track, mine.rect.path], [true, 'blank-A']);
      const other = await device(browser, 820, 1180, fake), q = other.page;
      await signIn(q);
      await q.waitForFunction(() => window.vellum.state.sheets.some((s) => s.rect.track));
      await view(q);
      await q.click('#animOpen');
      await q.waitForFunction(() => document.querySelectorAll('.animTrack option').length === 3);
      await q.evaluate(() => window.vellum.openAnim(window.vellum.inUse().id));
      assert.strictEqual(await q.evaluate(() => window.vellum.anim().track().id), 'blank-A', 'the view starts on its own track');
      // The examples start with a model, and it does what it is: no track to choose
      for (const [id, mode] of [['birdfeeder', 'birds'], ['bike', 'pedals']]) {
        await q.evaluate((id) => window.vellum.open(id), id);
        await q.waitForFunction(() => window.vellum.state.sheets.some((s) => s.kind === 'view') && !window.vellum.anim());
        await view(q);
        await q.click('#animOpen');
        await q.waitForFunction((m) => document.querySelector('.animPanel').dataset.mode === m, mode);
        await moves(q, `${id} moves`);
        assert.deepStrictEqual([await q.isVisible('.animTrack'), await q.isVisible('.animPause')], [false, true]);
      }
      assert.deepStrictEqual(other.errors, []);
      ok('a track sheet and the chosen track go to another device');
    }
    // End, and a view that is folded or deleted ends it too
    await view(p);
    await p.click('.animClose');
    await p.waitForFunction(() => !document.querySelector('.animPanel') && !window.vellum.anim());      // ended: its panel is gone
    await p.waitForSelector('#animOpen', { state: 'visible' });
    await p.click('#animOpen');
    await p.waitForFunction(() => !document.querySelector('.animPanel').hidden);
    await p.evaluate(() => { const v = window.vellum, q = v.inUse(); q.rect = Object.assign({}, q.rect, { folded: true }); v.draw(); });
    await p.waitForFunction(() => !window.vellum.anim());
    assert.deepStrictEqual([d.errors, fake.problems], [[], []]);
    await d.context.close();
  }));
});
