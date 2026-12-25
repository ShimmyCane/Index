/* Drawing on Vellum: how the table is looked at. A camera is { x, y, zoom }: the place on the table at the board's upper
   left, and screen pixels for each table unit. Only arithmetic, so Node can test it (tests/test_board.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('../core/sheets.js');
  const S = V.sheets,
    LEAST = 0.03,
    MOST = 12;
  const NEAR = 24,
    FAR = 0.5; // in full screen: how much closer or further than the whole sheet
  const BAR_LEAST = 14,
    FOLDED = { w: 96, bar: 22 }; // pixels, so a name can be read and pressed from far away
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const none = { left: 0, top: 0, right: 0, bottom: 0 };

  const toTable = (c, x, y) => [c.x + x / c.zoom, c.y + y / c.zoom];
  const toScreen = (c, x, y) => [(x - c.x) * c.zoom, (y - c.y) * c.zoom];
  // The box round a list of sheets on the table: { x0, y0, x1, y1 }.
  function bounds(list) {
    return {
      x0: Math.min(...list.map((s) => s.x)),
      y0: Math.min(...list.map((s) => s.y)),
      x1: Math.max(...list.map((s) => s.x + S.size(s).w)),
      y1: Math.max(...list.map((s) => s.y + S.size(s).h)),
    };
  }
  // The camera that shows a box in what the bars leave free. size: the board { w, h }; room: px covered on each side.
  function fit(box, size, room, pad) {
    const r = Object.assign({}, none, room),
      edge = pad === undefined ? 16 : pad;
    const w = Math.max(80, size.w - r.left - r.right - 2 * edge),
      h = Math.max(80, size.h - r.top - r.bottom - 2 * edge);
    const zoom = clamp(Math.min(w / (box.x1 - box.x0), h / (box.y1 - box.y0)), LEAST, MOST);
    const cx = r.left + edge + w / 2,
      cy = r.top + edge + h / 2;
    return { zoom, x: (box.x0 + box.x1) / 2 - cx / zoom, y: (box.y0 + box.y1) / 2 - cy / zoom };
  }
  const fitSheets = (list, size, room) => fit(bounds(list), size, room);
  // One sheet without its bar, as large as fits.
  const fitBody = (s, size, room) => fit({ x0: s.x, y0: s.y + S.BAR, x1: s.x + s.w, y1: s.y + S.BAR + s.h }, size, room, 6);
  // Closer by k about a point of the screen that stays put. limits: { least, most }.
  function zoomBy(c, k, at, limits) {
    const l = limits || { least: LEAST, most: MOST },
      zoom = clamp(c.zoom * k, l.least, l.most),
      p = toTable(c, at[0], at[1]);
    return { zoom, x: p[0] - at[0] / zoom, y: p[1] - at[1] / zoom };
  }
  // Two fingers: what was under their middle stays under it. from, to: { c: [x, y], d }.
  function pinch(c, from, to, limits) {
    const z = zoomBy(c, to.d / from.d, from.c, limits);
    return { zoom: z.zoom, x: z.x - (to.c[0] - from.c[0]) / z.zoom, y: z.y - (to.c[1] - from.c[1]) / z.zoom };
  }
  const limitsIn = (fitted) => ({ least: fitted.zoom * FAR, most: fitted.zoom * NEAR });
  const between = (a, b, t) => {
    // evenly to the eye: the zoom by ratio, the middle with it
    const zoom = a.zoom * Math.pow(b.zoom / a.zoom, t);
    const f = Math.abs(b.zoom - a.zoom) < 1e-9 * a.zoom ? t : (1 / a.zoom - 1 / zoom) / (1 / a.zoom - 1 / b.zoom);
    return { zoom, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };

  // Where a sheet is on the screen, on whole device pixels, so a kept picture and a line being drawn agree exactly.
  function frame(c, s, dpr, whole) {
    const near = (n) => Math.round(n * dpr) / dpr,
      [x0, y0] = toScreen(c, s.x, s.y),
      folded = !!s.folded && !whole;
    const x = near(x0),
      y = near(y0),
      w = folded ? Math.max(S.TAB * c.zoom, FOLDED.w) : s.w * c.zoom;
    const bar = near(Math.max(S.BAR * c.zoom, folded ? FOLDED.bar : BAR_LEAST)),
      h = folded ? 0 : s.h * c.zoom;
    if (whole) {
      const by = near((s.y + S.BAR - c.y) * c.zoom);
      return { x, y: by, w, h, bar: 0, folded, body: { x, y: by, w, h } };
    }
    // From far away the bar stays readable: it then lies over the top of the drawing, and pushes nothing down.
    const top = folded ? bar : near(S.BAR * c.zoom);
    return { x, y, w, h: top + h, bar, folded, body: { x, y: y + top, w, h } };
  }
  const seen = (f, size) => f.x < size.w && f.y < size.h && f.x + f.w > 0 && f.y + f.h > 0;
  // The fold arrow, at the right of the bar. None on a very small sheet.
  const foldWide = (f) => (f.w >= 96 && f.bar >= 12 ? clamp(f.bar * 1.3, 22, 48) : 0);
  // What a touch lands on; list is lowest first. The arrow is at least 44 px for a finger, reaching above a thin bar.
  function hit(list, at, c, dpr, whole) {
    const [x, y] = at;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i],
        f = frame(c, s, dpr, whole),
        arrow = whole ? 0 : foldWide(f),
        tall = Math.max(44, f.bar);
      const fold = arrow && x >= f.x + f.w - Math.max(arrow, Math.min(44, f.w / 3)) && x <= f.x + f.w && y >= f.y + f.bar - tall && y < f.y + f.bar;
      if (fold && (y >= f.y || !list.some((q) => q !== s && inFrame(frame(c, q, dpr, whole), x, y)))) return { sheet: s, part: 'fold' };
      if (inFrame(f, x, y)) return { sheet: s, part: y < f.y + f.bar ? 'bar' : 'body' };
    }
    return null;
  }
  const inFrame = (f, x, y) => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h;
  // A corner to stretch by: [-1 or 1, -1 or 1], or null. Outside the paper, so the drawing is never covered.
  function corner(f, x, y, reach) {
    if (f.folded || f.w < 120) return null;
    const dx = x < f.x ? -1 : x > f.x + f.w ? 1 : 0,
      dy = y < f.y ? -1 : y > f.y + f.h ? 1 : 0,
      cx = x < f.x + f.w / 2 ? -1 : 1;
    const px = cx < 0 ? f.x : f.x + f.w,
      py = f.y + f.h;
    if (dy < 0 || (!dx && !dy) || Math.abs(x - px) > reach || Math.abs(y - py) > reach) return null;
    return [cx, 1];
  }
  // The fields of a sheet stretched by dx, dy table units at a corner. A drawing keeps its scale and shows more; a print
  // set keeps its shape. The other side stays where it is.
  function stretch(s, side, dx, dy) {
    const keep = s.set ? s.w / s.h : 0;
    let w = clamp(s.w + dx * side[0], S.LEAST.w, S.MOST.w),
      h = clamp(s.h + dy, S.LEAST.h, S.MOST.h);
    if (keep) {
      w = clamp(Math.max(w, h * keep), Math.max(S.LEAST.w, S.LEAST.h * keep), Math.min(S.MOST.w, S.MOST.h * keep));
      h = w / keep;
    }
    w = Math.round(w);
    h = Math.round(h);
    const out = { w, h };
    if (side[0] < 0) out.x = s.x + s.w - w;
    if (s.kind === 'view' || !s.window) return out;
    const per = s.window.w / s.w;
    if (keep) return Object.assign(out, { window: S.shape(s.window, w / h) });
    return Object.assign(out, { placed: true, window: { u0: side[0] < 0 ? s.window.u0 - (w - s.w) * per : s.window.u0, v0: s.window.v0, w: w * per, h: h * per } });
  }

  V.camera = {
    LEAST,
    MOST,
    toTable,
    toScreen,
    bounds,
    fit,
    fitSheets,
    fitBody,
    zoomBy,
    pinch,
    limitsIn,
    between,
    frame,
    seen,
    foldWide,
    hit,
    corner,
    stretch,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
