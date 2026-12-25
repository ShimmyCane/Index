/* Drawing on Vellum: painting one sheet onto a canvas. Detail follows scale: text and fine grid are left out when
   they would be too small to read. Used for the live sheet and for the small stored pictures. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const INK = '#2d2a26', RED = '#c2461f', GREY = '#8d877b', PAPER = '#fffdf7';
  const FILL = { wood: '#e3c896', darkwood: '#bd935f', metal: '#c3ccd3', black: '#5a5550', red: '#de7a68', green: '#97c497', blue: '#9cc3e2', yellow: '#f2d278', white: '#f6f2e8', glass: 'rgba(130,185,220,0.42)' };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  // box = where the sheet body goes: { x, y, w, h }. win = the sheet window in inches.
  function paintDrawing(ctx, prims, win, box, opt) {
    const k = box.w / win.w;
    const P = (p) => [box.x + (p[0] - win.u0) * k, box.y + (p[1] - win.v0) * k];
    const weight = (n) => clamp(box.w * [0, 0.0016, 0.0025, 0.004][n || 1], [0, 0.6, 1, 1.5][n || 1], [0, 2, 3, 4.5][n || 1]);
    const path = (pts) => pts.forEach((p, i) => { const q = P(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
    const marked = opt.marked || new Set();
    const far = opt.level === 'card';
    const font = Math.max(9, box.w * 0.022);          // text on the paper grows with the sheet; not drawn smaller than 9 px
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const p of prims) {
      const red = p.id && marked.has(p.id);
      const ghost = opt.ghost;
      ctx.setLineDash(ghost ? [4, 4] : red ? [6, 4] : []);
      ctx.strokeStyle = ghost ? GREY : red ? RED : INK;
      ctx.lineWidth = weight(p.line);
      if (p.k === 'grid') {
        if (far || ghost || p.step * k < 7) continue;
        ctx.strokeStyle = 'rgba(120,150,170,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let u = Math.ceil(win.u0 / p.step) * p.step; u < win.u0 + win.w; u += p.step) { ctx.moveTo(P([u, 0])[0], box.y); ctx.lineTo(P([u, 0])[0], box.y + box.h); }
        for (let v = Math.ceil(win.v0 / p.step) * p.step; v < win.v0 + win.h; v += p.step) { ctx.moveTo(box.x, P([0, v])[1]); ctx.lineTo(box.x + box.w, P([0, v])[1]); }
        ctx.stroke();
        ctx.fillStyle = GREY;
        ctx.font = `${font * 0.8}px system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText(`grid ${V.formatLength(p.step)}`, box.x + box.w - font * 0.5, box.y + box.h - font * 0.5);
      } else if (p.k === 'guide') {
        if (!far && !ghost) {
          const y = P([win.u0, p.v])[1];
          ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(141,135,123,0.55)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(box.x + box.w * 0.04, y); ctx.lineTo(box.x + box.w * 0.96, y); ctx.stroke();
          ctx.fillStyle = GREY; ctx.font = `${font * 0.7}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.fillText(p.text, box.x + box.w * 0.04, y - font * 0.35);
        }
      } else if (p.k === 'label') {
        if (!far && !ghost) { ctx.fillStyle = GREY; ctx.font = `${font * 0.8}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.fillText(p.text, box.x + font * 0.5, box.y + box.h - font * 0.5); }
      } else if (p.k === 'cross') {
        const [x, y] = P(p.at), r = font * 0.5;
        ctx.strokeStyle = GREY; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
      } else if (p.k === 'poly') {
        ctx.beginPath();
        path(p.pts); ctx.closePath();
        for (const h of p.holes || []) { path(h); ctx.closePath(); }
        if (!ghost) { ctx.fillStyle = red ? 'rgba(222,90,50,0.55)' : FILL[p.color]; ctx.fill('evenodd'); }
        if (!ghost && p.cut) { ctx.fillStyle = 'rgba(45,42,38,0.38)'; ctx.fill('evenodd'); }      // cut through: darker, with a heavy line
        ctx.stroke();
      } else if (p.k === 'line') {
        ctx.beginPath(); path(p.pts); ctx.stroke();
      } else if (p.k === 'dim' && !far && !ghost) {
        const a = P(p.p1), b = P(p.p2), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
        const off = p.off * k;
        const A = [a[0] + n[0] * off, a[1] + n[1] * off], B = [b[0] + n[0] * off, b[1] + n[1] * off];
        ctx.strokeStyle = GREY;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const [from, to] of [[a, A], [b, B], [A, B]]) { ctx.moveTo(from[0], from[1]); ctx.lineTo(to[0], to[1]); }
        for (const e of [A, B]) { ctx.moveTo(e[0] - 3, e[1] + 3); ctx.lineTo(e[0] + 3, e[1] - 3); }
        ctx.stroke();
        let ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
        if (ang > Math.PI / 2 - 0.01 || ang < -Math.PI / 2 - 0.01) ang += Math.PI;
        ctx.save();
        ctx.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
        ctx.rotate(ang);
        ctx.fillStyle = INK;
        ctx.font = `${font}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(p.text, 0, -font * 0.25);
        ctx.restore();
      }
    }
    ctx.setLineDash([]);
  }

  // A dimension: a line between two screen points, a tick at each end, and its length in a tag above the middle.
  // f is the size of the sheet on the screen against the design size, so everything grows and shrinks with the view.
  // Returns the tag's box on the page, so a ✓ can sit beside it. Used by a reading and by a kept dimension.
  function paintDim(ctx, a, b, text, f) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1) return null;
    const n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len], tick = 9 * f, tf = Math.max(f, 0.625);      // the text is not drawn smaller than 10 px
    ctx.save();
    ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = Math.max(0.6, 2.5 * f); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    for (const q of [a, b]) { ctx.moveTo(q[0] - n[0] * tick, q[1] - n[1] * tick); ctx.lineTo(q[0] + n[0] * tick, q[1] + n[1] * tick); }
    ctx.stroke();
    ctx.font = `700 ${16 * tf}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 18 * tf, h = 28 * tf, x = (a[0] + b[0]) / 2 - w / 2, y = (a[1] + b[1]) / 2 - 26 * tf - h / 2;
    ctx.fillStyle = '#ffe3a8'; ctx.strokeStyle = '#2d2a26'; ctx.lineWidth = Math.max(0.6, 1.5 * f);
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8 * tf); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2d2a26'; ctx.fillText(text, x + w / 2, y + h / 2 + tf);
    ctx.restore();
    return { x, y, w, h };
  }

  function paintStrokes(ctx, strokes, win, box) {
    const k = box.w / win.w;
    const base = clamp(box.w * 0.0036, 1.2, 4);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes) {
      if (V.cad && V.cad.isItem(s)) {                     // text, a dimension or a hatch: Quick Detail's painter, in inches
        const { item, factor } = V.cad.detailItem(s);
        V.detail.paint(ctx, [item], factor, { x: box.x - win.u0 * k, y: box.y - win.v0 * k, k, alpha: ctx.globalAlpha * (s.built ? 0.3 : 1) });
        continue;
      }
      if (s.tool === 'scale' && s.pts.length > 1) {          // a kept measurement: a dimension, not a line
        const P = (p) => [box.x + (p[0] - win.u0) * k, box.y + (p[1] - win.v0) * k];
        const p0 = s.pts[0], p1 = s.pts[s.pts.length - 1];
        paintDim(ctx, P(p0), P(p1), V.formatLength(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])), k / V.designK);
        continue;
      }
      let t = V.tools && V.tools.lineOf(s);            // drawn with a tool from the table; without one, the red pencil
      const colour = V.cad && V.cad.colourOf(s.c), wide = (V.cad && V.cad.WEIGHTS[s.weight]) || 1;      // chosen with the CAD tools
      if (t) { if (colour || wide !== 1) t = Object.assign({}, t, { ink: colour || t.ink, w: t.w * wide }); toolLine(ctx, s, t, win, box, base); continue; }
      const keep = ctx.globalAlpha;
      ctx.strokeStyle = colour || (s.built ? 'rgba(194,70,31,0.25)' : RED);
      if (colour && s.built) ctx.globalAlpha = keep * 0.3;
      ctx.lineWidth = base * wide;
      if (s.built) { // one path, so a faded stroke stays faded where its pieces meet
        ctx.beginPath();
        s.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](box.x + (p[0] - win.u0) * k, box.y + (p[1] - win.v0) * k));
        ctx.stroke();
        ctx.globalAlpha = keep;
        continue;
      }
      for (let i = 1; i < s.pts.length; i++) {
        const a = s.pts[i - 1], b = s.pts[i];
        ctx.lineWidth = base * wide * (0.55 + (b[2] || 0.5));
        ctx.beginPath();
        ctx.moveTo(box.x + (a[0] - win.u0) * k, box.y + (a[1] - win.v0) * k);
        ctx.lineTo(box.x + (b[0] - win.u0) * k, box.y + (b[1] - win.v0) * k);
        ctx.stroke();
      }
    }
  }

  // Pencils follow the pressure and have a second, rougher pass; pens are even; a marker is one see-through band.
  function toolLine(ctx, s, t, win, box, base) {
    const k = box.w / win.w, x = (p) => box.x + (p[0] - win.u0) * k, y = (p) => box.y + (p[1] - win.v0) * k, w = base * t.w, keep = ctx.globalAlpha;
    const path = (off) => { ctx.beginPath(); s.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](x(p) + (off ? (((i * 37) % 7) / 7 - 0.5) * off : 0), y(p) + (off ? (((i * 53) % 5) / 5 - 0.5) * off : 0))); ctx.stroke(); };
    ctx.strokeStyle = t.ink;
    if (s.built) ctx.globalAlpha = keep * 0.3;        // already built from: faded, like the red ones
    if (!t.grain || s.built) { ctx.lineCap = t.clear ? 'butt' : 'round'; ctx.lineWidth = w; path(0); } else {
      for (let i = 1; i < s.pts.length; i++) { const a = s.pts[i - 1], b = s.pts[i]; ctx.lineWidth = w * (0.55 + (b[2] || 0.5)); ctx.beginPath(); ctx.moveTo(x(a), y(a)); ctx.lineTo(x(b), y(b)); ctx.stroke(); }
      if (box.w > 400) { ctx.globalAlpha = keep * 0.35; ctx.lineWidth = w * 0.6; path(w * 1.3); }
    }
    ctx.globalAlpha = keep; ctx.lineCap = 'round';
  }

  V.designK = 20;                                   // screen pixels per inch at which the sizes of dimensions, tags and tests are drawn: a laptop's fit
  Object.assign(V, { paintDrawing, paintStrokes, paintDim, PAPER, INK, RED });
})(window);
