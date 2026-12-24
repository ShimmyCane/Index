/* Drawing on Vellum: what a touch picks, and what is done to what is picked. Items are never altered: each function
   gives new ones. Pure (tests/test_select.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./items.js'); require('./geometry.js'); }
  const G = V.geo, I = V.items;
  const closed = (a) => a.concat([a[0]]);
  // The item under a touch: the nearest within r inches, a later one winning a tie. What fills an area gives way to a
  // line on it, and a picture to everything.
  function at(list, p, r) {
    let best = null, least = Infinity;
    for (const it of list) {
      if (it.back) continue;
      const b = I.box(it);
      if (!b || p[0] < b[0] - r || p[0] > b[2] + r || p[1] < b[1] - r || p[1] > b[3] + r) continue;
      let d = it.kind === 'hatch' ? (G.inside(p, it.pts) ? 0 : G.distance(p, closed(it.pts))) : I.near(it, p);
      if (d > r) continue;
      if (it.kind === 'hatch') d = Math.max(d, r * 0.5);
      if (it.kind === 'picture') d = r;
      if (d <= least) { best = it; least = d; }
    }
    return best;
  }
  // Dragged left to right, a box takes what is wholly inside it; right to left, whatever it touches.
  function inBox(list, a, b) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), touching = b[0] < a[0];
    const has = (p) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1, ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
    const meets = (p, q) => ring.some((c, i) => i && G.crossing(p, q, ring[i - 1], c));
    return list.filter((it) => {
      const w = it.back ? null : I.box(it);
      if (!w || w[2] < x0 || w[0] > x1 || w[3] < y0 || w[1] > y1) return false;
      if (w[0] >= x0 && w[2] <= x1 && w[1] >= y0 && w[3] <= y1) return true;
      if (!touching) return false;
      const s = I.shape(it), areas = s.areas, runs = (it.kind === 'hatch' ? [] : s.paths).concat(areas.map(closed));
      return runs.some((pts) => pts.some(has) || pts.some((p, i) => i && meets(pts[i - 1], p))) || areas.some((q) => G.inside([x0, y0], q));
    });
  }
  // Everything in a group with any of these.
  function withGroups(list, some) {
    const ids = new Set(some.map((it) => it.id)), groups = new Set(some.map((it) => it.group).filter(Boolean));
    return list.filter((it) => ids.has(it.id) || (it.group && groups.has(it.group)));
  }
  const oneGroup = (some) => some.length > 1 && !!some[0].group && some.every((it) => it.group === some[0].group);
  // The angle, held to the nearest 15 degrees when it is within 4 of it.
  function steady(a) { const step = Math.PI / 12, to = Math.round(a / step) * step; return Math.abs(a - to) <= Math.PI / 45 ? to : a; }
  // Copies for the clipboard, without what ties them to where they came from.
  const TIES = ['id', 'sheet', 'project', 'updated', 'built', 'take', 'section', 'label'];
  const copy = (some) => some.map((it) => { const c = JSON.parse(JSON.stringify(it)); for (const k of TIES) delete c[k]; return c; });
  // New items from copies, moved by du, dv, with their groups kept together under new names.
  function paste(clip, du, dv, uid) {
    const groups = new Map();
    return clip.map((it) => {
      const c = Object.assign(I.transform(it, { du, dv }), { id: uid('i') });
      if (c.group) { if (!groups.has(c.group)) groups.set(c.group, uid('g')); c.group = groups.get(c.group); }
      return c;
    });
  }
  // How far to move a box so that it lies in the window, when none of it does: to the middle.
  function intoView(b, win) {
    const out = b && (b[2] < win.u0 || b[0] > win.u0 + win.w || b[3] < win.v0 || b[1] > win.v0 + win.h);
    return out ? [win.u0 + win.w / 2 - (b[0] + b[2]) / 2, win.v0 + win.h / 2 - (b[1] + b[3]) / 2] : [0, 0];
  }
  V.select = { at, inBox, withGroups, oneGroup, steady, copy, paste, intoView };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
