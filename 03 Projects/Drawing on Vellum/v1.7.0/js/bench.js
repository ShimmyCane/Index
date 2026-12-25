/* Drawing on Vellum: tests. A test is a sheet of film laid over a drawing (rect.test says which kind and how it is
   set), so its result, in red, stays over the drawing it belongs to. Rain runs on a canvas of its own above the
   board while the drawing is in use (js/rain.js); a sag is worked out from one line (js/sag.js).
   Nothing here changes a drawing, and no test is sent to the AI as a drawing. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const RED = '#c42818', BLUE = '38,104,160', RUN = 2600, FINE = 4;      // so many ticks and the rain has told what it can (about 45 seconds); the drawing is read this much finer than the cells
  const NAMES = { rain: 'Rain test', sag: 'Sag test' };
  const FRESH = { rain: () => ({ kind: 'rain', from: 1, hard: 'steady' }), sag: () => ({ kind: 'sag', mat: 'basswood', t: 0.0625, scale: 1, held: 'both', load: 'own' }) };
  const $ = (s) => document.querySelector(s);
  const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
  const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    e.append(...kids);
    return e;
  }

  // geo: { inUse, stack(s), screenRect, size, top(), draw, touch, toast, remove(s), extent(list), solids(list, c, win, box, thick), changedKey(list), hidden(s), busy() }
  V.createBench = function (geo) {
    const layer = $('#testLayer'), c = layer.getContext('2d'), bar = $('#testBar');
    let live = null, looping = false, dragging = null, folded = true, barKey = '';
    const kept = new Map();                          // the finished picture of a test, while the page is open
    // The test over the drawing in use: the one chosen, else the topmost.
    function current() {
      const s = geo.inUse();
      if (!s || s.rect.folded) return null;
      if (s.rect.test) return s;
      return geo.stack(s).filter((q) => q.rect.test).pop() || null;
    }
    const drawings = (t) => geo.stack(t).filter((q) => q.kind !== 'view' && !q.rect.test && !q.partial);
    const set = (t, to) => { t.rect = Object.assign({}, t.rect, { test: Object.assign({}, t.rect.test, to) }); geo.touch(t); };

    // ---------- rain: from the drawing to a grid of cells -------------------------------
    // Everything drawn, as solid cells. The grid is the drawing's own box, with open air on the weather side.
    function gridOf(t) {
      const list = drawings(t), b = geo.extent(list);
      if (!b) return null;
      const T = t.rect.test, wide = Math.max(b[2] - b[0], (b[3] - b[1]) * 0.35), tall = Math.max(b[3] - b[1], wide * 0.2), cell = Math.max(wide / 190, tall / 150), TOP = 3;
      const air = Math.max(16, Math.round(wide * 0.16 / cell)), w = Math.ceil(wide / cell) + 1 + air + 3, h = Math.ceil(tall / cell) + 1 + TOP;
      const u0 = b[0] - (T.from > 0 ? 3 : air) * cell, v0 = b[1] - TOP * cell;
      const cv = document.createElement('canvas'); cv.width = w * FINE; cv.height = h * FINE;
      const g = cv.getContext('2d', { willReadFrequently: true }), solid = new Uint8Array(w * h);
      geo.solids(list, g, { u0, v0, w: w * cell, h: h * cell }, { x: 0, y: 0, w: cv.width, h: cv.height }, 2 * FINE);
      const d = g.getImageData(0, 0, cv.width, cv.height).data, dark = new Uint8Array(w * h);
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) { const i = (y * cv.width + x) * 4; if (d[i + 3] > 90 && d[i] + d[i + 1] + d[i + 2] < 520) dark[Math.floor(y / FINE) * w + Math.floor(x / FINE)]++; }
      for (let i = 0; i < solid.length; i++) solid[i] = dark[i] >= 3 ? 1 : 0;
      return { w, h, cell, u0, v0, solid, top: TOP };
    }
    const inches = (g, x, y) => [g.u0 + (x + 0.5) * g.cell, g.v0 + (y + 0.5) * g.cell];
    function begin(t) {
      const g = gridOf(t);
      if (!g) { live = null; return false; }
      const T = t.rect.test, win = t.win;
      if (!T.dry || T.dry.auto) {                    // where it should stay dry, until it is dragged somewhere
        const p = V.rain.guess(g.w, g.h, g.solid, T.from), [u, v] = inches(g, p[0], p[1]), w = win.w * 0.1, h = w * 0.5;
        t.rect = Object.assign({}, t.rect, { test: Object.assign({}, T, { dry: { u: u - w / 2, v: v - h / 2, w, h, auto: true } }) });
      }
      const dry = t.rect.test.dry, cellOf = (u, v) => [(u - g.u0) / g.cell - 0.5, (v - g.v0) / g.cell - 0.5];
      const mid = cellOf(dry.u + dry.w / 2, dry.v + dry.h / 2), a = cellOf(dry.u, dry.v), b = cellOf(dry.u + dry.w, dry.v + dry.h);
      const sim = V.rain.create({ w: g.w, h: g.h, solid: g.solid, top: g.top, dry: mid, from: T.from, hard: T.hard, box: [a[0], a[1], b[0], b[1]] });
      const pic = document.createElement('canvas'); pic.width = g.w; pic.height = g.h;
      live = { id: t.id, g, sim, pic, key: geo.changedKey(drawings(t)), done: false, paused: false };
      if (calm && calm.matches) { while (sim.ticks() < RUN) sim.step(); finish(t); geo.draw(); }
      stain();
      return true;
    }
    const sheetOf = (l) => { const t = current(); return t && l && t.id === l.id ? t : null; };
    // What the rain has done so far, as a small picture: the dry side, the wet surfaces, the standing water.
    function stain() {
      const { sim, pic, g } = live, x = pic.getContext('2d'), img = x.createImageData(g.w, g.h), d = img.data;
      for (let i = 0; i < g.w * g.h; i++) {
        const at = i * 4;
        if (sim.water[i]) { d[at] = 38; d[at + 1] = 104; d[at + 2] = 170; d[at + 3] = 215; } else if (sim.wet[i]) { d[at] = 38; d[at + 1] = 104; d[at + 2] = 160; d[at + 3] = Math.min(120, 26 + sim.wet[i] * 2); } else if (sim.apart && sim.label[i] === V.rain.ROOM) { d[at] = 70; d[at + 1] = 150; d[at + 2] = 90; d[at + 3] = 30; }
      }
      x.putImageData(img, 0, 0);
    }
    function finish(t) {
      const { sim, g } = live;
      live.done = true;
      const place = ([x, y, n]) => { const [u, v] = inches(g, x, y); return [Math.round(u * 100) / 100, Math.round(v * 100) / 100, n]; };
      set(t, { result: { pct: sim.percent(), n: sim.landed(), leaks: sim.leaks().map(place), pools: sim.pools().map(place), apart: sim.apart, at: new Date().toISOString().slice(0, 16), key: live.key } });
      stain();
      kept.set(t.id, { pic: live.pic, g });
    }
    const now = () => ({ pct: live.sim.percent(), n: live.sim.landed(), leaks: live.sim.leaks(), pools: live.sim.pools(), apart: live.sim.apart });
    function rainSays(t) {
      const on = live && live.id === t.id, r = on && !live.done ? now() : t.rect.test.result;
      if (!r) return drawings(t).length && geo.extent(drawings(t)) ? 'Starting…' : 'Draw something under it first.';
      if (on && !live.done && r.n < 60) return 'It has just started to rain…';
      const parts = [!r.apart ? `Nothing closes off the dry side${r.pct ? `: ${r.pct}% reaches your mark` : ''}.` : r.pct ? `${r.pct}% gets in, at ${plural(r.leaks.length, 'place')}.` : 'Nothing gets in.'];
      if (r.pools.length) parts.push(`Water stands in ${plural(r.pools.length, 'place')}.`);
      if (!on && r.key !== geo.changedKey(drawings(t))) parts.push('The drawing has changed since.');
      return parts.join(' ');
    }

    // ---------- the running rain, on its own canvas ----------------------------------------
    // Sits over the sheet's body, only as big as what is on the screen.
    function place() {
      const t = current(), rain = t && t.rect.test.kind === 'rain' && !geo.hidden(t);
      if (live && (!t || live.id !== t.id)) live = null;
      if (rain && !live && !geo.busy() && t.win && !t.partial && drawings(t).every((q) => !q.partial) && (!t.rect.test.result || t.rect.test.result.key !== geo.changedKey(drawings(t)))) begin(t);
      if (rain && live && !geo.busy() && !dragging && live.key !== geo.changedKey(drawings(t))) begin(t);      // the drawing changed: rain on the new one
      const r = rain && live && !live.done ? geo.screenRect(t) : null, v = geo.size();
      const x0 = r && Math.max(0, r.body.x), y0 = r && Math.max(0, r.body.y), x1 = r && Math.min(v.w, r.body.x + r.body.w), y1 = r && Math.min(v.h, r.body.y + r.body.h);
      layer.hidden = !r || x1 - x0 < 60 || y1 - y0 < 40;
      if (!layer.hidden) {
        const d = Math.min(root.devicePixelRatio || 1, 2), w = Math.round((x1 - x0) * d), h = Math.round((y1 - y0) * d);
        Object.assign(layer.style, { left: `${x0}px`, top: `${y0 + geo.top()}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
        if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
        live.view = { x: r.body.x - x0, y: r.body.y - y0, k: r.body.w / t.win.w, d, win: t.win };
        frame();
        if (!looping && !live.paused) { looping = true; requestAnimationFrame(loop); }
      }
      controls(t);
    }
    let last = 0, owed = 0;
    function loop(time) {
      looping = false;
      const t = sheetOf(live);
      if (!t || layer.hidden || live.paused || live.done) return;
      owed = Math.min(4, owed + Math.min(60, time - last) / 16.7); last = time;      // the same speed on a slow or a fast screen
      while (owed >= 1) { live.sim.step(); owed--; }
      if (live.sim.ticks() % 4 < 2) stain();
      if (live.sim.ticks() >= RUN) { finish(t); geo.draw(); return; }
      frame();
      const says = rainSays(t);
      if ($('#testSays').textContent !== says && live.sim.ticks() % 20 < 3) $('#testSays').textContent = says;
      looping = true;
      requestAnimationFrame(loop);
    }
    function marks(x, X, Y, r, k, dry) {
      if (dry) {
        const w = dry.w * k, h = dry.h * k, a = X(dry.u), b = Y(dry.v);
        x.fillStyle = 'rgba(238,247,238,.9)'; x.strokeStyle = '#2f7a4a'; x.lineWidth = Math.max(0.8, 2 * k / V.designK); x.beginPath(); x.roundRect(a, b, w, h, h / 2); x.fill(); x.stroke();
        x.fillStyle = '#1f5a35'; x.font = `600 ${Math.max(6, Math.min(h * 0.52, w * 0.18))}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Keep dry', a + w / 2, b + h / 2); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      }
      const most = Math.max(1, ...r.leaks.map((q) => q[2]));
      x.strokeStyle = RED; x.lineWidth = Math.max(0.8, dry ? dry.w * k * 0.04 : 3 * k / V.designK);
      for (const [u, v, n] of r.leaks) { x.beginPath(); x.arc(X(u), Y(v), Math.max(2, (dry ? dry.w * k : 60 * k / V.designK) * (0.12 + 0.2 * Math.sqrt(n / most))), 0, 7); x.stroke(); }
    }
    function frame() {
      const { sim, g, view, pic } = live, t = sheetOf(live), { k, d, win } = view, X = (u) => view.x + (u - win.u0) * k, Y = (v) => view.y + (v - win.v0) * k, s = g.cell * k;
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, layer.width, layer.height);
      c.imageSmoothingQuality = 'high'; c.drawImage(pic, X(g.u0), Y(g.v0), g.w * s, g.h * s);
      const cx = (x) => X(g.u0) + (x + 0.5) * s, cy = (y) => Y(g.v0) + (y + 0.5) * s, blow = -sim.from;
      c.lineCap = 'round'; c.strokeStyle = `rgba(${BLUE},.6)`; c.lineWidth = Math.max(1, s * 0.5); c.beginPath();
      for (const q of sim.drops()) if (q.air && !q.bad) { const l = q.drip ? 1.2 : 3.2, sl = q.drip ? 0.1 : sim.wx.slant; c.moveTo(cx(q.x), cy(q.y)); c.lineTo(cx(q.x - blow * sl * l), cy(q.y - l)); }
      c.stroke();
      const dots = (bad, col, r) => { c.fillStyle = col; c.beginPath(); for (const q of sim.drops()) if (!!q.bad === bad && (bad || !q.air)) { const x = cx(q.x), y = cy(q.y); c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } c.fill(); };
      dots(false, `rgba(${BLUE},.9)`, Math.max(1.3, s * 0.75)); dots(true, RED, Math.max(2, s * 1.1));
      if (!t) return;
      const r = now();
      marks(c, X, Y, { leaks: r.leaks.map(([x, y, n]) => [...inches(g, x, y), n]) }, k, t.rect.test.dry);
      const f = Math.max(0.3, k / V.designK), gust = sim.wx.gust > 0, bx = sim.from > 0 ? view.x + win.w * k - 16 * f : view.x + 16 * f, by = view.y + 26 * f, long = (26 + sim.wx.slant * 34) * f;      // the wind, now: its size follows the sheet
      c.strokeStyle = c.fillStyle = gust ? RED : `rgb(${BLUE})`; c.lineWidth = Math.max(0.8, 3 * f); c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + blow * long, by); c.lineTo(bx + blow * (long - 9 * f), by - 7 * f); c.moveTo(bx + blow * long, by); c.lineTo(bx + blow * (long - 9 * f), by + 7 * f); c.stroke();
      c.font = `600 ${Math.max(9, 13 * f)}px system-ui, sans-serif`; c.textAlign = sim.from > 0 ? 'right' : 'left'; c.fillText(gust ? 'gust' : 'wind', bx, by + 21 * f); c.textAlign = 'left';
    }

    // ---------- sag: one line of the drawing as a strip --------------------------------------
    const DEEP = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];      // drawn deeper than it is, to be seen: the most that keeps it under an eighth of the span
    const linesOf = (t) => drawings(t).flatMap((q) => q.strokes || []).map(V.sag.lineOf).filter(Boolean);
    function strip(t) {
      const T = t.rect.test, all = linesOf(t), line = (T.line && all.find((l) => l.id === T.line)) || V.sag.first(all);
      if (!line) return null;
      const length = Math.hypot(line.b[0] - line.a[0], line.b[1] - line.a[1]), slope = Math.atan2(line.b[1] - line.a[1], line.b[0] - line.a[0]);
      const r = V.sag.calc(T, length, slope);
      return { line, length, slope, r, deep: r.none ? 1 : [...DEEP].reverse().find((n) => Math.max(r.sag[1], r.limit) * n <= r.span / 8) || 1 };
    }
    function sagSays(t) {
      const q = strip(t);
      if (!q) return drawings(t).some((s) => (s.strokes || []).length) ? 'Tap a line that is nearly straight.' : 'Draw a line under it first.';
      if (Math.abs(Math.cos(q.slope)) < 0.2) return 'That one stands up, so it does not sag. Tap another line.';
      return V.sag.says(t.rect.test, q.r) + (q.deep > 1 ? ` Drawn ${q.deep} times deeper.` : '') + (drawings(t).some((s) => s.kind === 'top') ? ' (This sheet is a plan: read the bend as seen from the side.)' : '');
    }
    function sagPaint(x, t, box) {
      const q = strip(t);
      if (!q) return;
      const T = t.rect.test, { line, r, deep } = q, k = box.w / t.win.w, X = (u) => box.x + (u - t.win.u0) * k, Y = (v) => box.y + (v - t.win.v0) * k, m = V.sag.MATERIALS[T.mat];
      const worst = r.none ? 0 : r.sag[1], thick = Math.max(3, T.t * T.scale * k), N = 40;
      const curve = (sag, lower) => { x.beginPath(); for (let i = 0; i <= N; i++) { const s = i / N, d = Math.min(sag * deep, r.span * 0.6) * T.scale * V.sag.shape(T.held, s); x[i ? 'lineTo' : 'moveTo'](X(line.a[0] + (line.b[0] - line.a[0]) * s), Y(line.a[1] + (line.b[1] - line.a[1]) * s + d) + (lower || 0)); } };
      x.save(); x.lineCap = 'butt'; x.lineJoin = 'round';
      if (!r.none) {
        x.strokeStyle = `rgba(${BLUE},.9)`; x.lineWidth = Math.max(1.2, box.w * 0.0018); x.setLineDash([box.w * 0.01, box.w * 0.007]); curve(r.limit, thick / 2); x.stroke(); x.setLineDash([]);
        curve(worst); x.strokeStyle = RED; x.lineWidth = thick + Math.max(2, box.w * 0.004); x.stroke(); curve(worst); x.strokeStyle = m.fill.replace('.75', '1'); x.lineWidth = thick; x.stroke();
        curve(r.sag[0]); x.strokeStyle = RED; x.lineWidth = Math.max(1, box.w * 0.0014); x.stroke();
        if (T.load !== 'own') { const s = T.held === 'one' ? 1 : 0.5, d = Math.min(worst * deep, r.span * 0.6) * T.scale, px = X(line.a[0] + (line.b[0] - line.a[0]) * s), py = Y(line.a[1] + (line.b[1] - line.a[1]) * s + d) - thick / 2, l = box.w * 0.05; x.strokeStyle = x.fillStyle = RED; x.lineWidth = Math.max(2, box.w * 0.003); x.beginPath(); x.moveTo(px, py - l); x.lineTo(px, py - 3); x.stroke(); x.beginPath(); x.moveTo(px, py); x.lineTo(px - l * 0.16, py - l * 0.3); x.lineTo(px + l * 0.16, py - l * 0.3); x.fill(); }
      }
      const foot = Math.max(8, box.w * 0.02);        // what holds it
      x.fillStyle = RED;
      for (const [p, on] of [[line.a, true], [line.b, T.held === 'both']]) { if (!on) continue; const a = X(p[0]), b = Y(p[1]) + thick / 2 + 1; if (T.held === 'one') x.fillRect(a - foot * 0.5, b - thick - foot * 0.6, foot * 0.5, thick + foot * 1.2); else { x.beginPath(); x.moveTo(a, b); x.lineTo(a - foot * 0.6, b + foot); x.lineTo(a + foot * 0.6, b + foot); x.fill(); } }
      x.restore();
    }

    // ---------- on the sheet itself: the result, in red ------------------------------------------
    function paint(x, t, box, lv, onBoard) {
      const T = t.rect.test, k = box.w / t.win.w, X = (u) => box.x + (u - t.win.u0) * k, Y = (v) => box.y + (v - t.win.v0) * k;
      let text = '';
      if (T.kind === 'sag') { sagPaint(x, t, box); text = sagSays(t); } else if (T.kind === 'rain') {
        const running = onBoard && live && live.id === t.id && !live.done && !layer.hidden, old = kept.get(t.id), r = T.result;
        if (!running) {
          if (old && r && r.key === (live && live.id === t.id ? live.key : r.key)) { const s = old.g.cell * k; x.drawImage(old.pic, X(old.g.u0), Y(old.g.v0), old.g.w * s, old.g.h * s); }
          if (r) { for (const [u, v, n] of r.pools) { x.strokeStyle = `rgba(${BLUE},.95)`; x.lineWidth = Math.max(1.5, box.w * 0.003); x.beginPath(); x.arc(X(u), Y(v), Math.max(5, box.w * 0.012 + Math.sqrt(n) * 0.4), 0, 7); x.stroke(); } marks(x, X, Y, r, k, T.dry); } else if (T.dry) marks(x, X, Y, { leaks: [] }, k, T.dry);
        }
        text = rainSays(t);
      }
      if (lv === 'card' || (onBoard && t === current())) return;         // the bar says it while the sheet is in use
      const size = Math.max(9, Math.min(box.w * 0.021, 22));
      x.fillStyle = RED; x.font = `600 ${size}px system-ui, sans-serif`;
      const words = text.split(' '), rows = [''];
      for (const w of words) { if (x.measureText(`${rows[rows.length - 1]} ${w}`).width > box.w * 0.92) rows.push(w); else rows[rows.length - 1] += (rows[rows.length - 1] ? ' ' : '') + w; }
      rows.forEach((row, i) => x.fillText(row, box.x + box.w * 0.03, box.y + box.h - size * (0.9 + 1.3 * (rows.length - 1 - i))));
    }

    // ---------- the bar -----------------------------------------------------------------------
    const pick = (label, key, options, value) => { const s = el('select', { 'data-set': key, 'aria-label': label }, ...options.map(([v, text, off]) => el('option', { value: String(v), disabled: !!off, selected: String(v) === String(value) }, text))); return el('label', null, el('span', null, label), s); };
    function controls(t) {
      bar.hidden = !t || geo.hidden(t);
      if (bar.hidden) { barKey = ''; return; }
      const T = t.rect.test, says = T.kind === 'rain' ? rainSays(t) : sagSays(t), state = T.kind === 'rain' ? (live && live.id === t.id ? (live.done ? 'done' : live.paused ? 'paused' : 'on') : 'off') : '';
      const key = JSON.stringify([t.id, T.kind, T.from, T.hard, T.mat, T.t, T.scale, T.held, T.load, state, folded]);
      if (key !== barKey) {
        barKey = key;
        const at = bar.contains(document.activeElement) ? document.activeElement.dataset.set || document.activeElement.dataset.test : '';
        $('#testName').textContent = T.kind === 'rain' ? '🌧 Rain' : '⚖️ Sag';
        $('#testFold').setAttribute('aria-expanded', String(!folded));
        $('#testFold').textContent = folded ? 'Options ▸' : 'Options ▾';
        const S = V.sag, row = $('#testSet');
        row.hidden = folded;
        row.replaceChildren(...(T.kind === 'rain' ? [
          el('button', { type: 'button', 'data-test': 'run' }, state === 'on' ? '⏸ Pause' : state === 'paused' ? '▶ Go on' : '▶ Rain again'),
          pick('Rain comes from', 'from', [[1, 'the right'], [-1, 'the left']], T.from), pick('How hard', 'hard', [['light', 'Light'], ['steady', 'Steady'], ['storm', 'Storm']], T.hard),
        ] : [
          pick('Material', 'mat', Object.entries(S.MATERIALS).map(([id, m]) => [id, m.none ? `${m.name}: no figure found` : m.name, m.none]), T.mat), pick('Thick', 't', S.THICK.map(([n, v]) => [v, `${n}"`]), T.t),
          pick('Model scale', 'scale', S.SCALES.map(([n, v]) => [v, n]), T.scale), pick('Held at', 'held', Object.entries(S.HELD), T.held), pick('Carries', 'load', Object.entries(S.LOADS).map(([id, l]) => [id, l[0]]), T.load),
        ]));
        $('#testNote').textContent = (T.kind === 'rain' ? ['Teaches, does not prove. Drag “Keep dry” to the side that matters.', 'Every line is a solid barrier; materials and suction are left out.'] : ['Typical figures, not proof. Tap a line to test it.', `Low to high stiffness; slow creep is left out. A load sits on a strip ${S.WIDE}" wide.`]).slice(0, folded ? 1 : 2).join(' ');
        if (at) { const b = bar.querySelector(`[data-set="${at}"], [data-test="${at}"]`); if (b) b.focus(); }
      }
      if ($('#testSays').textContent !== says) $('#testSays').textContent = says;
    }
    bar.addEventListener('change', (e) => {
      const t = current(), k = e.target.dataset.set;
      if (!t || !k) return;
      const v = ['from', 't', 'scale'].includes(k) ? Number(e.target.value) : e.target.value, to = { [k]: v };
      if (k === 'from' && t.rect.test.dry && t.rect.test.dry.auto) to.dry = undefined;
      set(t, to);
      if (t.rect.test.kind === 'rain') begin(t);
      geo.draw();
    });
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button'), t = current();
      if (!b || !t) return;
      if (b.id === 'testFold') { folded = !folded; controls(t); return; }
      if (b.id === 'testOff') { live = null; kept.delete(t.id); geo.remove(t); return; }
      if (b.dataset.test === 'run') { if (live && !live.done) { live.paused = !live.paused; last = performance.now(); } else begin(t); geo.draw(); }
    });

    // ---------- touch: the dry mark is dragged; a tap picks the line to bend --------------------------
    function down(p) {                               // p: inches on the drawing in use. True when the mark was taken.
      const t = current(), T = t && t.rect.test, dry = T && T.kind === 'rain' && T.dry;
      if (!dry || geo.hidden(t)) return false;
      const near = 12 * t.win.w / geo.screenRect(t).body.w;
      if (p[0] < dry.u - near || p[0] > dry.u + dry.w + near || p[1] < dry.v - near || p[1] > dry.v + dry.h + near) return false;
      dragging = { t, off: [p[0] - dry.u, p[1] - dry.v] };
      return true;
    }
    function move(p) {
      const { t, off } = dragging, dry = t.rect.test.dry;
      t.rect = Object.assign({}, t.rect, { test: Object.assign({}, t.rect.test, { dry: { u: p[0] - off[0], v: p[1] - off[1], w: dry.w, h: dry.h } }) });
      geo.draw();
    }
    function up() { const t = dragging.t; dragging = null; geo.touch(t); begin(t); geo.draw(); }
    function tap(p) {
      const t = current();
      if (!t || t.rect.test.kind !== 'sag' || geo.hidden(t)) return false;
      const near = 22 * t.win.w / geo.screenRect(t).body.w, strokes = drawings(t).flatMap((q) => q.strokes || []).filter((s) => !s.h), best = strokes.map((s) => [V.tools.distance(p, s.pts), s]).sort((a, b) => a[0] - b[0])[0];
      if (!best || best[0] > near) return false;
      if (!V.sag.lineOf(best[1])) { geo.toast('Pick a line that is nearly straight.'); return true; }
      set(t, { line: best[1].id }); geo.draw();
      return true;
    }
    return { NAMES, FRESH, current, place, paint, down, move, up, tap, dragging: () => !!dragging, live: () => live, says: (t) => (t.rect.test.kind === 'rain' ? rainSays(t) : sagSays(t)), finish: () => { const t = sheetOf(live); if (t && !live.done) { while (live.sim.ticks() < RUN) live.sim.step(); finish(t); geo.draw(); } }, stop() { live = null; layer.hidden = true; } };
  };
})(window);
