/* Drawing on Vellum: the frame of a panel and what shows through it, as a viewport in CAD. A panel's size on the
   roll is rect.w by rect.h (640 by 460 until it is stretched). A drawing's window (win, in inches) can be slid and
   zoomed behind the frame: the model and the strokes move together, so a tracing stays on what it traces.
   rect.hand means the window was placed by hand, so it is not refitted when the model grows. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const LEAST = { w: 220, h: 150 }, MOST = { w: 3200, h: 2400 };
  const NARROW = 1, WIDE = 60000;                 // inches across the paper
  const GRID = { least: 0.125, most: 1200 };      // up to 100 ft a square
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

  // Stretch every sheet of a stack to w by h. A drawing keeps its scale: a bigger frame shows more of it.
  // was: Map of sheet -> { w, h, win } when the drag began.
  function stretch(was, w, h) {
    const to = { w: Math.round(clamp(w, LEAST.w, MOST.w)), h: Math.round(clamp(h, LEAST.h, MOST.h)) };
    for (const [s, from] of was) {
      s.rect = Object.assign({}, s.rect, to);
      const per = from.win && from.win.w / from.w;
      if (from.win) s.win = Object.assign({}, from.win, { w: to.w * per, h: to.h * per });
      if (s.kind !== 'view') s.rect.hand = true;
    }
    return to;
  }
  // Slide and zoom the window. du, dv in inches; about: the point (inches) that stays put; k > 1 comes closer.
  function shift(win, du, dv, k, about) {
    const w = clamp(win.w / (k || 1), NARROW, WIDE), f = w / win.w, p = about || [win.u0 + win.w / 2, win.v0 + win.h / 2];
    return { u0: p[0] - (p[0] - win.u0) * f - du, v0: p[1] - (p[1] - win.v0) * f - dv, w, h: win.h * f };
  }
  // The model moves under the drawing: the strokes keep their place on the screen and take the inches of the model
  // now under them, so they stay true to it. from: the window before, to: after (see shift).
  function carry(strokes, from, to) {
    const k = to.w / from.w, near = (n) => Math.round(n * 1000) / 1000;
    return strokes.map((s) => Object.assign({}, s, { pts: s.pts.map((p) => [near(to.u0 + (p[0] - from.u0) * k), near(to.v0 + (p[1] - from.v0) * k), ...p.slice(2)]) }, s.h ? { h: near(s.h * k) } : null, s.box ? { box: near(s.box * k) } : null));
  }
  // The window for a grid of this many inches: unchanged if 8 to 64 squares fit across it, or else zoomed to 24,
  // about the origin when that is in sight.
  function forGrid(win, step) {
    const squares = win.w / step;
    if (squares >= 8 && squares <= 64) return win;
    const seen = win.u0 < 0 && win.u0 + win.w > 0 && win.v0 < 0 && win.v0 + win.h > 0;
    return shift(win, 0, 0, win.w / (step * 24), seen ? [0, 0] : null);
  }
  const gridSize = (n, unit) => { const inches = Number(n) * (unit === 'ft' ? 12 : 1); return inches > 0 ? clamp(inches, GRID.least, GRID.most) : 0; };
  // The window grown (never shrunk) to the shape of its frame.
  function shape(win, aspect) {
    const w = Math.max(win.w, win.h * aspect), h = w / aspect;
    return { u0: win.u0 - (w - win.w) / 2, v0: win.v0 - (h - win.h) / 2, w, h };
  }
  // The smallest window of the frame's shape round all of these ({ u0, v0, w, h }), with a little room.
  function cover(boxes, aspect) {
    const u0 = Math.min(...boxes.map((b) => b.u0)), v0 = Math.min(...boxes.map((b) => b.v0));
    const u1 = Math.max(...boxes.map((b) => b.u0 + b.w)), v1 = Math.max(...boxes.map((b) => b.v0 + b.h));
    return shape({ u0, v0, w: Math.max(u1 - u0, NARROW), h: Math.max(v1 - v0, NARROW) }, aspect);
  }
  // How strongly the paper and the ink show. fade is the strength of the paper, 0.1 to 1.
  const paper = (rect) => (rect.see ? clamp(rect.fade === undefined ? 0.35 : rect.fade, 0.05, 1) : 1);
  const ink = (rect) => (rect.see ? Math.min(1, paper(rect) * 2 + 0.3) : 1);
  function fade(rect, strength) {
    const out = Object.assign({}, rect, { see: strength < 0.99, fade: Math.round(clamp(strength, 0.1, 1) * 100) / 100 });
    if (!out.see) delete out.fade;
    return out;
  }

  V.frame = { LEAST, MOST, GRID, carry, forGrid, gridSize, stretch, shift, shape, cover, paper, ink, fade };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
