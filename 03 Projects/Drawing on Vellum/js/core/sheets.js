/* Drawing on Vellum: what a sheet is. A new sheet, its frame and window, and how sheets lie on each other.
   Table units place a sheet (x, y, w, h); its window ({ u0, v0, w, h }, inches) says what shows in the frame.
   u goes right, v goes down. Pure: each function returns fields to change, [[id, fields], ...], and alters nothing. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const BAR = 34, TAB = 320, W = 640, H = 460;
  const LEAST = { w: 220, h: 150 }, MOST = { w: 3200, h: 2400 };
  const KINDS = {                                  // name; view: which way it looks; drawing: it can be drawn on
    blank: { name: 'Not defined yet', drawing: true },
    plan: { name: 'Plan', view: 'top', drawing: true },
    rcp: { name: 'Reflected ceiling plan', view: 'top', drawing: true },
    front: { name: 'Front elevation', view: 'front', drawing: true },
    side: { name: 'Side elevation', view: 'side', drawing: true },
    section: { name: 'Section', view: 'front', drawing: true },
    detail: { name: 'Detail', drawing: true },
    sketch: { name: 'Sketch', drawing: true },
    prints: { name: 'Print set' },
    view: { name: '3-D view' },
  };
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const kindOf = (s) => KINDS[s.kind] || KINDS.blank;
  const isDrawing = (s) => !!kindOf(s).drawing;
  const shown = (s) => !!s && !s.deleted && !s.archived;
  const size = (s) => (s.folded ? { w: TAB, h: BAR } : { w: s.w, h: s.h + BAR });
  const zOf = (s) => s.z || 0;
  const byHeight = (list) => list.slice().sort((a, b) => zOf(a) - zOf(b));       // the lowest first
  const topZ = (list) => list.reduce((m, s) => Math.max(m, zOf(s)), 0);
  const title = (s) => [s.number, s.name || (s.number ? '' : kindOf(s).name)].filter(Boolean).join(' · ');
  function overlaps(a, b) {
    const A = size(a), B = size(b);
    return a.x < b.x + B.w && b.x < a.x + A.w && a.y < b.y + B.h && b.y < a.y + A.h;
  }
  // The first empty place for a w by h sheet, filling rows from (x, y).
  function freeSpot(list, o) {
    const { w = W, h = H, x = 0, y = 0, across = 3 } = o || {};
    for (let row = 0; ; row++) for (let col = 0; col < across; col++) {
      const spot = { x: x + col * (w + 40), y: y + row * (h + BAR + 46), w, h };
      if (!list.some((s) => overlaps(spot, s))) return { x: spot.x, y: spot.y };
    }
  }
  function make(o) {
    const w = o.w || W, h = o.h || H, wide = o.wide || 40, high = wide * h / w, v = V.views && kindOf(o).view;
    const ground = v === 'front' || v === 'side';
    const base = { kind: 'blank', number: '', name: '', x: 0, y: 0, z: 1, w, h };
    return Object.assign(base, { window: { u0: -wide / 2, v0: ground ? -high * 0.86 : -high / 2, w: wide, h: high } }, omit(o, ['wide']));
  }
  const omit = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k, v]) => !keys.includes(k) && v !== undefined));

  // ---------- windows ------------------------------------------------------------------------------
  const aspect = (s) => s.w / s.h;
  // Grown, never shrunk, to the shape of the frame.
  function shape(win, asp) {
    const w = Math.max(win.w, win.h * asp), h = w / asp;
    return { u0: win.u0 - (w - win.w) / 2, v0: win.v0 - (h - win.h) / 2, w, h };
  }
  function cover(boxes, asp) {
    const u0 = Math.min(...boxes.map((b) => b.u0)), v0 = Math.min(...boxes.map((b) => b.v0));
    const u1 = Math.max(...boxes.map((b) => b.u0 + b.w)), v1 = Math.max(...boxes.map((b) => b.v0 + b.h));
    return shape({ u0, v0, w: Math.max(u1 - u0, 1), h: Math.max(v1 - v0, 1) }, asp);
  }
  // Slide by du, dv inches and come k times closer about a point that stays put.
  function shift(win, du, dv, k, about) {
    const w = clamp(win.w / (k || 1), 1, 60000), f = w / win.w, p = about || [win.u0 + win.w / 2, win.v0 + win.h / 2];
    return { u0: p[0] - (p[0] - win.u0) * f - du, v0: p[1] - (p[1] - win.v0) * f - dv, w, h: win.h * f };
  }

  // ---------- stacks: sheets laid on one base share its place and its window ---------------------------
  // liesOn is always the bottom sheet of the stack. A print set's trace (page) shows with its page only.
  const base = (list, s) => (s.liesOn && list.find((b) => b.id === s.liesOn && b !== s && shown(b) && !b.liesOn)) || null;
  function stack(list, s) {
    const b = base(list, s) || s;
    return b.liesOn && b !== s ? [b] : [b].concat(byHeight(list.filter((q) => q !== b && shown(q) && q.liesOn === b.id)));
  }
  const pageOf = (s) => (s.set ? s.set.pages[clamp(s.set.at || 0, 0, s.set.pages.length - 1)] : null);
  // What is on the table: not archived or deleted, and no trace whose page is turned.
  function visible(list) {
    const out = list.filter(shown);
    return out.filter((s) => {
      if (!s.page || !s.liesOn) return true;
      const b = out.find((q) => q.id === s.liesOn);
      return !!b && (!b.set || pageOf(b).id === s.page);
    });
  }
  // Fields that belong to the whole stack: changed on one, changed on all.
  const SHARED = ['x', 'y', 'w', 'h', 'folded', 'window', 'placed'];
  function together(list, s, fields) {
    const common = Object.fromEntries(Object.entries(fields).filter(([k]) => SHARED.includes(k)));
    return stack(list, s).map((q) => {
      const own = q === s || q.id === s.id ? fields : common;
      return [q.id, q.kind === 'view' ? omit(own, ['window', 'placed']) : own];
    }).filter(([, f]) => Object.keys(f).length);
  }
  const canLay = (list, s, onto) => {
    if (!shown(s) || !shown(onto) || s === onto || s.set) return null;
    const b = base(list, onto) || onto;
    return b === s || s.liesOn === b.id ? null : b;
  };
  // Lay s, and what lies on it, over onto. Windows become one that shows both.
  function lay(list, s, onto) {
    const b = canLay(list, s, onto);
    if (!b) return [];
    const carried = s.liesOn ? [s] : stack(list, s), there = stack(list, b);
    const drawn = there.filter((q) => q.kind !== 'view'), first = drawn[0] || carried.find((q) => q.kind !== 'view');
    const window = first ? shape(first.window, aspect(b)) : undefined;
    let z = topZ(list);
    const place = { x: b.x, y: b.y, w: b.w, h: b.h, folded: !!b.folded, liesOn: b.id };
    return carried.map((q) => [q.id, omit(Object.assign({}, place, { opacity: q.opacity === undefined ? 0.35 : q.opacity,
      z: ++z, window: q.kind === 'view' ? undefined : window }), [])]);
  }
  const lift = (list, s) => [[s.id, Object.assign({ liesOn: null, opacity: null, page: null, z: topZ(list) + 1 },
    freeSpot(list.filter(shown), { w: s.w, h: s.h, x: s.x + s.w + 40, y: s.y }))]];
  // The stack to the top, with s uppermost and the base still underneath. Nothing if it is there already.
  function raise(list, s) {
    const all = stack(list, s), order = all.filter((q) => q !== s || q === all[0]).concat(s === all[0] ? [] : [s]);
    const sorted = byHeight(list.filter(shown));
    const right = order.every((q, i) => !i || sorted.indexOf(q) > sorted.indexOf(order[i - 1]));
    if (right && !sorted.slice(sorted.indexOf(order[0]) + 1).some((t) => !order.includes(t) && order.some((q) => overlaps(q, t)))) return [];
    let z = topZ(list);
    return order.map((q) => [q.id, { z: ++z }]);
  }
  // A new order for one stack, lowest first. The new bottom sheet becomes the base.
  function reorder(list, ids) {
    const all = ids.map((id) => list.find((s) => s.id === id)).filter(Boolean), z = Math.min(...all.map(zOf));
    return all.map((s, i) => [s.id, { z: z + i, order: i, liesOn: i ? all[0].id : null, opacity: i ? (s.opacity || 0.35) : null }]);
  }

  V.sheets = {
    BAR, TAB, W, H, LEAST, MOST, KINDS, SHARED, kindOf, isDrawing, shown, size, byHeight, topZ, title, overlaps, freeSpot, make, aspect,
    shape, cover, shift, base, stack, pageOf, visible, together, canLay, lay, lift, raise, reorder,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
