/* Drawing on Vellum: what draws a line by hand: the red pencil, three pencils, two pens, a grey marker, a pen with a
   colour, and shading on the back of the sheet. Shift, or holding still at the end, makes the line straight. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit;
  const STILL = 600;                                 // ms held still at the end of a line to make it straight
  let pen = 'pencil', timer = 0;                     // the last one used
  const LIST = [
    // tool, what is saved in the line, icon, key, words
    ['pencil', 'red', 'Red pencil', 'Pencil', 'pencil', ['D'], 'For the first idea. Press harder for a darker line. Hold still at the end of a line to make it straight.'],
    ['hb', 'hb', 'HB pencil', 'HB', 'pencil', [], 'Ordinary grey pencil. Press harder for a darker line.'],
    ['h2', 'h2', '2H pencil', '2H', 'pencil', [], 'Hard and light, for guide lines and setting out.'],
    ['b2', 'b2', '2B pencil', '2B', 'pencil', [], 'Soft and dark, for the lines that count.'],
    ['fine', 'fine', 'Pen 0.25', '0.25', 'pen', [], 'A thin black pen. Its line is the same however hard you press.'],
    ['bold', 'bold', 'Pen 0.70', '0.70', 'pen', [], 'A thick black pen, for what is cut through.'],
    ['marker', 'marker', 'Grey marker', 'Marker', 'marker', [], 'A wide see-through grey, for shade and for filling in.'],
    ['cpen', 'cpen', 'Colour pen', 'Colour', 'colour', [], 'A pen in the colour and weight you choose.'],
  ];
  const CHOICES = LIST.map(([id, , name, , icon]) => ({ id, name, icon }));
  const swap = (app, id) => { if (id !== app.session.get().tool) app.run(`tool:${id}`); };

  const lineOf = (g, more) => Object.assign({ id: 'draft', kind: 'ink', sheet: g.sheet.id, pts: g.points }, g.data.look, more);
  const ends = (g) => { const a = g.points[0].slice(0, 2); return [a.concat(0.5), G.straight(a, g.raw).slice(0, 2).concat(0.5)]; };
  // Is the line so far near enough to straight for "hold still" to mean it?
  const nearly = (pts) => { const a = pts[0], b = pts[pts.length - 1], l = G.dist(a, b); return l > 0 && pts.every((p) => G.toSegment(p, a, b) < l * 0.12); };
  function show(g) { kit.draft(g, [lineOf(g, g.data.straight ? { pts: ends(g) } : null)]); }
  function wait(g) {
    clearTimeout(timer);
    g.data.at = g.at;
    if (g.data.guide || g.data.back || g.data.straight) return;
    timer = setTimeout(() => { if (Math.hypot(g.at[0] - g.from[0], g.at[1] - g.from[1]) > 40 && nearly(g.points)) { g.data.straight = true; show(g); } }, STILL);
  }
  function guided(g) {                               // along the edge of a triangle or a curve, if the line began at one
    if (!V.plates || !g.sheet) return;
    if (g.points.length === 1) g.data.guide = V.plates.edge(g);
    if (g.data.guide) { const p = g.points[g.points.length - 1], q = V.plates.along(g.data.guide, p); g.points[g.points.length - 1] = q.concat(p[2]); }
  }
  const drawing = (o) => ({
    down(g) { g.data.look = o.look(g.app, g.sheet); g.data.back = o.back; guided(g); show(g); wait(g); },
    move(g) {
      if (g.data.guide) for (let i = g.data.done || 0; i < g.points.length; i++) g.points[i] = V.plates.along(g.data.guide, g.points[i]).concat(g.points[i][2]);
      g.data.done = g.points.length;
      if (g.shift && !g.data.back) g.data.straight = true;
      show(g);
      if (!g.data.at || Math.hypot(g.at[0] - g.data.at[0], g.at[1] - g.data.at[1]) > 5) wait(g);
    },
    up(g) {
      clearTimeout(timer);
      const drawn = g.data.straight ? ends(g) : G.thin(g.points, g.px * 0.35), pts = o.back ? drawn.map((p) => V.back.front(g.sheet, p)) : drawn, id = V.uid('i');
      const fine = Math.max(0, Math.ceil(-Math.log10(g.px / 20))), r = (n) => Number(n.toFixed(Math.min(6, fine)));
      kit.put(g.app, g.sheet, o.said, [lineOf(g, { id, pts: pts.map((p) => [r(p[0]), r(p[1]), p[2]]), at: Date.now() })], o.id);
      kit.draft(g, null);
    },
    cancel(g) { clearTimeout(timer); kit.draft(g, null); },
    stop() { clearTimeout(timer); },
  });

  for (const [id, ink, name, short, icon, keys, help] of LIST) {
    const own = id === 'cpen', look = (app) => Object.assign({ pen: ink }, own && { color: kit.style(app).color, weight: kit.style(app).weight });
    V.tool(Object.assign({
      id, name, short, icon, keys, help, group: 'draw', start() { pen = id; },
      options: (app) => [{ kind: 'choice', id: 'pen', name: 'Pen', value: id, choices: CHOICES, set: (v) => swap(app, v) }].concat(own ? kit.options(app, 'color', 'weight') : []),
    }, drawing({ id, look, said: 'Draw a line' })));
  }
  kit.pen = () => pen;

  // ---------- the sheet that is seen from the back, if one is (features/stacks.js turns it) ----------------------------
  let turned = null;
  V.back = {
    now: () => turned, on: (id) => !!id && turned === id, turn(id) { turned = id || null; },
    // a point seen on the back, as it lies on the front
    front: (s, p) => (turned === s.id ? [2 * s.window.u0 + s.window.w - p[0], p[1]].concat(p.slice(2)) : p),
  };

  // ---------- shading on the back: soft colour that shows through the sheet ------------------------------------------
  const WIDE = [['0.02', 'Narrow'], ['0.045', 'Wide'], ['0.09', 'Broad']].map(([id, name]) => ({ id, name }));
  const SHADE = { graphite: 'Graphite', brick: 'Brick', ochre: 'Ochre', leaf: 'Leaf', sky: 'Sky', rose: 'Rose' };
  V.tool(Object.assign({
    id: 'shade', name: 'Shade the back', short: 'Shade', icon: 'marker', group: 'draw', keys: [],
    help: 'Soft colour on the back of the sheet, as on real vellum: it shows through, and never covers your lines.',
    options: (app) => { const s = kit.style(app); return [
      { kind: 'colour', id: 'shade', name: 'Colour', value: s.shade || 'graphite', choices: Object.entries(SHADE).map(([id, name]) => ({ id, name, color: V.paint.SHADES[id] })),
        set: (v) => kit.keep(app, { shade: v }) },
      { kind: 'choice', id: 'wide', name: 'Width', value: String(s.wide || 0.045), choices: WIDE, set: (v) => kit.keep(app, { wide: Number(v) }) }]; },
  }, drawing({ id: 'shade', back: true, said: 'Shade the back',
    look: (app, sheet) => { const s = kit.style(app); return { pen: 'hb', back: true, color: s.shade || 'graphite', width: G.r4(sheet.window.w * (s.wide || 0.045)) }; } })));
})(window);
