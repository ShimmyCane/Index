// The table: draw, slide, pinch, carry, stretch, fold, come close, full screen, reload. Run: node tests/smoke_board.js [screenshot dir]
const assert = require('assert');
const P = require('./page.js');
const near = (a, b, e = 1.5) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const wait = (d, ms) => d.page.waitForTimeout(ms || 380);
const sheets = (d) => d.app(() => JSON.parse(JSON.stringify(window.vellum.doc.shown())));
const count = (d, id) => d.app((q) => window.vellum.doc.items(q).length, id);
const camera = (d) => d.app(() => Object.assign({}, window.vellum.board.camera()));
const frame = (d, id) => d.app((q) => { const a = window.vellum, f = a.board.frame(a.doc.sheet(q)), b = a.board.el.getBoundingClientRect(); return { x: f.x + b.left, y: f.y + b.top, w: f.w, h: f.h, bar: f.bar }; }, id);
const tool = (d, id) => d.app((q) => window.vellum.session.set({ tool: q }), id);
async function fingers(d, steps) {                 // steps: lists of [x, y] for each finger, from down to up
  const cdp = d.cdp || (d.cdp = await d.context.newCDPSession(d.page)), pts = (l) => l.map(([x, y], id) => ({ x, y, id, radiusX: 10, radiusY: 10, force: 0.5 }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(steps[0].slice(0, 1)) });
  if (steps[0].length > 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(steps[0]) });
  for (const s of steps.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(s) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

P.run('board', async ({ open, shot, sizes }) => {
  for (const size of Object.keys(sizes)) {
    const d = await open({ size, scale: size === 'pc' ? 1 : 2 }), phone = size === 'phone', list = await sheets(d), a = list.find((s) => s.number === 'A'), b = list.find((s) => s.number === 'B');
    await d.app(() => window.vellum.ui.keep('finger', false));
    await wait(d, 900);
    await shot(d, `${size}_1_table`);
    await d.app((id) => window.vellum.board.choose(window.vellum.doc.sheet(id)), a.id);
    await d.app((id) => { const v = window.vellum; v.board.fit([v.doc.sheet(id)]); }, a.id);
    await wait(d);

    // a finger slides the table, and never draws by itself
    if (!phone) await tool(d, 'pencil');
    let c = await camera(d), n = await count(d, a.id), f = await frame(d, a.id), mid = [f.x + f.w / 2, f.y + f.h / 2];
    await fingers(d, [[mid], [[mid[0] + 20, mid[1] + 30]], [[mid[0] + 40, mid[1] + 60]]]);
    let z = await camera(d);
    near((c.x - z.x) * c.zoom, 40 - 20, 21); assert.ok(z.y < c.y, `the table went with the finger (${size}: ${c.y} to ${z.y})`);
    assert.strictEqual(await count(d, a.id), n);
    // two fingers zoom about their middle
    c = await camera(d);
    await fingers(d, [[[mid[0] - 40, mid[1]], [mid[0] + 40, mid[1]]], [[mid[0] - 60, mid[1]], [mid[0] + 60, mid[1]]], [[mid[0] - 80, mid[1]], [mid[0] + 80, mid[1]]]]);
    z = await camera(d);
    near(z.zoom / c.zoom, 2, 0.02);
    await d.app(() => window.vellum.run('look.fit'));
    await wait(d, 700);

    if (!phone) {
      // the Pencil draws: one line, one step of Undo, and it shows
      await d.app((id) => { const v = window.vellum; v.board.fit([v.doc.sheet(id)]); }, a.id);
      await wait(d);
      await d.draw(a.id, [[-15, -20], [-5, -20], [5, -20]], { kind: 'pen' });
      assert.strictEqual(await count(d, a.id), n + 1, 'one line');
      await wait(d, 100);
      const dark = await d.app((id) => { const v = window.vellum, s = v.doc.sheet(id), p = v.board.toScreen(s, -8, -20), k = devicePixelRatio, q = v.board.el.querySelector('canvas').getContext('2d').getImageData(Math.round(p[0] * k) - 6, Math.round(p[1] * k) - 6, 12, 12).data; let least = 765; for (let i = 0; i < q.length; i += 4) least = Math.min(least, q[i] + q[i + 1] + q[i + 2]); return least; }, a.id);
      assert.ok(dark < 420, `the line shows (${dark})`);
      await shot(d, `${size}_2_drawn`);
      await d.app(() => { const v = window.vellum; v.run('app.undo'); });
      assert.strictEqual(await count(d, a.id), n, 'one step of Undo');

      // with finger drawing on, a line half made is put down when a second finger lands
      const e = await open({ size }), own = await e.app((n) => window.vellum.doc.sheets().find((s) => s.number === n).id, a.number), fresh = await count(e, own);
      await e.app((id) => { const v = window.vellum; v.ui.keep('finger', true); v.session.set({ tool: 'pencil' }); v.board.choose(v.doc.sheet(id)); v.board.fit([v.doc.sheet(id)]); }, own);
      await wait(e);
      const [p, q] = await e.at(own, [[-10, -20], [4, -20]]);
      await fingers(e, [[p], [[p[0] + 15, p[1]]], [q]]);
      assert.strictEqual(await count(e, own), fresh + 1, 'a finger draws');
      await e.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1], id: 0 }] });
      await e.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p[0] + 40, y: p[1], id: 0 }] });
      await e.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0] + 40, y: p[1], id: 0 }, { x: q[0], y: q[1], id: 1 }] });
      await e.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p[0], y: p[1], id: 0 }, { x: q[0] + 40, y: q[1], id: 1 }] });
      await e.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      assert.strictEqual(await count(e, own), fresh + 1, 'the half made line is gone');
      await e.done();

      // carrying by the bar takes the sheet, not the table
      await d.app(() => window.vellum.board.fit(null));
      await wait(d);
      c = await camera(d); f = await frame(d, b.id);
      await d.page.mouse.move(f.x + f.w * 0.5, f.y + f.bar / 2);
      await d.page.mouse.down(); await d.page.mouse.move(f.x + f.w * 0.5 + 60, f.y + f.bar / 2 + 40, { steps: 6 });
      await shot(d, `${size}_3_carried`);
      await d.page.mouse.up();
      const moved = (await sheets(d)).find((s) => s.id === b.id);
      near((moved.x - b.x) * c.zoom, 60, 8); near((moved.y - b.y) * c.zoom, 40, 8);
      assert.deepStrictEqual(await camera(d), c);
      assert.strictEqual(await d.app(() => window.vellum.session.get().sheet), b.id, 'the one taken up is in use');
      // stretching by a corner keeps the scale
      await d.app((id) => { const v = window.vellum; v.board.fit([v.doc.sheet(id)]); v.board.zoomBy(0.8); }, b.id);
      await wait(d);
      f = await frame(d, b.id);
      await d.page.mouse.move(f.x + f.w + 6, f.y + f.h + 6); await d.page.mouse.down(); await d.page.mouse.move(f.x + f.w + 56, f.y + f.h + 36, { steps: 5 }); await d.page.mouse.up();
      const wide = (await sheets(d)).find((s) => s.id === b.id);
      assert.ok(wide.w > b.w && wide.h > b.h, 'wider and higher');
      near(wide.window.w / wide.w, moved.window.w / moved.w, 1e-6);
      // the arrow folds it
      f = await frame(d, b.id);
      await d.page.mouse.click(f.x + f.w - 8, f.y + f.bar / 2);
      assert.strictEqual((await sheets(d)).find((s) => s.id === b.id).folded, true);
      await d.app(() => window.vellum.run('sheet.fold'));
      // sliding the drawing in its frame: the sheet and the table stay
      const [s0, c0] = [(await sheets(d)).find((s) => s.id === b.id), await camera(d)];
      await d.app(() => window.vellum.run('look.window'));
      f = await frame(d, b.id);
      await d.page.mouse.move(f.x + f.w / 2, f.y + f.h / 2); await d.page.mouse.down(); await d.page.mouse.move(f.x + f.w / 2 + 50, f.y + f.h / 2, { steps: 5 }); await d.page.mouse.up();
      const s1 = (await sheets(d)).find((s) => s.id === b.id);
      assert.ok(s1.window.u0 < s0.window.u0 && s1.x === s0.x && s1.window.w === s0.window.w);
      assert.deepStrictEqual(await camera(d), c0);
      await d.page.keyboard.press('Escape');
      assert.strictEqual(await d.app(() => window.vellum.session.get().mode), null);
      // wheel zooms about the pointer
      c = await camera(d);
      await d.page.mouse.move(400, 500); await d.page.mouse.wheel(0, -240);
      await wait(d);
      assert.ok((await camera(d)).zoom > c.zoom * 1.15, 'the wheel comes closer');
    }

    // a second tap comes close; full screen and back again to the same place
    await d.app(() => window.vellum.board.fit(null));
    await wait(d);
    f = await frame(d, a.id);
    const at = [f.x + f.w * 0.3, f.y + f.bar + (f.h - f.bar) * 0.3];
    if (!phone) await tool(d, null);
    await d.page.touchscreen.tap(...at); await d.page.touchscreen.tap(...at);
    await wait(d, 500);
    const close = await frame(d, a.id);
    assert.ok(close.w > f.w * 1.2, `came close: ${f.w} to ${close.w}`);
    c = await camera(d);
    await d.app(() => window.vellum.run('look.full'));
    await wait(d);
    await shot(d, `${size}_4_full`);
    assert.strictEqual(await d.app(() => window.vellum.session.get().full), a.id);
    await d.app(() => window.vellum.run('look.full'));
    await wait(d);
    z = await camera(d);
    near(z.x, c.x, 0.5); near(z.zoom, c.zoom, 0.001);

    // the place is remembered
    await wait(d, 1500);
    await d.page.reload(); await d.ready();
    await wait(d, 300);
    z = await camera(d);
    near(z.x, c.x, 1); near(z.zoom, c.zoom, 0.001);
    await d.done();
  }
});
