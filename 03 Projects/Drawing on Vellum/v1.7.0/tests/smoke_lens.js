// Lenses in the browser: a bubble on a section, a detail sheet linked to it, seen inside it when zoomed in, opened by
// a double tap, stood up as a stack, and kept in place when the section is rescaled or given an origin.
// Run: node tests/smoke_lens.js <screenshot dir>
'use strict';
const assert = require('assert');
const { fakeDatabase, device, places, draw, show, signIn, layout, run, SIZES, shooter, ok } = require('./page');

const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} is not ${b}`);

run(async (browser) => {
  const shot = shooter(process.argv[2]);
  const fake = fakeDatabase();
  for (const size of ['laptop', 'tablet', 'phone']) {
    const d = await device(browser, ...SIZES[size], fake), p = d.page;
    const wait = () => p.waitForTimeout(80);
    const tool = async (id) => { await p.evaluate((t) => window.vellum.pick(t), id); await wait(); };
    const click = async (share) => { const [at] = await places(p, [share]); await p.mouse.click(...at); await wait(); };
    const byLetter = (letter) => p.evaluate((l) => { const s = window.vellum.state.sheets.find((q) => q.letter === l); return s && JSON.parse(JSON.stringify(Object.assign({}, s, { thumb: undefined }))); }, letter);
    const colourAt = (share) => p.evaluate((f) => {      // how much blue ink is near a place on the sheet in use
      const v = window.vellum, r = v.screenRect(v.inUse()), c = document.querySelector('#board'), k = c.width / c.clientWidth;
      const px = c.getContext('2d').getImageData((r.body.x + f[0] * r.body.w - 14) * k, (r.body.y + f[1] * r.body.h - 14) * k, 28 * k, 28 * k).data;
      let n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 2] > 140 && px[i] < 110 && px[i + 1] < 140) n++;
      return n;
    }, share);
    await p.evaluate(() => { window.vellum.state.sheets.forEach((s) => { if (s.kind === 'view') s.rect = Object.assign({}, s.rect, { archived: true }); }); window.vellum.draw(); });

    // a section with a hand-drawn bubble on it
    await tool('tri');
    await draw(d, [[0.1, 0.5], [0.9, 0.5]]);
    await tool('b2');
    await draw(d, Array.from({ length: 25 }, (_, i) => [0.5 + 0.07 * Math.cos(i / 24 * 2 * Math.PI), 0.5 + 0.1 * Math.sin(i / 24 * 2 * Math.PI)]), 2);
    await show(p);

    await tool('lens');
    assert.strictEqual(await p.textContent('#cadName'), 'Lens');
    await click([0.52, 0.45]);
    assert.ok(await p.isVisible('#cadLink'), `${size}: the bubble is found and asks for its sheet`);
    assert.deepStrictEqual(await layout(p, '#cadBar'), [], `${size}: the bar's buttons`);
    await shot(d, `lens_marked_${size}`);
    await p.click('[data-lens="make"]');
    await wait();
    let a = await byLetter('A'), a1 = await byLetter('A1');
    assert.ok(a1, 'a detail numbered under its section');
    assert.strictEqual(await p.evaluate(() => window.vellum.inUse().letter), 'A1');
    assert.strictEqual(await p.evaluate(() => window.vellum.tool()), 'pencil', 'ready to draw');
    let lens = a1.rect.lenses[0];
    near(lens.u, a.win.u0 + a.win.w * 0.5, a.win.w * 0.02, 'the whole bubble, though a line crosses it');
    near(lens.v, a.win.v0 + a.win.h * 0.5, a.win.h * 0.02);
    near(lens.ry, a.win.h * 0.1, a.win.h * 0.02);
    assert.strictEqual(lens.on, a.id);
    assert.strictEqual(lens.fit, false);
    near(a1.win.u0 + a1.win.w / 2, lens.u, 0.01, 'the paper is the bubble');
    assert.ok(a1.win.w < a.win.w / 3, 'so it is drawn much larger');

    // the detail: a small square, in blue
    await tool('cpen');
    await p.click('[data-colour="blue"]');
    await p.click('[data-weight="w4"]');
    await tool('cpen');                                          // put away
    await p.evaluate(() => window.vellum.pick('cpen'));
    await wait();
    await show(p);
    await draw(d, [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7], [0.3, 0.3]]);
    a1 = await byLetter('A1');
    assert.strictEqual(a1.strokes.length, 1);
    assert.ok(a1.strokes[0].pts.every((q) => Math.abs(q[0] - lens.u) <= lens.rx && Math.abs(q[1] - lens.v) <= lens.ry), 'drawn at the section\'s own inches');
    await p.evaluate(() => window.vellum.setTool('pencil'));
    await shot(d, `lens_detail_${size}`);

    // back to the section: small, then close
    await p.evaluate((id) => { const v = window.vellum; v.state.active = id; v.fit([v.state.sheets.find((s) => s.id === id)]); }, a.id);
    await wait();
    const whole = await p.evaluate(() => ({ z: window.vellum.state.view.z }));
    await tool('lens');
    await p.evaluate((id) => { window.vellum.state.active = id; window.vellum.pick('lens'); window.vellum.pick('lens'); }, a1.id);
    await wait();
    assert.ok(await p.isVisible('#cadBack'), 'from the detail, a button back to its bubble');
    await p.click('#cadBack button');
    await wait();
    assert.strictEqual(await p.evaluate(() => window.vellum.inUse().letter), 'A');
    assert.ok(await p.evaluate(() => window.vellum.state.view.z) > whole.z * 1.5, 'closer than the whole sheet');
    await p.evaluate(() => window.vellum.setTool('hand'));
    await wait();
    const corner = await p.evaluate((id) => {                     // a corner of the blue square, as a share of the section
      const v = window.vellum, a = v.inUse(), s = v.state.sheets.find((q) => q.id === id), q = s.strokes[0].pts[0];
      return [(q[0] - a.win.u0) / a.win.w, (q[1] - a.win.v0) / a.win.h];
    }, a1.id);
    assert.ok(await colourAt(corner) > 20, `${size}: the detail is seen inside the bubble`);
    await shot(d, `lens_open_${size}`);
    const own = (await byLetter('A')).strokes.length;
    await p.evaluate(() => window.vellum.setTool('erase'));
    await draw(d, [[0.48, 0.5], [0.52, 0.5]]);
    assert.strictEqual((await byLetter('A')).strokes.length, own, `${size}: a line hidden under the lens is not rubbed out`);
    await p.evaluate(() => window.vellum.setTool('hand'));
    await wait();
    const far0 = await p.evaluate((id) => {                       // the detail's own sheet out of sight, then well back from the section
      const v = window.vellum, q = v.state.sheets.find((s) => s.id === id), was = q.rect.x, z = v.state.view.z;
      q.rect = Object.assign({}, q.rect, { x: 90000 });
      const a = v.inUse(), mid = [a.rect.x + 320, a.rect.y + 240], to = z / 20;      // the bubble is now a few pixels across: not even its tag
      v.state.view = { z: to, x: mid[0] - window.innerWidth / to / 2, y: mid[1] - window.innerHeight / to / 2 };
      v.draw();
      return was;
    }, a1.id);
    await wait();
    assert.ok(await colourAt(corner) < 20, `${size}: and not when far out`);
    await p.evaluate(([id, x]) => { const q = window.vellum.state.sheets.find((s) => s.id === id); q.rect = Object.assign({}, q.rect, { x }); }, [a1.id, far0]);

    // a double tap inside the bubble opens the detail
    await p.evaluate((id) => window.vellum.state.sheets.find((s) => s.id === id) && window.vellum.draw(), a.id);
    await tool('lens');
    await p.evaluate(() => window.vellum.setTool('pencil'));
    await p.evaluate((id) => { window.vellum.state.active = id; }, a1.id);
    await tool('lens');
    await p.click('#cadBack button');
    await wait();
    await p.evaluate(() => window.vellum.setTool('hand'));
    const [middle] = await places(p, [[0.5, 0.47]]);
    await p.mouse.click(...middle);
    await p.mouse.click(...middle);
    await wait();
    assert.strictEqual(await p.evaluate(() => window.vellum.inUse().letter), 'A1', `${size}: a double tap opens it`);

    // the Lens tool on a linked bubble: open, stack, unlink
    await p.evaluate((id) => window.vellum.openSheet(id), a.id);
    await tool('lens');
    await click([0.52, 0.45]);
    assert.ok(await p.isVisible('#cadLens'), 'a linked bubble offers Open, Stack and Unlink');
    assert.strictEqual(await p.textContent('#cadName'), 'A1');
    assert.deepStrictEqual(await layout(p, '#cadBar'), [], `${size}: the bar's buttons`);
    await p.click('[data-lens="stack"]');
    await p.waitForTimeout(300);
    assert.deepStrictEqual(await p.evaluate(() => window.vellum.layers.raised() && window.vellum.state.sheets.filter((s) => window.vellum.layers.inStack(s)).map((s) => s.letter).sort()), ['A', 'A1'], 'the section and its detail stand up together');
    await shot(d, `lens_stack_${size}`);
    await p.evaluate(() => window.vellum.layers.flat());
    await p.waitForTimeout(400);

    // a detail drawn somewhere else is fitted into its bubble
    await p.evaluate(() => { window.vellum.addSheet(); });
    await wait();
    const far = await p.evaluate(() => window.vellum.inUse().letter);
    await tool('tri');
    await draw(d, [[0.05, 0.05], [0.2, 0.05]]);
    await p.evaluate((id) => window.vellum.openSheet(id), a.id);
    await tool('lens');
    await draw(d, [[0.2, 0.3], [0.26, 0.3]]);
    await wait();
    assert.ok(await p.isVisible('#cadLink'), 'a drag marks a new bubble');
    await p.selectOption('#cadSheet', await p.evaluate((l) => window.vellum.state.sheets.find((s) => s.letter === l).id, far));
    await p.click('[data-lens="link"]');
    await wait();
    assert.strictEqual((await byLetter(far)).rect.lenses[0].fit, true);
    await click([0.2, 0.3]);
    await p.click('[data-lens="unlink"]');
    await wait();
    assert.deepStrictEqual((await byLetter(far)).rect.lenses, []);

    // rescaled or given an origin, the bubble and its detail stay together
    lens = (await byLetter('A1')).rect.lenses[0];
    const wide = (await byLetter('A1')).strokes[0].pts[1][0] - (await byLetter('A1')).strokes[0].pts[0][0];
    await p.evaluate((id) => window.vellum.openSheet(id), a.id);
    await tool('scale');                                          // measure along the section's long line, then say it is twice that
    const ends = await p.evaluate(() => { const s = window.vellum.inUse(); return s.strokes[0].pts.map((q) => [(q[0] - s.win.u0) / s.win.w, (q[1] - s.win.v0) / s.win.h]); });
    await draw(d, ends);
    await wait();
    await p.click('#measureScale');
    const length = await p.evaluate(() => { const q = window.vellum.inUse().strokes[0].pts; return Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); });
    await p.fill('#scaleTo', String(Math.round(length * 2 * 8) / 8));
    await p.press('#scaleTo', 'Enter');
    await wait();
    a1 = await byLetter('A1');
    near(a1.rect.lenses[0].u, lens.u * 2, 0.2, 'the bubble is rescaled');
    near(a1.rect.lenses[0].rx, lens.rx * 2, 0.1);
    near(a1.strokes[0].pts[1][0] - a1.strokes[0].pts[0][0], wide * 2, 0.2, 'and the detail with it');
    a = await byLetter('A');
    const before = a1.rect.lenses[0], line = a.strokes[0].pts[0];
    await p.evaluate(() => window.vellum.define(window.vellum.inUse(), 'front', 'typed'));
    await wait();
    a = await byLetter('A');
    const du = a.strokes[0].pts[0][0] - line[0], dv = a.strokes[0].pts[0][1] - line[1];
    a1 = await byLetter('A1');
    near(a1.rect.lenses[0].u - before.u, du, 0.05, 'the bubble moves with the lines');
    near(a1.rect.lenses[0].v - before.v, dv, 0.05);
    near(a1.win.u0 + a1.win.w / 2, a1.rect.lenses[0].u, 0.05, 'and the detail\'s paper with it');

    // a detail laid on its section moves with it, once
    await p.evaluate(([top, on]) => { const v = window.vellum, get = (id) => v.state.sheets.find((s) => s.id === id); v.layOver(get(top), get(on)); }, [a1.id, a.id]);
    await wait();
    const laid = await byLetter('A1'), ground = (await byLetter('A')).strokes[0].pts[0];
    await p.evaluate((id) => { const v = window.vellum; v.openSheet(id); v.define(v.inUse(), 'top', 'typed'); }, a.id);
    await wait();
    const now = await byLetter('A1'), moved = (await byLetter('A')).strokes[0].pts[0];
    near(now.strokes[0].pts[0][1] - laid.strokes[0].pts[0][1], moved[1] - ground[1], 0.05, 'the laid detail moves as far as its section');
    near(now.rect.lenses[0].v - laid.rect.lenses[0].v, moved[1] - ground[1], 0.05);

    const fits = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(fits[0] <= fits[1]);
    assert.deepStrictEqual(d.errors, []);
    await d.context.close();
    ok(`a bubble, its detail, the stack and rescaling on a ${size}`);
  }
  // signed in on a second device, the detail has never been opened there: it is read, and found where it was drawn
  const shared = fakeDatabase(), first = await device(browser, ...SIZES.laptop, shared), p = first.page;
  await signIn(p);
  await p.waitForTimeout(600);
  await p.evaluate(() => window.vellum.pick('b2'));
  await draw(first, Array.from({ length: 25 }, (_, i) => [0.5 + 0.07 * Math.cos(i / 24 * 2 * Math.PI), 0.5 + 0.1 * Math.sin(i / 24 * 2 * Math.PI)]), 2);
  const bubble = await p.evaluate(() => { const v = window.vellum, s = v.inUse(); return { u: s.win.u0 + s.win.w * 0.5, v: s.win.v0 + s.win.h * 0.5, w: s.win.w }; });
  await p.evaluate(() => window.vellum.addSheet());                  // a small detail drawn at the bubble's inches, not linked yet
  await p.evaluate((b) => { const v = window.vellum, s = v.inUse(), side = b.w / 8; s.win = { u0: b.u - side / 2, v0: b.v - side / 2, w: side, h: side }; s.rect = Object.assign({}, s.rect, { hand: true, w: 440, h: 440 }); v.pick('b2'); v.fit([s]); }, bubble);
  await p.waitForTimeout(100);
  await draw(first, [[0.3, 0.3], [0.7, 0.7]]);
  await p.waitForTimeout(5000);                                      // saved three seconds after a pause
  const second = await device(browser, ...SIZES.laptop, shared), q = second.page;
  await signIn(q);
  await q.waitForFunction(() => window.vellum.state.sheets.filter((s) => s.letter).length === 2, null, { timeout: 8000 });
  await q.evaluate(() => { const v = window.vellum, a = v.state.sheets.find((s) => s.letter === 'A'); v.openSheet(a.id); v.pick('lens'); });
  await q.waitForTimeout(300);
  const [at] = await places(q, [[0.52, 0.45]]);
  await q.mouse.click(...at);
  await q.waitForFunction(() => /drawn here/.test(document.querySelector('#cadSheet').textContent), null, { timeout: 8000 });
  await q.click('[data-lens="link"]');
  await q.waitForTimeout(200);
  assert.strictEqual(await q.evaluate(() => window.vellum.state.sheets.find((s) => s.letter === 'B').rect.lenses[0].fit), false);
  assert.deepStrictEqual([first.errors, second.errors], [[], []]);
  await first.context.close();
  await second.context.close();
  ok('a detail not yet opened on a device is read, and found in its bubble');
  assert.deepStrictEqual(fake.problems.concat(shared.problems), []);
});
