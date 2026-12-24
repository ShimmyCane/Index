/* Drawing on Vellum: the rules of a print set, and how its page is painted. A set keeps its frame; its window is worked
   out from the page that is up and that page's scale, so traces stay put through any flipping. The rules are pure
   (tests/test_prints.js); features/prints.js uses them. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('../core/sheets.js');
  const PART = 10,
    MOST = 300;
  // Inches of the building on one inch of paper.
  const SCALES = [
    [1, 'Paper size, no scale'],
    [192, '1/16" = 1\'-0"'],
    [128, '3/32" = 1\'-0"'],
    [96, '1/8" = 1\'-0"'],
    [64, '3/16" = 1\'-0"'],
    [48, '1/4" = 1\'-0"'],
    [32, '3/8" = 1\'-0"'],
    [24, '1/2" = 1\'-0"'],
    [16, '3/4" = 1\'-0"'],
    [12, '1" = 1\'-0"'],
    [8, '1 1/2" = 1\'-0"'],
    [4, '3" = 1\'-0"'],
    [240, '1" = 20\''],
    [360, '1" = 30\''],
    [480, '1" = 40\''],
    [600, '1" = 50\''],
  ];
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const boxOf = (page) => ({ u0: 0, v0: 0, w: page.w * (page.k || 1), h: page.h * (page.k || 1) });
  const windowOf = (page, aspect) => V.sheets.shape(boxOf(page), aspect); // the page whole, in the middle of the frame
  const tracesOf = (list, set, pageId) => list.filter((t) => t.liesOn === set.id && t.page && V.sheets.shown(t) && (!pageId || t.page === pageId));
  // The page numbers (from 1) that have something drawn on their trace.
  const traced = (list, set, has) => set.set.pages.map((p, i) => (tracesOf(list, set, p.id).some(has) ? i + 1 : 0)).filter(Boolean);
  const parts = (count) => Array.from({ length: Math.ceil(count / PART) }, (_, i) => [i * PART + 1, Math.min(count, (i + 1) * PART)]);
  // A dragged box in the set's inches, as parts of the page [x, y, w, h] in 0..1. Null if too small to be meant.
  function snipBox(page, a, b) {
    const at = boxOf(page),
      in01 = (n) => Math.min(1, Math.max(0, n)),
      X = [a[0] / at.w, b[0] / at.w].map(in01),
      Y = [a[1] / at.h, b[1] / at.h].map(in01);
    const x = Math.min(...X),
      y = Math.min(...Y),
      w = Math.max(...X) - x,
      h = Math.max(...Y) - y;
    return w < 0.02 || h < 0.02 ? null : [x, y, w, h].map((n) => Math.round(n * 1e4) / 1e4);
  }
  const boxInches = (page, [x, y, w, h]) => {
    const at = boxOf(page);
    return { u0: x * at.w, v0: y * at.h, w: w * at.w, h: h * at.h };
  };
  // The number of a page's trace: C3 for page 3 of set C; C2.3 for page 3 of set C2.
  const traceNumber = (number, n) => (/\d$/.test(number || '') ? `${number}.${n}` : `${number || 'P'}${n}`);
  // The fields that turn a set to page n (from 0): [[id, fields], ...], the traces of that page with it.
  function turn(list, set, n) {
    const { pages, at } = set.set,
      to = Math.min(Math.max(n, 0), pages.length - 1);
    if (to === (at || 0)) return [];
    const window = windowOf(pages[to], set.w / set.h),
      place = { x: set.x, y: set.y, w: set.w, h: set.h, folded: !!set.folded, window };
    return [[set.id, { set: Object.assign({}, set.set, { at: to }), window }]].concat(tracesOf(list, set, pages[to].id).map((t) => [t.id, place]));
  }
  // The set's frame on the table for a first page: 900 on its long side.
  function frameFor(page) {
    const a = page.w / page.h;
    return a >= 1 ? { w: 900, h: Math.round(900 / a) } : { w: Math.round(900 * a), h: 900 };
  }
  const title = (s) => (s.set.pages.length > 1 ? `${s.set.name}, page ${(s.set.at || 0) + 1} of ${s.set.pages.length}` : s.set.name);

  V.pages = { PART, MOST, SCALES, r3, boxOf, windowOf, tracesOf, traced, parts, snipBox, boxInches, traceNumber, turn, frameFor, title };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = V;
    return;
  }

  // o: { box, win, dpr, images, missing }. snips: the sheets lifted off this set.
  function paint(c, s, o, snips) {
    const page = V.sheets.pageOf(s);
    if (!page) return;
    const at = boxOf(page),
      k = o.box.w / o.win.w,
      x = o.box.x + (at.u0 - o.win.u0) * k,
      y = o.box.y + (at.v0 - o.win.v0) * k,
      w = at.w * k,
      h = at.h * k;
    c.fillStyle = '#fff';
    c.fillRect(x, y, w, h);
    const got = o.images.page(page.id, Math.max(w, h) * o.dpr);
    if (!got.best && o.missing) o.missing.add(got.key);
    if (got.src) c.drawImage(got.src, x, y, w, h);
    else if (w > 90) {
      c.fillStyle = 'rgba(45, 42, 38, .6)';
      c.font = `${Math.min(Math.max(11, w / 34), 20)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillText(got.state === 'missing' ? 'This page is not on this device yet.' : 'Reading the page', x + w / 2, y + h / 2);
      c.textAlign = 'left';
    }
    const here = snips.filter((t) => t.snip.page === page.id);
    if (!here.length || w < 70) return;
    c.save();
    c.strokeStyle = c.fillStyle = '#c8462c';
    c.lineWidth = Math.max(1, Math.min(w / 500, 2.5));
    c.setLineDash([Math.max(3, w / 100), Math.max(2, w / 150)]);
    c.font = `700 ${Math.min(Math.max(9, w / 60), 16)}px system-ui, sans-serif`;
    for (const t of here) {
      const [bx, by, bw, bh] = t.snip.box;
      c.strokeRect(x + bx * w, y + by * h, bw * w, bh * h);
      if (w > 260) c.fillText(t.number || '', x + bx * w + 2, y + by * h - 4);
    }
    c.restore();
  }
  V.pages.paint = paint;
})(typeof window !== 'undefined' ? window : globalThis);
