/* Drawing on Vellum: painting one sheet onto a canvas. Detail follows scale: text too small to read is left out,
   and line weights are kept readable. Used for the live sheet and for the small stored pictures. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const INK = '#2d2a26', RED = '#c2461f', GREY = '#8d877b', PAPER = '#fffdf7';
  const FILL = { floor: '#f4ecd8', solid: '#e6d7b8', wall: '#efe7d4', cut: INK, glass: 'rgba(120,175,215,0.45)' };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const MIN_TEXT = 6; // screen px

  // box = where the sheet body goes: { x, y, w, h }. win = the sheet window in inches.
  function paintDrawing(ctx, prims, win, box, opt) {
    const k = box.w / win.w;
    const P = (p) => [box.x + (p[0] - win.u0) * k, box.y + (p[1] - win.v0) * k];
    const weight = (n) => clamp([0, 0.35, 0.7, 1.2][n || 1] * k, [0, 0.6, 1, 1.5][n || 1], [0, 1.6, 2.6, 4][n || 1]);
    const path = (pts) => pts.forEach((p, i) => { const q = P(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
    const marked = opt.marked || new Set();
    const far = opt.level === 'card';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const p of prims) {
      const red = p.id && marked.has(p.id);
      const ghost = opt.ghost;
      ctx.setLineDash(ghost ? [4, 4] : p.dash || red ? [6, 4] : []);
      ctx.strokeStyle = ghost ? GREY : red ? RED : INK;
      ctx.lineWidth = weight(p.line);
      if (p.k === 'poly') {
        ctx.beginPath();
        path(p.pts); ctx.closePath();
        for (const h of p.holes || []) { path(h); ctx.closePath(); }
        if (p.fill && !ghost) { ctx.fillStyle = red ? (p.fill === 'cut' ? RED : 'rgba(194,70,31,0.22)') : FILL[p.fill]; ctx.fill('evenodd'); }
        if (p.line || ghost) ctx.stroke();
      } else if (p.k === 'line') {
        ctx.beginPath(); path(p.pts); ctx.stroke();
      } else if (p.k === 'arc' && !far) {
        const c = P(p.c);
        ctx.beginPath(); ctx.arc(c[0], c[1], p.r * k, p.a0, p.a1, p.a1 < p.a0); ctx.stroke();
      } else if (p.k === 'text' && !far && p.size * k >= MIN_TEXT) {
        const at = P(p.at);
        ctx.fillStyle = red ? RED : INK;
        ctx.font = `${Math.min(p.size * k, 20)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(p.text, at[0], at[1]);
      } else if (p.k === 'dim' && !far && 6 * k >= MIN_TEXT) {
        const a = P(p.p1), b = P(p.p2), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
        const off = p.off * k;
        const A = [a[0] + n[0] * off, a[1] + n[1] * off], B = [b[0] + n[0] * off, b[1] + n[1] * off];
        ctx.setLineDash([]);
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
        ctx.font = `${Math.min(6 * k, 18)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(p.text, 0, -3);
        ctx.restore();
      }
    }
    ctx.setLineDash([]);
  }

  function paintStrokes(ctx, strokes, win, box) {
    const k = box.w / win.w;
    const base = clamp(0.7 * k, 1.2, 3.5);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes) {
      ctx.strokeStyle = s.built ? 'rgba(194,70,31,0.28)' : RED;
      for (let i = 1; i < s.pts.length; i++) {
        const a = s.pts[i - 1], b = s.pts[i];
        ctx.lineWidth = base * (0.55 + (b[2] || 0.5));
        ctx.beginPath();
        ctx.moveTo(box.x + (a[0] - win.u0) * k, box.y + (a[1] - win.v0) * k);
        ctx.lineTo(box.x + (b[0] - win.u0) * k, box.y + (b[1] - win.v0) * k);
        ctx.stroke();
      }
    }
  }

  Object.assign(V, { paintDrawing, paintStrokes, PAPER, INK, RED });
})(window);
