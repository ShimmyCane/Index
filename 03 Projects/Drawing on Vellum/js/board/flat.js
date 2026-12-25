/* Drawing on Vellum: the model under a drawing: grid, ground line, parts with what is cut dark, and the overall sizes.
   What it shows comes from core/views.js; this only paints it, leaving out what would be too small to read. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const INK = V.paint.INK,
    RED = '#c2461f',
    GREY = '#827b6d';
  const FILL = {
    wood: '#ead3a6',
    darkwood: '#c9a273',
    metal: '#ccd4da',
    black: '#6b665f',
    red: '#e58d7d',
    green: '#a9cfa9',
    blue: '#aecde8',
    yellow: '#f5da8c',
    white: '#f8f5ec',
    glass: 'rgba(140, 192, 225, .38)',
  };
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const gridStep = (w) => (w <= 24 ? 1 : w <= 60 ? 2 : w <= 150 ? 6 : [12, 24, 60, 120, 240, 600].find((n) => w <= n * 25) || 1200);
  // The outlines a sheet shows, kept while the model and the cut stay the same.
  const seen = new WeakMap();
  function shapesOf(model, sheet) {
    if (!seen.has(model)) seen.set(model, new Map());
    const had = seen.get(model),
      key = `${sheet.kind}|${JSON.stringify(sheet.cut || null)}`;
    if (!had.has(key)) {
      const list = V.views.shapes(model, sheet).sort((a, b) => a.near - b.near),
        all = list.flatMap((s) => s.pts),
        low = (i) => all.reduce((m, p) => Math.min(m, p[i]), Infinity);
      const high = (i) => all.reduce((m, p) => Math.max(m, p[i]), -Infinity);
      had.set(key, { list, ends: all.length ? [low(0), low(1), high(0), high(1)] : null });
    }
    return had.get(key);
  }
  const at = (o) => {
    const k = o.box.w / o.win.w;
    return (u, v) => [o.box.x + (u - o.win.u0) * k, o.box.y + (v - o.win.v0) * k];
  };
  const typeOf = (o) => clamp(o.box.w * 0.02, 5, 20);

  function grid(c, sheet, o) {
    if (sheet.grid === 0) return;
    const step = sheet.grid || gridStep(o.win.w),
      k = o.box.w / o.win.w,
      P = at(o);
    if (step * k < 7) return;
    c.strokeStyle = 'rgba(96, 134, 150, .17)';
    c.lineWidth = 1;
    c.beginPath();
    for (let u = Math.ceil(o.win.u0 / step) * step; u < o.win.u0 + o.win.w; u += step) {
      const x = P(u, 0)[0];
      c.moveTo(x, o.box.y);
      c.lineTo(x, o.box.y + o.box.h);
    }
    for (let v = Math.ceil(o.win.v0 / step) * step; v < o.win.v0 + o.win.h; v += step) {
      const y = P(0, v)[1];
      c.moveTo(o.box.x, y);
      c.lineTo(o.box.x + o.box.w, y);
    }
    c.stroke();
    if (o.level === 'card') return;
    const f = typeOf(o) * 0.75;
    c.fillStyle = GREY;
    c.font = `${f}px system-ui, sans-serif`;
    c.textAlign = 'right';
    c.fillText(`Grid ${V.units.format(step)}`, o.box.x + o.box.w - f * 0.8, o.box.y + o.box.h - f * 0.8);
    c.textAlign = 'left';
  }
  function label(c, sheet, o) {
    const f = V.views.viewOf(sheet),
      said = [f && f.said, V.views.cutSaid(sheet)].filter(Boolean).join(' · ');
    if (!said || o.level === 'card') return;
    const t = typeOf(o) * 0.75;
    c.fillStyle = GREY;
    c.font = `${t}px system-ui, sans-serif`;
    c.fillText(said, o.box.x + t * 0.8, o.box.y + o.box.h - t * 0.8);
  }
  function part(c, s, pts, hole, P, how) {
    c.beginPath();
    for (const run of hole ? [pts, hole] : [pts]) {
      run.forEach((p, i) => {
        const q = P(p[0], p[1]);
        c[i ? 'lineTo' : 'moveTo'](q[0], q[1]);
      });
      c.closePath();
    }
    if (how.fill) {
      c.fillStyle = how.fill;
      c.fill('evenodd');
    }
    if (how.dark) {
      c.fillStyle = 'rgba(45, 42, 38, .42)';
      c.fill('evenodd');
    }
    c.setLineDash(how.dash || []);
    c.strokeStyle = how.ink;
    c.lineWidth = how.w;
    c.stroke();
    c.setLineDash([]);
  }
  // A size: two lines out to it, a tick at each end and the length along it. p, q on the screen; off: to the side, px.
  function size(c, p, q, off, text, o) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 24) return;
    const n = [-(q[1] - p[1]) / len, (q[0] - p[0]) / len],
      A = [p[0] + n[0] * off, p[1] + n[1] * off],
      B = [q[0] + n[0] * off, q[1] + n[1] * off],
      f = typeOf(o);
    c.strokeStyle = GREY;
    c.lineWidth = 1;
    c.beginPath();
    for (const [a, b] of [
      [p, A],
      [q, B],
      [A, B],
    ]) {
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
    }
    for (const e of [A, B]) {
      c.moveTo(e[0] - 3.5, e[1] + 3.5);
      c.lineTo(e[0] + 3.5, e[1] - 3.5);
    }
    c.stroke();
    let turn = Math.atan2(B[1] - A[1], B[0] - A[0]);
    if (turn > Math.PI / 2 - 0.01 || turn < -Math.PI / 2 - 0.01) turn += Math.PI;
    c.save();
    c.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
    c.rotate(turn);
    c.fillStyle = INK;
    c.font = `${f}px system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillText(text, 0, -f * 0.3);
    c.restore();
  }
  // now: what app.model() gives. red: how proposals are shown: 'fill', 'edge' (a dashed red edge) or '' (like the rest).
  function model(c, sheet, now, red, o) {
    const f = V.views.viewOf(sheet),
      P = at(o),
      far = o.level === 'card',
      thin = clamp(o.box.w * 0.0015, 0.5, 1.6),
      heavy = clamp(o.box.w * 0.0036, 1.3, 4);
    if (!f) return;
    c.lineJoin = c.lineCap = 'round';
    if (f.ground) {
      const a = P(o.win.u0 + o.win.w * 0.03, 0),
        b = P(o.win.u0 + o.win.w * 0.97, 0);
      c.strokeStyle = INK;
      c.lineWidth = heavy;
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
    }
    const { list, ends } = shapesOf(now.model, sheet),
      marked = (s) => !!red && (now.added.has(s.id) || now.changed.has(s.id)),
      plain = (s) => FILL[s.color] || FILL.wood;
    for (const s of list)
      part(
        c,
        s,
        s.pts,
        s.hole,
        P,
        marked(s) ? { fill: red === 'fill' ? 'rgba(222, 90, 50, .5)' : plain(s), ink: RED, w: thin * 1.3, dash: [6, 4] } : { fill: plain(s), ink: INK, w: thin },
      );
    for (const s of list)
      if (s.face)
        part(c, s, s.face, null, P, { fill: red === 'fill' && marked(s) ? 'rgba(222, 90, 50, .7)' : plain(s), dark: true, ink: marked(s) ? RED : INK, w: heavy });
    if (red && now.removed.length) for (const s of V.views.shapes({ parts: now.removed }, sheet)) part(c, s, s.pts, null, P, { ink: GREY, w: thin, dash: [4, 4] });
    if (far || !ends) return;
    const a = P(ends[0], ends[1]),
      b = P(ends[2], ends[3]),
      off = clamp(o.box.w * 0.05, 8, 60);
    size(c, [a[0], b[1]], b, off, V.units.format(ends[2] - ends[0]), o);
    size(c, a, [a[0], b[1]], off, V.units.format(ends[3] - ends[1]), o);
  }
  // Where x and y are 0 on a plan.
  function origin(c, o) {
    const [x, y] = at(o)(0, 0),
      r = 6;
    c.strokeStyle = GREY;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x + r, y);
    c.moveTo(x, y - r);
    c.lineTo(x, y + r);
    c.stroke();
  }
  // A few quiet words in the middle of an empty sheet.
  function hint(c, o, lines) {
    const f = clamp(o.box.w * 0.028, 11, 24);
    c.save();
    c.fillStyle = 'rgba(45, 42, 38, .5)';
    c.textAlign = 'center';
    lines.forEach((text, i) => {
      c.font = `${i ? 400 : 600} ${f}px system-ui, sans-serif`;
      c.fillText(text, o.box.x + o.box.w / 2, o.box.y + o.box.h / 2 + (i - (lines.length - 1) / 2) * f * 1.6);
    });
    c.restore();
  }

  V.flat = { gridStep, shapesOf, grid, label, model, origin, hint };
})(window);
