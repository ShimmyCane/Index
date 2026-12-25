/* Drawing on Vellum: a line across a plan makes a section. The line and its section sheet follow each other: move or turn
   round the line and the section is cut there; move the cut on the section and the line moves. Also where the model is cut
   on any sheet that shows it, and how deep it is seen. The line is an item (cutline) that keeps the id of its sheet. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit, S = V.sheets, quiet = { undo: false };
  const isPlan = (s) => !!s && S.kindOf(s).view === 'top' && S.isDrawing(s), ground = (s) => !!s && ['front', 'side'].includes(S.kindOf(s).view);
  // The line on the plan, up the page, as the model has it: x right, y up the plan.
  const cutOf = (it) => ({ a: [G.r4(it.a[0]), G.r4(-it.a[1])], b: [G.r4(it.b[0]), G.r4(-it.b[1])] });
  const sameLine = (p, q) => !!p && !!q && G.dist(p.a, q.a) + G.dist(p.b, q.b) < 1e-3;
  const lineFor = (app, s) => app.doc.all('items').find((it) => it.kind === 'cutline' && it.section === s.id) || null;
  const sheetOf = (app, it) => { const s = it.section && app.doc.sheet(it.section); return s && !s.deleted ? s : null; };
  const pickedLine = (app) => { const p = app.picked().items; return p.length === 1 && p[0].kind === 'cutline' ? p[0] : null; };

  // ---------- made from a line ------------------------------------------------------------------------------
  function sectionSheet(app, plan, it) {
    const all = app.doc.sheets(), number = V.numbers.next(all.map((s) => s.number)), cut = Object.assign({ line: cutOf(it) }, it.flip && { flip: true });
    const spot = S.freeSpot(app.doc.shown(), { x: plan.x + S.size(plan).w + 40, y: plan.y }),
      s = S.make(Object.assign({ id: V.uid('s'), kind: 'section', name: 'Section', number, model: true, cut, z: S.topZ(all) + 1 }, spot));
    s.window = V.views.windowFor(app.model(plan.version).model, s);
    if (plan.version !== undefined) s.version = plan.version;
    return s;
  }
  function make(app, plan, it, had) {
    const s = sectionSheet(app, plan, it);
    const list = app.doc.change('Draw a section', (tx) => {
      tx.put('sheets', s);
      const line = Object.assign({}, it, { section: s.id, label: s.number });
      if (had) return [tx.put('items', line)];
      const top = tx.items(plan.id).reduce((z, q) => Math.max(z, q.z || 0), 0);
      return [tx.put('items', Object.assign({ id: V.uid('i'), sheet: plan.id, z: top + 1 }, line))];
    });
    kit.used(app, 'cutline');
    app.board.fit([plan, s], { ease: true });
    const built = app.model(plan.version).model.parts.length;
    app.toast(built ? `Section ${s.number} is beside the plan. Move the line and it follows.`
      : `Section ${s.number} is beside the plan. It shows the model once something is built.`);
    return list;
  }
  const flipFor = (a, b, p) => (p ? G.cross(G.sub(b, a), G.sub(p, a)) > 0 : false);      // the right of a to b, with v down
  kit.points({
    id: 'cutline', name: 'Section line', short: 'Section', icon: 'section', keys: ['X'], need: () => 3, free: 2, group: 'draft',
    help: 'Draw a line across a plan, then tap the side it should look to. A section sheet is made, and stays tied to the line.',
    make(p, app, s) {
      if (p.length < 2 || G.dist(p[0], p[1]) < 1e-3) return null;
      return Object.assign({ kind: 'cutline', a: G.round(p[0]), b: G.round(p[1]), h: kit.textHeight(s), color: 'black' }, flipFor(p[0], p[1], p[2]) && { flip: true });
    },
    says: (p) => (p.length > 2 ? 'Tap the side to look to' : p.length > 1 ? V.units.format(G.dist(p[0], p[1])) : ''),
    done(app, sheet, it) {
      if (isPlan(sheet)) return make(app, sheet, it);
      app.toast('A section is cut through a plan. This sheet is not one, so the line stays as a mark.');
      return kit.put(app, sheet, 'Add a section line', [it], 'cutline');
    },
    options: (app) => kit.options(app, 'snap', 'ortho'),
  });

  // ---------- the line and the sheet follow each other ------------------------------------------------------------
  // After any change here (also Undo): the one that changed is followed; if both did, the line leads.
  function follow(app, e) {
    if (e.source === 'remote' || e.name === 'Follow the section line') return;
    const lines = new Map(), sheets = new Map();
    for (const c of e.changes) {
      if (c.table === 'items' && c.after && c.after.kind === 'cutline' && c.after.section && !c.after.deleted) lines.set(c.after.section, c.after);
      if (c.table === 'sheets' && c.after && !c.after.deleted && (c.after.kind === 'section' || (c.before && c.before.number !== c.after.number))) sheets.set(c.id, c.after);
    }
    const todo = [];
    for (const [id, it] of lines) {
      const s = app.doc.sheet(id);
      if (!s) continue;
      const line = cutOf(it), cut = s.cut || {};
      if (!sameLine(cut.line, line) || !!cut.flip !== !!it.flip) todo.push(['sheets', id, { cut: Object.assign({}, cut, { line, flip: it.flip ? true : undefined }) }]);
      if (it.label !== (s.number || undefined)) todo.push(['items', it.id, { label: s.number || null }]);
    }
    for (const [id, s] of sheets) {
      const it = lines.has(id) ? null : lineFor(app, s), cut = s.cut || {};
      if (!it || !cut.line) continue;
      const f = {};
      if (!sameLine(cut.line, cutOf(it))) { f.a = [cut.line.a[0], G.r4(-cut.line.a[1])]; f.b = [cut.line.b[0], G.r4(-cut.line.b[1])]; }
      if (!!cut.flip !== !!it.flip) f.flip = cut.flip ? true : null;
      if (it.label !== (s.number || undefined)) f.label = s.number || null;
      if (Object.keys(f).length) todo.push(['items', it.id, f]);
    }
    if (todo.length) app.doc.change('Follow the section line', (tx) => { for (const t of todo) tx.patch(...t); }, quiet);
  }

  // ---------- the cut of the sheet in use ------------------------------------------------------------------------------
  const shows = (s) => !!s && (s.kind === 'view' || (s.model && !!S.kindOf(s).view)) && !s.set,
    cutting = (app, name, f) => { const s = app.sheet();
    app.doc.change(name, (tx) => tx.patch('sheets', s.id, { cut: clean(Object.assign({}, s.cut, f)) }), { join: `${name}:${s.id}` }); };
  const clean = (cut) => { const out = Object.fromEntries(Object.entries(cut).filter(([, v]) => v !== null && v !== undefined && v !== false));
    return Object.keys(out).length ? out : null; };
  // Where a drawn section stands: how far its line is from 0,0, square to it.
  const normal = (l) => { const d = G.unit(G.sub(l.b, l.a)); return [-d[1], d[0]]; }, standing = (l) => G.r4(G.dot(l.a, normal(l)));
  function moveLine(app, to) {
    const { line } = app.sheet().cut, d = G.mul(normal(line), to - standing(line));
    cutting(app, 'Move the section', { line: { a: G.round(G.add(line.a, d)), b: G.round(G.add(line.b, d)) } });
  }
  const C = (id, name, icon, help, more) => V.command(Object.assign({ id: `section.${id}`, name, icon, help, group: 'model', on: ['sheet', 'view'] }, more));
  C('height', 'Height of the cut', 'cut', 'How high above the ground a plan is cut, or a 3-D view is opened. Clear it to see everything.', {
    short: 'Cut', rank: 60, when: (app) => { const s = app.sheet(); return shows(s) && !ground(s); },
    options: (app) => { const cut = app.sheet().cut || {};
      return [{ kind: 'length', id: 'cutat', name: 'Cut at', none: true, hint: 'No cut', value: cut.at, set: (at) => cutting(app, 'Cut the model', { at }) }]; },
  });
  C('position', 'Where it is cut', 'cut', 'Where the section or elevation is cut, in plan. Clear it to see an elevation from outside.', {
    short: 'Cut', rank: 60, when: (app) => { const s = app.sheet(); return shows(s) && ground(s); },
    options: (app) => {
      const cut = app.sheet().cut || {};
      return [cut.line ? { kind: 'length', id: 'cutat', name: 'Cut at', value: standing(cut.line), say: 'Measured across the section line, from the middle of the plan.',
        set: (n) => moveLine(app, n) }
        : { kind: 'length', id: 'cutat', name: 'Cut at', none: true, hint: 'No cut', value: cut.at, set: (at) => cutting(app, 'Cut the model', { at }) }];
    },
  });
  C('depth', 'How deep it is seen', 'section', 'How far past the cut things still show. Clear it to see all the way through.', {
    short: 'Depth', rank: 61, when: (app) => shows(app.sheet()) && app.sheet().kind !== 'view',
    options: (app) => [{ kind: 'length', id: 'depth', name: 'Depth', none: true, hint: 'All of it', value: (app.sheet().cut || {}).depth,
      set: (n) => cutting(app, 'See less deep', { depth: n > 0 ? n : null }) }],
  });
  C('flip', 'Look the other way', 'swap', 'Turns the section or elevation round, to look at the other side.', {
    short: 'Other way', rank: 62, on: ['sheet', 'items'], when: (app) => (app.picked().items.length ? !!pickedLine(app) : shows(app.sheet()) && ground(app.sheet())),
    run(app) { const it = pickedLine(app); if (it) kit.change(app, 'Look the other way', [it], { flip: it.flip ? null : true });
      else cutting(app, 'Look the other way', { flip: !(app.sheet().cut || {}).flip }); },
  });
  const goTo = (app, s, items) => { app.board.choose(s); if (items) app.session.set({ tool: 'select' }); app.session.set({ sheet: s.id, items: items || [] });
    app.board.fit([s], { ease: true }); };
  C('open', 'Go to its section', 'section', 'Goes to the sheet this line cuts.',
    { short: 'Section', rank: 6, on: ['items'], when: (app) => { const it = pickedLine(app); return !!it && !!sheetOf(app, it); },
    run(app) { const s = sheetOf(app, pickedLine(app));
      if (s.archived || s.folded) app.doc.change('Bring back the section', (tx) => tx.patch('sheets', s.id, { archived: null, folded: false }), quiet);
      goTo(app, app.doc.sheet(s.id)); } });
  C('make', 'Make its section', 'section', 'Makes a section sheet for this line.',
    { short: 'Section', rank: 6, on: ['items'], when: (app) => { const it = pickedLine(app); return !!it && !sheetOf(app, it) && isPlan(app.sheet()); },
    run: (app) => make(app, app.sheet(), pickedLine(app), true) });
  C('line', 'Go to its line', 'plan', 'Goes to the plan, to the line this section is cut along.',
    { short: 'Plan', rank: 63, on: ['sheet'], when: (app) => { const s = app.sheet(); return !!s && s.kind === 'section' && !!lineFor(app, s); },
    run(app) { const it = lineFor(app, app.sheet()); goTo(app, app.doc.sheet(it.sheet), [it.id]); } });

  V.feature({ id: 'sections', start(app) { app.doc.on('change', (e) => follow(app, e)); } });
})(window);
