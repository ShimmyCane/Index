/* Drawing on Vellum: the CAD tools in the hand (their rules are in js/cad.js). Select, with its box, handles and
   bar; the colour pen's colour and weight; text with an arrow; dimensions; hatches. Reads the page through `geo`,
   the few functions app.js hands over. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const $ = (s) => document.querySelector(s);
  const MODES = [['ortho', 'Straight'], ['aligned', 'Aligned'], ['angular', 'Angle']];
  const LINE = ['Drag from one end of it to the other.', 'Tap the other end.', 'Tap where the dimension line goes.'];
  const STEPS = { ortho: LINE, aligned: LINE, angular: ['Tap the corner.', 'Tap a point along one side.', 'Tap a point along the other side.', 'Tap where the arc goes.'] };
  const HINTS = { text: 'Drag from the thing to where the words go. Tap words to change them.', hatch: 'Drag round an area, or tap inside closed lines.', cpen: 'Draw. The colour and weight are yours to pick.', lens: 'Tap inside a bubble, or drag from its middle outwards.' };
  const NAMES = { select: 'Select', cpen: 'Colour pen', text: 'Text', dim: 'Dimension', hatch: 'Hatch', lens: 'Lens' };
  const BLUE = '#2456c7', GREEN = '#1f8a4c', NEAR = 14, HANDLE = 24;      // screen pixels: how near a tap picks, and how big a handle is to a finger
  const START = { c: 'black', weight: 'w2', dim: 'ortho', pattern: 'wood1' };

  // geo: { tool(), setTool(id), style(), keepStyle(o), inUse(), sheet(id), use(s), usable(s), back(s), hidden() (another
  //        bar is up), screenRect(s), toInches(s, r, x, y), commit(s, strokes, before), preview(s, strokes), uid(p), toast(t), draw(),
  //        lens: { at, sheets, of, link, unlink, make, open, back, stack } }
  V.createCad = function (geo) {
    const C = V.cad;
    let sel = { sheet: null, ids: [] }, clip = [], from = null, pastes = 0;
    let act = null, dim = null, writing = null, open = false, shown = '', hover = null;
    let mark = null, seen = null, picked = '';        // the Lens tool: a bubble just marked, or a linked one tapped; the sheet chosen for it
    const style = () => Object.assign({}, START, geo.style());
    const tool = () => (NAMES[geo.tool()] ? geo.tool() : '');
    const picking = () => ['select', 'text', 'dim', 'hatch', 'lens'].includes(tool());      // the colour pen draws like any pen
    const chosen = () => {                              // the sheet the selection is on, and what of it is still there
      const s = sel.sheet && geo.sheet(sel.sheet);
      if (!s) return { s: null, ids: [] };
      const ids = sel.ids.filter((id) => s.strokes.some((q) => q.id === id));
      if (ids.length !== sel.ids.length) sel.ids = ids;
      return { s: ids.length ? s : null, ids };
    };
    const clear = () => { sel = { sheet: null, ids: [] }; };
    function select(s, ids) { sel = { sheet: s.id, ids }; geo.use(s); geo.draw(); }
    // ---------- inches and the screen --------------------------------------
    const view = (s) => { const r = geo.screenRect(s), k = r.body.w / s.win.w; return { r, k, P: (p) => [r.body.x + (p[0] - s.win.u0) * k, r.body.y + (p[1] - s.win.v0) * k], I: (x, y) => geo.toInches(s, r, x, y) }; };
    function frame() {                                  // the box round the selection on screen, with its two handles
      const { s, ids } = chosen();
      if (!s || s.id !== (geo.inUse() || {}).id) return null;
      const b = C.bounds(s.strokes.filter((q) => ids.includes(q.id)));
      if (!b) return null;
      const { P } = view(s), a = P([b[0], b[1]]), c = P([b[2], b[3]]);
      const x0 = a[0] - 8, y0 = a[1] - 8, x1 = c[0] + 8, y1 = c[1] + 8;
      return { s, ids, b, x0, y0, x1, y1, turn: [(x0 + x1) / 2, y0 - 30], size: [x1 + 6, y1 + 6] };
    }

    // ---------- what the tools make ------------------------------------------------------
    const add = (s, stroke) => geo.commit(s, s.strokes.concat([stroke]));
    function makeHatch(s, pts, bare) { add(s, { id: geo.uid('st'), tool: 'hatch', pattern: style().pattern, h: C.textHeight(s.win), c: style().c, pts: pts.map((p) => [p[0], p[1], 0.5]), bare: bare || undefined }); }
    function makeDim(s, pts) {
      const mode = style().dim, d = { id: geo.uid('st'), tool: 'dim', mode, h: C.textHeight(s.win), c: style().c, pts: pts.map((p) => [p[0], p[1], 0.5]) };
      if (mode === 'ortho') d.orient = C.orientOf(pts[0], pts[1], pts[2]);
      add(s, d);
    }
    // A point of a dimension in the making: the ends of lines draw it to them, but not where its own line goes.
    const need = () => (style().dim === 'angular' ? 4 : 3);
    const stick = (s, p, i) => (i < need() - 1 ? C.snap(s.strokes, p, NEAR / view(s).k) : p);
    function dimPoint(s, p) {
      if (!dim || dim.sheet !== s.id) dim = { sheet: s.id, pts: [] };
      const last = dim.pts[dim.pts.length - 1];
      if (last && dim.pts.length < need() - 1 && Math.hypot(p[0] - last[0], p[1] - last[1]) * view(s).k < 4) return;      // the same spot twice
      dim.pts.push(p);
      if (dim.pts.length >= need()) { const pts = dim.pts; dim = null; makeDim(s, pts); }
    }
    function write(w) {
      keep();
      writing = w;
      shown = '';
      place();
      const field = $('#cadText');
      field.value = w.id ? (geo.sheet(w.sheet).strokes.find((q) => q.id === w.id) || {}).text || '' : '';
      field.focus();
    }
    const written = (e) => { e.preventDefault(); finish(true); };
    // Words half typed are kept when the hand goes elsewhere: only Cancel and Escape drop them.
    const keep = () => { if (writing && $('#cadText').value.trim()) finish(false); else writing = null; };
    function finish(asked) {
      const w = writing, s = w && geo.sheet(w.sheet), text = $('#cadText').value.trim();
      writing = null;
      shown = '';
      $('#cadText').blur();
      if (!s) { geo.draw(); return; }
      const old = w.id && s.strokes.find((q) => q.id === w.id);
      if (!text) { if (old && asked) geo.commit(s, s.strokes.filter((q) => q !== old)); else geo.draw(); return; }
      if (old && old.text === text) { geo.draw(); return; }
      const h = old ? old.h : C.textHeight(s.win), box = Math.round(Math.min(20 * h, (V.detail.measure(text.toUpperCase(), h)) + 0.4 * h) * 1000) / 1000;
      if (old) { geo.commit(s, s.strokes.map((q) => (q === old ? Object.assign({}, old, { text, box }) : q))); return; }
      const tip = w.tip, at = w.end ? [w.end[0] - (w.end[0] < tip[0] ? box : 0), w.end[1] - h * 0.75] : tip;      // dragged: the words go where it ended
      add(s, { id: geo.uid('st'), tool: 'note', text, h, box, c: style().c, pts: [[tip[0], tip[1], 0.5], [at[0], at[1], 0.5]] });
    }

    // ---------- picking ------------------------------------------------------
    function pick(s, p) {
      const got = C.pickAt(s.strokes, p, NEAR / view(s).k), same = sel.sheet === s.id;
      if (!got) { clear(); geo.use(s); geo.draw(); return; }
      const ids = C.withGroups(s.strokes, [got.id]), had = same ? sel.ids : [];
      select(s, ids.every((id) => had.includes(id)) ? had.filter((id) => !ids.includes(id)) : had.concat(ids.filter((id) => !had.includes(id))));
    }
    // A tap: by the Pencil or the mouse, or by a finger that did not move the table.
    function tap(s, x, y) {
      const t = tool(), p = view(s).I(x, y);
      geo.use(s);
      if (t === 'select') pick(s, p);
      else if (t === 'text') { const got = C.pickAt(s.strokes.filter((q) => q.tool === 'note'), p, NEAR / view(s).k), tip = stick(s, p, 0); write(got ? { sheet: s.id, id: got.id } : { sheet: s.id, tip }); }
      else if (t === 'dim') dimPoint(s, stick(s, p, dim && dim.sheet === s.id ? dim.pts.length : 0));
      else if (t === 'lens') {
        const got = geo.lens.at(s, p);
        if (got) { seen = got; mark = null; } else {
          const lines = s.strokes.filter(C.isLine), poly = V.lens.loopAround(lines, p) || C.region(lines.map((q) => q.pts), p, s.win);
          if (poly) bubble(s, V.lens.around(poly)); else { mark = seen = null; geo.toast('No closed bubble there. Drag from its middle outwards instead.'); }
        }
      } else if (t === 'hatch') {
        const poly = C.region(s.strokes.filter(C.isLine).map((q) => q.pts), p, s.win);
        if (poly) makeHatch(s, poly, true); else geo.toast('That area is not closed. Drag round it instead.');
      }
      geo.draw();
    }

    // ---------- lenses --------------------------------------------------------
    function bubble(s, shape) { mark = Object.assign({ on: s.id }, shape); seen = null; picked = ''; shown = ''; }
    const RUN_LENS = {
      link: () => { const id = $('#cadSheet').value; if (mark && id) { geo.lens.link(id, mark); mark = null; } else geo.toast('Choose a sheet, or make a new detail sheet.'); },
      make: () => { const m = mark; mark = null; if (m) geo.lens.make(m); },
      cancel: () => { mark = null; },
      open: () => { if (seen) geo.lens.open(seen.id); },
      stack: () => { const id = seen && seen.lens.on; if (id) { done(); geo.lens.stack(id); } },
      unlink: () => { if (seen) { geo.lens.unlink(seen.id, seen.lens); seen = null; } },
      back: () => { const s = geo.inUse(); if (s) geo.lens.back(s.id); },
    };

    // ---------- the pointer ----------------------------------------------------
    // Returns true when the touch is the CAD tools' own; false leaves it to the board (to slide the table).
    function down(e, x, y, h, draws) {
      if (!picking() || (h && geo.back(h.sheet))) return false;
      const f = tool() === 'select' && frame();
      if (f) {
        const on = (q) => Math.hypot(x - q[0], y - q[1]) <= HANDLE;
        const kind = on(f.size) ? 'size' : on(f.turn) ? 'turn' : x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1 && h && h.sheet.id === f.s.id ? 'move' : '';
        if (kind) { act = { kind, id: e.pointerId, s: f.s, ids: f.ids, b: f.b, before: f.s.strokes.slice(), x, y, p: view(f.s).I(x, y), moved: false }; return true; }
      }
      if (!h || h.bar || !geo.usable(h.sheet) || !draws) return false;
      const s = h.sheet, p = view(s).I(x, y);
      geo.use(s);
      act = { kind: tool(), id: e.pointerId, s, x, y, p, to: p, path: [p], moved: false };
      geo.draw();
      return true;
    }
    function transform(x, y) {
      const { s, before, ids, b, p } = act, q = view(s).I(x, y);
      if (act.kind === 'move') return C.apply(before, ids, (k) => C.move(k, q[0] - p[0], q[1] - p[1]));
      if (act.kind === 'turn') {
        const mid = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], a = C.snapAngle(Math.atan2(q[1] - mid[1], q[0] - mid[0]) - Math.atan2(p[1] - mid[1], p[0] - mid[0]));
        return C.apply(before, ids, (k) => C.turn(k, mid, a));
      }
      const corner = [b[0], b[1]], was = Math.hypot(p[0] - corner[0], p[1] - corner[1]) || 1, f = Math.min(20, Math.max(0.05, Math.hypot(q[0] - corner[0], q[1] - corner[1]) / was));
      return C.apply(before, ids, (k) => C.size(k, corner, f));
    }
    function move(e, x, y) {
      if (!act) { if (dim && dim.pts.length && e.pointerType === 'mouse') { hover = [x, y]; geo.draw(); } return false; }
      if (e.pointerId !== act.id) return false;
      if (Math.hypot(x - act.x, y - act.y) > 5) act.moved = true;
      if (!act.moved) return true;
      if (['move', 'turn', 'size'].includes(act.kind)) geo.preview(act.s, transform(x, y));
      else { act.to = view(act.s).I(x, y); act.sx = x; act.sy = y; if (act.kind === 'hatch') act.path.push(act.to); geo.draw(); }
      return true;
    }
    function up(e, x, y) {
      if (!act || e.pointerId !== act.id) return false;
      const a = act, lifted = e.type === 'pointerup';
      act = null;
      if (['move', 'turn', 'size'].includes(a.kind)) {
        if (!a.moved) { if (lifted && a.kind === 'move') pick(a.s, a.p); else geo.draw(); return true; }
        const after = a.s.strokes;
        geo.commit(a.s, after, a.before);
        return true;
      }
      if (!lifted) { geo.draw(); return true; }
      if (!a.moved) { tap(a.s, a.x, a.y); return true; }
      const { k, I } = view(a.s), to = I(x, y);
      if (a.kind === 'select') {
        const got = C.withGroups(a.s.strokes, C.inBox(a.s.strokes, a.p, to)), had = sel.sheet === a.s.id ? sel.ids : [];
        select(a.s, had.concat(got.filter((id) => !had.includes(id))));
      } else if (a.kind === 'text') write({ sheet: a.s.id, tip: stick(a.s, a.p, 0), end: to });
      else if (a.kind === 'dim') {
        if (!dim || dim.sheet !== a.s.id) dimPoint(a.s, stick(a.s, a.p, 0));
        dimPoint(a.s, stick(a.s, to, dim.pts.length));
      } else if (a.kind === 'lens') {
        if (Math.hypot(a.sx - a.x, a.sy - a.y) > 12) bubble(a.s, V.lens.circle(a.p, to));
      } else if (a.kind === 'hatch') {
        const poly = V.tools.thin(a.path, 3 / k);
        if (poly.length > 2) makeHatch(a.s, poly); else geo.toast('Drag all the way round the area.');
      }
      geo.draw();
      return true;
    }
    function cancel() {                                 // a second finger came down
      if (act && ['move', 'turn', 'size'].includes(act.kind)) geo.preview(act.s, act.before);
      act = null;
    }

    // ---------- copy, paste and the rest -------------------------------------
    function copy() {
      const { s, ids } = chosen();
      if (!s) return false;
      clip = C.copy(s.strokes, ids); from = s.id; pastes = 0; shown = '';
      geo.toast(`Copied ${ids.length}. Paste puts it on the sheet in use.`);
      geo.draw();
      return true;
    }
    // On another sheet it lands on the same inches, so a stack lines up; on its own, a step down and right.
    function put(s, things, step) {
      const made = C.paste(things, step, step, () => geo.uid('st')), b = C.bounds(made), w = s.win;
      let list = made;
      if (b && (b[2] < w.u0 || b[0] > w.u0 + w.w || b[3] < w.v0 || b[1] > w.v0 + w.h)) list = made.map((q) => C.move(q, w.u0 + w.w / 2 - (b[0] + b[2]) / 2, w.v0 + w.h / 2 - (b[1] + b[3]) / 2));      // off this sheet's paper: to its middle
      geo.commit(s, s.strokes.concat(list));
      select(s, list.map((q) => q.id));
    }
    function paste() {
      const s = geo.inUse();
      if (!clip.length || !s || !geo.usable(s)) return false;
      pastes++;
      put(s, clip, s.id === from ? s.win.w / 40 * pastes : 0);
      if (tool() !== 'select') geo.setTool('select');
      return true;
    }
    function remove() {
      const { s, ids } = chosen();
      if (!s) return false;
      geo.commit(s, s.strokes.filter((q) => !ids.includes(q.id)));
      clear(); geo.draw();
      return true;
    }
    const grouped = (s, ids) => { const g = new Set(s.strokes.filter((q) => ids.includes(q.id)).map((q) => q.g || q.id)); return ids.length > 1 && g.size === 1; };
    const RUN = {
      copy,
      paste,
      double: () => { const { s, ids } = chosen(); if (s) put(s, C.copy(s.strokes, ids), s.win.w / 40); },
      delete: remove,
      group: () => { const { s, ids } = chosen(); if (s) geo.commit(s, grouped(s, ids) ? C.ungroup(s.strokes, ids) : C.group(s.strokes, ids, geo.uid('g'))); },
      words: () => { const { s, ids } = chosen(); if (s && ids.length === 1) write({ sheet: s.id, id: ids[0] }); },
      style: () => { if (tool() === 'cpen') geo.keepStyle(Object.assign(style(), { shut: !style().shut })); else open = !open; },
    };
    // A colour, weight or material: for what is picked, or with nothing picked, for what is made next.
    function set(what) {
      const { s, ids } = chosen();
      if (s && tool() === 'select') {
        const fits = (q) => ids.includes(q.id) && (!what.pattern || q.tool === 'hatch') && Object.keys(what).some((k) => q[k] !== what[k]);
        const these = s.strokes.filter(fits).map((q) => q.id);
        if (these.length) geo.commit(s, C.restyle(s.strokes, these, what));
      } else geo.keepStyle(Object.assign(style(), what));
      shown = '';
      geo.draw();
    }
    function done() { keep(); clear(); dim = null; geo.setTool('pencil'); geo.draw(); }

    // ---------- the bar ------------------------------------------------------
    function place() {
      const bar = $('#cadBar'), t = tool();
      if (!t || geo.hidden()) { if (!bar.hidden) { bar.hidden = true; shown = ''; } return; }
      const { s, ids } = chosen(), st = style(), one = s && ids.length === 1 && s.strokes.find((q) => q.id === ids[0]);
      const on = geo.inUse(), back = t === 'lens' && !mark && !seen && on ? geo.lens.of(on) : [];
      const says = t === 'lens' && (mark || seen) ? (mark ? 'Link a sheet that is already drawn, or make a new one.' : 'Double tap the bubble with the hand to open it too.') : t === 'dim' ? STEPS[st.dim][dim ? dim.pts.length : 0] : t === 'select' ? (ids.length && s ? 'Drag to move. ○ turns, □ resizes.' : 'Tap lines, or drag a box: left to right takes what is inside, right to left what it touches.') : HINTS[t];
      const key = JSON.stringify([t, says, s ? ids.length : 0, clip.length > 0, one && one.tool, s && grouped(s, ids), st, open, !!writing, mark, mark && geo.lens.waiting(), seen && seen.id, back]);
      bar.hidden = false;
      const test = $('#testBar'), under = test.hidden ? '' : `${Math.round(test.getBoundingClientRect().bottom + 6)}px`;      // below the test's bar, when one is up
      if (bar.style.top !== under) bar.style.top = under;
      if (key === shown) return;
      shown = key;
      const n = s ? ids.length : 0, styled = t === 'cpen' ? !st.shut : open && (t !== 'select' || n > 0);
      $('#cadName').textContent = t === 'select' && n ? `${n} selected` : t === 'lens' && seen ? seen.label : NAMES[t];
      $('#cadSays').textContent = says;
      const picks = t === 'select' && n > 0, shows = { copy: picks, double: picks, delete: picks, group: picks && n > 1, words: picks && one && one.tool === 'note', paste: t === 'select' && clip.length > 0, style: (t !== 'select' && t !== 'lens') || picks };
      for (const b of bar.querySelectorAll('[data-cad]')) b.hidden = !shows[b.dataset.cad];
      $('#cadActs').hidden = ![...$('#cadActs').children].some((b) => !b.hidden);
      bar.querySelector('[data-cad="group"]').textContent = s && grouped(s, ids) ? 'Ungroup' : 'Group';
      bar.querySelector('[data-cad="style"]').setAttribute('aria-expanded', String(!!styled));
      $('#cadModes').hidden = t !== 'dim';
      $('#cadFill').hidden = !(t === 'hatch' || (t === 'select' && one && one.tool === 'hatch'));
      $('#cadLink').hidden = !(t === 'lens' && mark);
      $('#cadLens').hidden = !(t === 'lens' && seen);
      $('#cadBack').hidden = !back.length;
      if (back.length) $('#cadBack button').textContent = `Show its bubble on ${back[0].on}`;
      const host = mark && geo.sheet(mark.on);
      if (host) {                                       // the sheet already drawn in this bubble comes first
        const list = geo.lens.sheets(host, mark).sort((a, b) => b.here - a.here), pick = $('#cadSheet');
        const choose = (value, text) => { const o = document.createElement('option'); o.value = value; o.textContent = text; return o; };
        pick.replaceChildren(...(list.some((q) => q.here) ? [] : [choose('', 'Choose a sheet…')]), ...list.map((q) => choose(q.id, q.here ? `${q.label} (drawn here)` : q.label)));
        if (list.some((q) => q.id === picked)) pick.value = picked;      // a choice made stays, as more sheets arrive
      }
      $('#cadColours').hidden = !styled;
      $('#cadWeights').hidden = !styled || !(t === 'cpen' || (t === 'select' && s.strokes.some((q) => ids.includes(q.id) && !C.isItem(q))));
      $('#cadWords').hidden = !writing;
      for (const b of bar.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === st.dim));
      for (const b of bar.querySelectorAll('[data-colour]')) b.setAttribute('aria-pressed', String(b.dataset.colour === (one && t === 'select' ? one.c || '' : st.c)));
      for (const b of bar.querySelectorAll('[data-weight]')) b.setAttribute('aria-pressed', String(b.dataset.weight === (one && t === 'select' ? one.weight || '' : st.weight)));
      $('#cadPattern').value = (one && one.tool === 'hatch' && one.pattern) || st.pattern;
    }
    const button = (attrs, text) => { const b = document.createElement('button'); b.type = 'button'; for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v); if (text) b.textContent = text; return b; };
    $('#cadModes').replaceChildren(...MODES.map(([id, name]) => button({ 'data-mode': id }, name)));
    $('#cadColours').replaceChildren(...C.COLOURS.map(([id, name, hex]) => button({ 'data-colour': id, title: name, 'aria-label': name, style: `--ink2: ${hex}` })));
    $('#cadWeights').replaceChildren(...Object.keys(C.WEIGHTS).map((id, i) => button({ 'data-weight': id, title: ['Thin', 'Regular', 'Bold', 'Heavy'][i], 'aria-label': ['Thin', 'Regular', 'Bold', 'Heavy'][i], style: `--w: ${[1, 2, 4, 7][i]}px` })));
    $('#cadPattern').replaceChildren(...C.PATTERNS.map(([id, name]) => { const o = document.createElement('option'); o.value = id; o.textContent = name; return o; }));
    $('#cadBar').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.cad) RUN[b.dataset.cad]();
      else if (b.dataset.lens) RUN_LENS[b.dataset.lens]();
      else if (b.dataset.mode) { dim = null; set({ dim: b.dataset.mode }); } else if (b.dataset.colour) set({ c: b.dataset.colour }); else if (b.dataset.weight) set({ weight: b.dataset.weight });
      else if (b.id === 'cadDone') done(); else if (b.id === 'cadNoWords') { writing = null; }
      shown = ''; geo.draw();
    });
    $('#cadPattern').addEventListener('change', (e) => { set({ pattern: e.target.value }); e.target.blur(); });
    $('#cadSheet').addEventListener('change', (e) => { picked = e.target.value; e.target.blur(); });
    $('#cadWords').addEventListener('submit', written);

    // ---------- drawn over the sheet -----------------------------------------
    function paint(c) {
      const t = tool();
      if (!t || geo.hidden()) return;
      c.save();
      c.lineCap = c.lineJoin = 'round';
      const { s, ids } = chosen(), f = t === 'select' && frame();
      if (f) {
        const { P } = view(s);
        c.strokeStyle = 'rgba(36,86,199,.35)'; c.lineWidth = 8;
        for (const q of s.strokes.filter((k) => ids.includes(k.id))) {
          const g = C.shape(q);
          for (const pts of g.paths.concat(g.texts.map((k) => k.concat([k[0]])), g.areas.map((k) => k.concat([k[0]])))) { c.beginPath(); pts.forEach((p, i) => { const z = P(p); c[i ? 'lineTo' : 'moveTo'](z[0], z[1]); }); if (pts.length === 1) c.lineTo(P(pts[0])[0] + 0.1, P(pts[0])[1]); c.stroke(); }
        }
        c.strokeStyle = BLUE; c.lineWidth = 1.5; c.setLineDash([6, 4]);
        c.strokeRect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0);
        c.setLineDash([]);
        c.beginPath(); c.moveTo(f.turn[0], f.y0); c.lineTo(f.turn[0], f.turn[1]); c.stroke();
        c.fillStyle = '#fffdf7'; c.lineWidth = 2.5;
        c.beginPath(); c.arc(f.turn[0], f.turn[1], 11, 0, 7); c.fill(); c.stroke();
        c.fillRect(f.size[0] - 10, f.size[1] - 10, 20, 20); c.strokeRect(f.size[0] - 10, f.size[1] - 10, 20, 20);
      }
      if (act && act.moved && act.kind === 'select') {
        const crossing = act.sx < act.x;
        c.strokeStyle = crossing ? GREEN : BLUE; c.fillStyle = crossing ? 'rgba(31,138,76,.1)' : 'rgba(36,86,199,.1)'; c.lineWidth = 1.5;
        if (crossing) c.setLineDash([7, 5]);
        c.fillRect(act.x, act.y, act.sx - act.x, act.sy - act.y); c.strokeRect(act.x, act.y, act.sx - act.x, act.sy - act.y);
        c.setLineDash([]);
      }
      if (t === 'lens') {                               // the bubble being marked, or the linked one tapped
        const ring = act && act.kind === 'lens' && act.moved ? [act.s, V.lens.circle(act.p, act.to)] : mark ? [geo.sheet(mark.on), mark] : seen ? [geo.sheet(seen.lens.on), seen.lens] : null;
        if (ring && ring[0]) {
          const { P, k } = view(ring[0]), l = ring[1], [x, y] = P([l.u, l.v]);
          c.strokeStyle = BLUE; c.lineWidth = 3.5; c.setLineDash(seen ? [] : [8, 5]); c.beginPath(); c.ellipse(x, y, l.rx * k, l.ry * k, 0, 0, 7); c.stroke(); c.setLineDash([]);
        }
      }
      if (act && act.moved && (act.kind === 'hatch' || act.kind === 'text')) {
        const { P } = view(act.s), pts = act.kind === 'hatch' ? act.path : [act.p, act.to];
        c.strokeStyle = BLUE; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); pts.forEach((p, i) => { const z = P(p); c[i ? 'lineTo' : 'moveTo'](z[0], z[1]); }); c.stroke(); c.setLineDash([]);
      }
      const making = t === 'dim' && (act && act.kind === 'dim' ? act.s : dim && geo.sheet(dim.sheet));
      if (making) {                                     // the points so far, and the dimension as it would be
        const { P, I, r, k } = view(making), pts = dim && dim.sheet === making.id ? dim.pts.slice() : [];
        if (act && act.kind === 'dim') { if (!pts.length) pts.push(stick(making, act.p, 0)); if (act.moved) pts.push(stick(making, act.to, pts.length)); else if (pts.length === 0) pts.push(act.p); } else if (hover && pts.length) pts.push(stick(making, I(hover[0], hover[1]), pts.length));
        c.strokeStyle = BLUE; c.lineWidth = 2;
        for (const p of pts) { const [x, y] = P(p); c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.moveTo(x, y - 7); c.lineTo(x, y + 7); c.stroke(); }
        if (pts.length === 2) { c.setLineDash([5, 4]); c.beginPath(); c.moveTo(...P(pts[0])); c.lineTo(...P(pts[1])); c.stroke(); c.setLineDash([]); }
        if (pts.length === need()) {
          const st = style(), d = { tool: 'dim', mode: st.dim, h: C.textHeight(making.win), c: 'blue', pts, orient: st.dim === 'ortho' ? C.orientOf(pts[0], pts[1], pts[2]) : undefined }, { item, factor } = C.detailItem(d);
          V.detail.paint(c, [item], factor, { x: r.body.x - making.win.u0 * k, y: r.body.y - making.win.v0 * k, k, alpha: 0.6 });
        }
      }
      c.restore();
    }

    // ---------- keys ------------------------------------------------------------
    function key(e) {
      const { s, ids } = chosen(), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (e.key === 'Escape') {
        if (writing) { writing = null; shown = ''; geo.draw(); return true; }
        if (dim && tool() === 'dim') { dim = null; geo.draw(); return true; }
        if ((mark || seen) && tool() === 'lens') { mark = seen = null; shown = ''; geo.draw(); return true; }
        if (s && tool() === 'select') { clear(); geo.draw(); return true; }
        return false;
      }
      if (tool() !== 'select' || !s) return false;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); return true; }
      if (mod && k === 'd') { e.preventDefault(); RUN.double(); return true; }
      if (mod && k === 'g') { e.preventDefault(); if (e.shiftKey) geo.commit(s, C.ungroup(s.strokes, ids)); else geo.commit(s, C.group(s.strokes, ids, geo.uid('g'))); return true; }
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (by) { e.preventDefault(); const n = s.win.w / (e.shiftKey ? 80 : 400); geo.commit(s, C.apply(s.strokes, ids, (q) => C.move(q, by[0] * n, by[1] * n))); return true; }
      return false;
    }
    // Ctrl or Cmd with C and X. The words put on the system's clipboard keep an older picture from coming back on V.
    function clipboard(e) {
      if (/^(input|textarea|select)$/i.test(e.target.tagName) || String(window.getSelection())) return;
      if (tool() !== 'select' || !copy()) return;
      e.clipboardData.setData('text/plain', 'Copied on Drawing on Vellum');
      e.preventDefault();
      if (e.type === 'cut') remove();
    }
    document.addEventListener('copy', clipboard);
    document.addEventListener('cut', clipboard);
    document.addEventListener('paste', (e) => {
      const cd = e.clipboardData;
      if (/^(input|textarea|select)$/i.test(e.target.tagName) || (cd && [...cd.items].some((i) => i.kind === 'file'))) return;      // a picture is for js/insert.js
      if (paste()) e.preventDefault();
    });

    function toolChanged() { keep(); if (tool() !== 'select') clear(); if (tool() !== 'dim') dim = null; act = null; hover = null; mark = seen = null; open = false; shown = ''; }
    return { down, move, up, tap, cancel, paint, place, key, toolChanged, pen: () => ({ c: style().c, weight: style().weight }), picking: () => picking(), selected: () => chosen().ids.slice(), busy: () => !!act };
  };
})(window);
