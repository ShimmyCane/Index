// The CAD tools in the browser: select by tap and by box, move, turn, resize, copy, paste, group, delete, Undo and
// Redo, the colour pen, words, dimensions and hatches, on a phone, a tablet and a laptop.
// Run: node tests/smoke_cad.js <screenshot dir>
'use strict';
const assert = require('assert');
const { fakeDatabase, device, places, draw, show, inUse, take, redo, layout, run, SIZES, shooter, ok } = require('./page');

const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} is not ${b}`);

run(async (browser) => {
  const shot = shooter(process.argv[2]);
  const fake = fakeDatabase();
  const d = await device(browser, ...SIZES.laptop, fake), p = d.page;
  const lines = async () => (await inUse(p)).strokes;
  const tool = async (id) => { await p.evaluate((t) => window.vellum.pick(t), id); await p.waitForTimeout(50); };
  const picked = async () => { await p.waitForTimeout(40); return p.textContent('#cadName'); };
  const click = async (share) => { const [at] = await places(p, [share]); await p.mouse.click(...at); await p.waitForTimeout(40); };      // the bar is written with the next frame
  const press = async (sel) => { await p.click(sel); await p.waitForTimeout(40); };

  // ---------- select, move, copy, paste ----------
  await p.evaluate(() => window.vellum.pick('tri'));
  await draw(d, [[0.1, 0.2], [0.4, 0.2]]);
  await draw(d, [[0.1, 0.4], [0.4, 0.4]]);
  await show(p);
  assert.strictEqual((await lines()).length, 2);

  await take(p, 'select');
  assert.strictEqual(await p.evaluate(() => window.vellum.tool()), 'select', 'Select comes out of the toolchest');
  await click([0.25, 0.2]);
  assert.strictEqual(await picked(), '1 selected');
  assert.strictEqual((await lines()).length, 2, 'picking draws nothing');
  await click([0.25, 0.4]);
  assert.strictEqual(await picked(), '2 selected', 'a second tap adds');
  await click([0.25, 0.4]);
  assert.strictEqual(await picked(), '1 selected', 'and again takes it off');
  await click([0.8, 0.8]);
  assert.strictEqual(await picked(), 'Select', 'a tap on nothing lets go');

  await draw(d, [[0.6, 0.6], [0.3, 0.1]]);      // right to left: whatever it touches
  assert.strictEqual(await picked(), '2 selected', 'a box to the left takes what it touches');
  await click([0.8, 0.8]);
  await draw(d, [[0.3, 0.1], [0.6, 0.6]]);      // left to right: only what is inside
  assert.strictEqual(await picked(), 'Select', 'a box to the right takes only what is wholly inside');
  await draw(d, [[0.05, 0.1], [0.6, 0.6]]);
  assert.strictEqual(await picked(), '2 selected');
  await shot(d, 'cad_selected_laptop');

  const before = await lines();
  await draw(d, [[0.25, 0.3], [0.35, 0.3]]);    // inside the box, between the lines: move
  let now = await lines();
  assert.ok(now[0].pts[0][0] > before[0].pts[0][0] + 1 && Math.abs(now[0].pts[0][1] - before[0].pts[0][1]) < 0.5, 'dragged across');
  near(now[1].pts[0][0] - before[1].pts[0][0], now[0].pts[0][0] - before[0].pts[0][0], 0.01, 'both by the same');
  await press('#undoStroke');
  assert.deepStrictEqual((await lines()).map((s) => s.pts), before.map((s) => s.pts), 'Undo puts a move back');
  await redo(p);
  await p.waitForTimeout(80);
  assert.deepStrictEqual((await lines()).map((s) => s.pts), now.map((s) => s.pts), 'and Redo moves it again');

  await press('[data-cad="group"]');
  await click([0.8, 0.8]);
  await click([0.35, 0.2]);
  assert.strictEqual(await picked(), '2 selected', 'a group is picked whole');
  assert.strictEqual(await p.textContent('[data-cad="group"]'), 'Ungroup');

  await press('[data-cad="copy"]');
  await press('[data-cad="paste"]');
  now = await lines();
  assert.strictEqual(now.length, 4);
  assert.strictEqual(new Set(now.map((s) => s.id)).size, 4);
  assert.ok(now[2].g && now[2].g === now[3].g && now[2].g !== now[0].g, 'the copy is a group of its own');
  await press('[data-cad="delete"]');
  assert.strictEqual((await lines()).length, 2, 'Delete takes the copy away');
  await press('#undoStroke');
  assert.strictEqual((await lines()).length, 4, 'and Undo brings it back');
  await click([0.8, 0.8]);
  await draw(d, [[0.05, 0.05], [0.95, 0.95]]);
  await p.keyboard.press('Delete');
  assert.strictEqual((await lines()).length, 0, 'the Delete key');
  await press('#undoStroke');
  await p.keyboard.press('Control+c');
  await p.keyboard.press('Control+v');
  await p.waitForTimeout(60);
  assert.ok((await lines()).length > 4, 'Ctrl+C and Ctrl+V');
  await press('#undoStroke');

  // ---------- turn and resize by the handles ----------
  await p.keyboard.press('Escape');
  for (let i = 0; i < 3; i++) await press('#undoStroke');      // back to the two lines
  await p.evaluate(() => { const s = window.vellum.inUse(); s.strokes = s.strokes.slice(0, 1); window.vellum.draw(); });
  await show(p);
  await click(await p.evaluate(() => { const s = window.vellum.inUse(), q = s.strokes[0].pts; return [((q[0][0] + q[1][0]) / 2 - s.win.u0) / s.win.w, (q[0][1] - s.win.v0) / s.win.h]; }));
  assert.strictEqual(await picked(), '1 selected');
  const handles = () => p.evaluate(() => {
    const s = window.vellum.inUse(), r = window.vellum.screenRect(s), k = r.body.w / s.win.w, top = document.querySelector('#board').offsetTop;
    const b = window.VL.cad.bounds(s.strokes), X = (u) => r.body.x + (u - s.win.u0) * k, Y = (v) => r.body.y + (v - s.win.v0) * k + top;
    return { turn: [(X(b[0]) + X(b[2])) / 2, Y(b[1]) - 38], size: [X(b[2]) + 14, Y(b[3]) + 14], mid: [(X(b[0]) + X(b[2])) / 2, (Y(b[1]) + Y(b[3])) / 2] };
  });
  let h = await handles();
  await p.mouse.move(...h.turn); await p.mouse.down(); await p.mouse.move(h.mid[0] + 80, h.mid[1] + 2, { steps: 6 }); await p.mouse.up();
  let [a, b] = (await lines())[0].pts;
  near(a[0], b[0], 0.05, 'a quarter turn stands the line up');
  await press('#undoStroke');
  [a, b] = (await lines())[0].pts;
  near(a[1], b[1], 0.05, 'level again');
  const long = b[0] - a[0];
  h = await handles();
  await p.mouse.move(...h.size); await p.mouse.down(); await p.mouse.move(h.size[0] + 100, h.size[1] + 4, { steps: 6 }); await p.mouse.up();
  [a, b] = (await lines())[0].pts;
  assert.ok(b[0] - a[0] > long * 1.2, 'the square handle makes it bigger');
  await press('#undoStroke');

  // ---------- the colour pen and Style ----------
  await tool('cpen');
  assert.ok(await p.isVisible('#cadColours') && await p.isVisible('#cadWeights'));
  await press('[data-colour="blue"]');
  await press('[data-weight="w4"]');
  await draw(d, [[0.55, 0.15], [0.65, 0.25], [0.8, 0.15]]);
  now = await lines();
  assert.deepStrictEqual([now[1].tool, now[1].c, now[1].weight], ['cpen', 'blue', 'w4']);
  await tool('select');
  await click([0.65, 0.25]);
  await press('[data-cad="style"]');
  await press('[data-colour="green"]');
  assert.strictEqual((await lines())[1].c, 'green', 'Style changes what is picked');
  await press('#undoStroke');
  assert.strictEqual((await lines())[1].c, 'blue');
  assert.strictEqual(await p.evaluate(() => window.vellum.state && JSON.stringify(window.vellum.prefs.cad)), JSON.stringify({ c: 'blue', weight: 'w4', dim: 'ortho', pattern: 'wood1' }), 'recolouring a line leaves the pen as it was');

  // ---------- words ----------
  await tool('text');
  await draw(d, [[0.3, 0.55], [0.55, 0.7]]);
  assert.ok(await p.isVisible('#cadText'), 'a box for the words');
  await p.fill('#cadText', 'perch here');
  await p.keyboard.press('Enter');
  now = await lines();
  let note = now[now.length - 1];
  assert.deepStrictEqual([note.tool, note.text], ['note', 'perch here']);
  assert.ok(note.pts[1][0] > note.pts[0][0], 'the words are where the drag ended');
  await click(await p.evaluate(() => { const s = window.vellum.inUse(), n = s.strokes[s.strokes.length - 1]; return [(n.pts[1][0] + n.h - s.win.u0) / s.win.w, (n.pts[1][1] + n.h * 0.6 - s.win.v0) / s.win.h]; }));
  assert.strictEqual(await p.inputValue('#cadText'), 'perch here', 'a tap on words opens them');
  await p.fill('#cadText', 'perch there');
  await press('#cadWords button[type="submit"]');
  now = await lines();
  assert.strictEqual(now[now.length - 1].text, 'perch there');
  await draw(d, [[0.6, 0.55], [0.7, 0.62]]);
  await p.fill('#cadText', 'half typed');
  await tool('dim');                                              // another tool before OK: the words are kept
  assert.strictEqual((await lines()).pop().text, 'half typed');
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(80);
  assert.strictEqual((await lines()).pop().text, 'perch there', 'and Undo takes them back');
  await tool('text');
  now = await lines();

  // ---------- dimensions ----------
  const count = now.length;
  await tool('dim');
  await draw(d, [[0.1, 0.8], [0.4, 0.8]]);
  await click([0.25, 0.9]);
  now = await lines();
  let dim = now[now.length - 1];
  assert.strictEqual(now.length, count + 1);
  assert.deepStrictEqual([dim.tool, dim.mode, dim.orient], ['dim', 'ortho', 'h']);
  await press('[data-mode="angular"]');
  for (const at of [[0.6, 0.9], [0.8, 0.9], [0.7, 0.7], [0.72, 0.84]]) await click(at);
  now = await lines();
  assert.deepStrictEqual([now[now.length - 1].mode, now[now.length - 1].pts.length], ['angular', 4]);
  await press('[data-mode="aligned"]');
  await click([0.45, 0.45]); await click([0.55, 0.55]); await click([0.55, 0.45]);
  now = await lines();
  assert.strictEqual(now[now.length - 1].mode, 'aligned');

  // ---------- hatches ----------
  await tool('hatch');
  await p.selectOption('#cadPattern', 'cmu');
  await draw(d, [[0.82, 0.3], [0.95, 0.3], [0.95, 0.5], [0.82, 0.5], [0.82, 0.31]]);
  now = await lines();
  assert.deepStrictEqual([now[now.length - 1].tool, now[now.length - 1].pattern], ['hatch', 'cmu']);
  await tool('tri');
  for (const [from, to] of [[[0.55, 0.55], [0.75, 0.55]], [[0.75, 0.55], [0.75, 0.68]], [[0.75, 0.68], [0.55, 0.68]], [[0.55, 0.68], [0.55, 0.55]]]) await draw(d, [from, to]);
  await tool('hatch');
  await p.selectOption('#cadPattern', 'brick');
  await click([0.65, 0.62]);
  now = await lines();
  assert.deepStrictEqual([now[now.length - 1].tool, now[now.length - 1].pattern, now[now.length - 1].bare], ['hatch', 'brick', true], 'inside closed lines');
  const total = now.length;
  await click([0.3, 0.3]);
  assert.strictEqual((await lines()).length, total, 'an open area is left alone');
  await show(p);
  await shot(d, 'cad_drawing_laptop');

  // ---------- the eraser, the AI and the tests ----------
  await p.evaluate(() => window.vellum.setTool('erase'));
  await click(await p.evaluate(() => { const s = window.vellum.inUse(), n = s.strokes.find((q) => q.tool === 'note'); return [(n.pts[1][0] + n.h - s.win.u0) / s.win.w, (n.pts[1][1] + n.h * 0.6 - s.win.v0) / s.win.h]; }));
  assert.ok(!(await lines()).some((s) => s.tool === 'note'), 'the eraser takes words by touching them');
  await press('#undoStroke');
  assert.ok((await lines()).some((s) => s.tool === 'note'), 'Undo brings them back');
  const sent = await p.evaluate(() => window.vellum.packageOf(window.vellum.inUse()));
  assert.ok(sent.strokes.every((s) => s.shape !== undefined) && sent.strokes.length === (await lines()).filter((s) => !['note', 'dim', 'hatch', 'scale'].includes(s.tool)).length, 'only lines are read as lines');
  assert.deepStrictEqual([...new Set(sent.annotations.map((x) => x.kind))].sort(), ['dimension', 'hatch', 'text']);
  ok('select, edit, colours, words, dimensions, hatches and Undo on a laptop');

  // ---------- the toolchest and my own buttons ----------
  await p.evaluate(() => window.vellum.chest.open('CAD'));
  for (const id of ['select', 'cpen', 'text', 'dim', 'hatch']) assert.ok(await p.isVisible(`[data-pick="${id}"]`), `${id} is in the CAD drawer`);
  await shot(d, 'cad_drawer_laptop');
  await p.evaluate(() => window.vellum.chest.show(false));
  await d.context.close();

  // ---------- fingers, on a phone and a tablet ----------
  for (const size of ['phone', 'tablet']) {
    const t = await device(browser, ...SIZES[size], fake), q = t.page;
    await q.evaluate(() => window.vellum.pick('tri'));
    await draw(t, [[0.2, 0.3], [0.7, 0.3]]);
    await show(q);
    await q.evaluate(() => window.vellum.pick('select'));
    const [at] = await places(q, [[0.45, 0.3]]);
    await q.touchscreen.tap(...at);
    await q.waitForTimeout(80);
    assert.strictEqual(await q.textContent('#cadName'), '1 selected', `${size}: a finger tap picks`);
    const drag = async (from, to) => {
      await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1] }] });
      for (let i = 1; i <= 6; i++) await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + (to[0] - from[0]) * i / 6, y: from[1] + (to[1] - from[1]) * i / 6 }] });
      await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await q.waitForTimeout(80);
    };
    const was = (await inUse(q)).strokes[0].pts[0];
    await drag(at, [at[0], at[1] + 40]);
    assert.ok((await inUse(q)).strokes[0].pts[0][1] > was[1], `${size}: a finger drags what is picked`);
    assert.deepStrictEqual(await layout(q, '#cadBar'), [], `${size}: the bar's buttons`);
    await shot(t, `cad_selected_${size}`);
    await q.click('[data-cad="style"]');
    assert.deepStrictEqual(await layout(q, '#cadBar'), [], `${size}: the bar's buttons`);
    await q.evaluate(() => window.vellum.pick('dim'));
    assert.deepStrictEqual(await layout(q, '#cadBar'), [], `${size}: the bar's buttons`);
    const [from, to, line] = await places(q, [[0.2, 0.5], [0.7, 0.5], [0.45, 0.65]]);
    for (const s of [from, to, line]) { await q.touchscreen.tap(...s); await q.waitForTimeout(60); }
    assert.strictEqual((await inUse(q)).strokes.filter((s) => s.tool === 'dim').length, 1, `${size}: three taps make a dimension`);
    await q.evaluate(() => window.vellum.pick('cpen'));
    assert.deepStrictEqual(await layout(q, '#cadBar'), [], `${size}: the bar's buttons`);
    await shot(t, `cad_pen_${size}`);
    const wide = await q.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(wide[0] <= wide[1], `${size}: nothing runs off the side`);
    await q.click('#cadDone');
    await q.waitForTimeout(60);
    assert.ok(await q.isHidden('#cadBar'), 'Done puts the bar away');
    assert.deepStrictEqual(t.errors, []);
    await t.context.close();
    ok(`a finger on a ${size}`);
  }
  assert.deepStrictEqual(d.errors, []);
  assert.deepStrictEqual(fake.problems, []);
});
