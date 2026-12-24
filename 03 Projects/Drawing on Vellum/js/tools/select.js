/* Drawing on Vellum: picking. Select: touch a thing, or drag a box; then move it, or take a handle. Move: slides the table
   and the sheets, and moves what is picked and pictures. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), kit = V.kit, held = V.held;
  const near = (g, list) => V.select.at(list, g.raw, (g.touch ? 14 : 7) * g.px), itemsOf = (g) => g.app.doc.items(g.sheet.id);
  const pick = (app, sheet, items) => app.session.set({ sheet: sheet.id, items: items.map((it) => it.id) });
  const adding = (g) => g.shift || !!kit.style(g.app).adding;
  let last = { t: 0, id: null };

  function choose(g, it) {
    const { app, sheet } = g, had = app.picked().items, more = adding(g);
    if (!it) { if (!more) pick(app, sheet, []); return; }
    const some = V.select.withGroups(itemsOf(g), [it]);
    if (!more) pick(app, sheet, some);
    else pick(app, sheet, had.includes(it) ? had.filter((q) => !some.includes(q)) : had.concat(some));      // a second touch takes it off again
  }
  // A second touch soon after on the same words or dimension opens it.
  function tapped(g) {
    const it = near(g, itemsOf(g)), twice = it && it.id === last.id && g.time - last.t < 450;
    last = { t: g.time, id: it ? it.id : null };
    if (twice && ['text', 'dim'].includes(it.kind)) { pick(g.app, g.sheet, [it]); g.app.run('item.words'); } else choose(g, it);
  }
  held.tapped = tapped;

  function box(g) {                                  // blue takes what is inside, green all it touches
    const [a, b] = [g.from, g.at], touching = b[0] < a[0];
    kit.paint(g.app, 'tool', (c) => {
      c.fillStyle = touching ? 'rgba(31, 138, 76, .1)' : 'rgba(36, 86, 199, .1)'; c.strokeStyle = touching ? '#1f8a4c' : kit.BLUE; c.lineWidth = 1.5;
      if (touching) c.setLineDash([6, 4]);
      c.beginPath(); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.fill(); c.stroke();
    });
  }
  // The arrows move what is picked by a round length that shows: with Shift, ten times that.
  const STEPS = [1 / 64, 1 / 32, 1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 6, 12, 24], WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function nudge(app, e) {
    const way = WAY[e.key], { sheet, items } = app.picked();
    if (!way || !items.length || e.ctrlKey || e.metaKey || e.altKey) return false;
    const px = app.board.px(sheet), step = (STEPS.find((n) => n >= px) || 24) * (e.shiftKey ? 10 : 1), at = { du: way[0] * step, dv: way[1] * step };
    app.doc.change('Nudge', (tx) => { for (const it of items) tx.put('items', V.items.transform(it, at)); }, { join: `nudge:${items.map((i) => i.id).join()}` });
    return true;
  }

  V.tool({
    id: 'select', name: 'Select', icon: 'select', keys: ['V'], group: 'edit',
    help: 'Touch a thing to pick it. Drag a box to the right for all that is inside, to the left for all it touches. Then move, turn or stretch it.',
    down(g) {
      const { app, sheet } = g, list = itemsOf(g), it = adding(g) ? null : near(g, list), had = app.picked().items;
      if (!it) return;
      const on = had.some((q) => q.id === it.id);
      g.data.act = held.moving(app, sheet, on ? had : V.select.withGroups(list, [it]));
      if (!on) g.data.first = it;
    },
    move(g) {
      if (!g.moved) return;
      const { act, first } = g.data;
      if (!act) { box(g); return; }
      if (!g.data.on) { g.data.on = true; if (first) choose(g, first); act.down(g); }
      act.move(g);
    },
    up(g) {
      if (g.data.on) { g.data.act.up(g); return; }
      if (g.data.act) return;
      const { app, sheet } = g, list = itemsOf(g), some = V.select.withGroups(list, V.select.inBox(list, g.first, g.raw));
      kit.paint(app, 'tool', null);
      if (some.length) kit.used(app, 'select');
      pick(app, sheet, adding(g) ? app.picked().items.filter((q) => !some.includes(q)).concat(some) : some);
    },
    tap: tapped,
    cancel(g) { if (g.data.on) g.data.act.cancel(g); kit.paint(g.app, 'tool', null); },
    stop(app) { if (app.session.get().tool !== 'move') app.session.set({ items: [] }); },
    key: (app, e) => nudge(app, e),
    options: (app) => [{ kind: 'toggle', id: 'adding', name: 'Add to it', icon: 'plus', value: !!kit.style(app).adding, say: 'Each touch adds one more, or takes it off again.',
      set: (v) => kit.keep(app, { adding: v }) }].concat(kit.options(app, 'snap')),
  });
  V.tool({
    id: 'move', name: 'Move', icon: 'move', keys: ['M'], group: 'look', cursor: 'grab', on: 'any',
    help: 'Slides the table and the sheets. Touch a picture or a line on the sheet in use to pick it, then drag it. The space bar slides with any tool in hand.',
    tap(g) {
      if (!g.sheet || !V.sheets.isDrawing(g.sheet) || g.app.ui.phone() || g.app.session.get().sheet !== g.sheet.id || !near(g, itemsOf(g))) return false;
      tapped(g);
      return true;
    },
    key: (app, e) => nudge(app, e),
    stop(app) { if (app.session.get().tool !== 'select') app.session.set({ items: [] }); },
  });
})(window);
