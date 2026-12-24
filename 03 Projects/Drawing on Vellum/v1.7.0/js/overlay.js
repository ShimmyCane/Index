/* Drawing on Vellum: trace paper. A sheet laid over another (rect.on = the base sheet's id) shares its place on
   the roll and its window in inches, so the two origins coincide and the lines match. They move and fold as one.
   All of it lives in sheet.rect and sheet.win, which are saved and synced as they are. No DOM, so Node can test it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const dims = (s) => ({ w: s.rect.w || 640, h: s.rect.h || 460 });
  const aspect = (s) => dims(s).w / dims(s).h;
  const MEASURED = new Set(['front', 'side', 'top']);
  const shown = (s) => !!s && !(s.rect && (s.rect.deleted || s.rect.archived));
  const flat = (s) => shown(s) && s.kind !== 'view';
  // The sheet this one lies on, if it is there to be seen. A missing or hidden base leaves a sheet on its own.
  const base = (sheets, s) => (s.rect.on && sheets.find((b) => b !== s && b.id === s.rect.on && shown(b) && !b.rect.on)) || null;
  // The base first, then what lies on it, bottom first.
  function stack(sheets, s) {
    const b = base(sheets, s) || s;
    if (b.rect.on) return [b];
    return [b].concat(sheets.filter((q) => q !== b && shown(q) && q.rect.on === b.id).sort((x, y) => (x.rect.z || 0) - (y.rect.z || 0)));
  }
  // The smallest window of the frame's shape that holds every window and point given.
  function union(boxes, ASPECT) {
    const u0 = Math.min(...boxes.map((b) => b.u0)), v0 = Math.min(...boxes.map((b) => b.v0));
    const u1 = Math.max(...boxes.map((b) => b.u0 + b.w)), v1 = Math.max(...boxes.map((b) => b.v0 + b.h));
    const w = Math.max(u1 - u0, (v1 - v0) * ASPECT), h = w / ASPECT;
    return { u0: (u0 + u1 - w) / 2, v0: (v0 + v1 - h) / 2, w, h };
  }
  const same = (a, b) => ['u0', 'v0', 'w', 'h'].every((k) => Math.abs(a[k] - b[k]) < 0.001);
  // Keeps every stack together: one place, folded or not as one, layers above the base, one window.
  // Returns the sheets that changed, so they can be saved.
  function settle(sheets) {
    const out = new Set();
    for (const b of sheets) {
      if (!shown(b) || b.rect.on) continue;
      const all = stack(sheets, b);
      if (all.length < 2) continue;
      const windows = all.filter((s) => s.win && flat(s)), hand = all.some((s) => s.rect.hand);
      const win = windows.length ? union(windows.map((s) => s.win), aspect(b)) : null;
      let top = b.rect.z || 0;
      for (const s of all) {
        if (win && s.win && flat(s) && !same(s.win, win)) { s.win = Object.assign({}, win); out.add(s); }
        if (hand && flat(s) && !s.rect.hand) { s.rect = Object.assign({}, s.rect, { hand: true }); out.add(s); }
        if (s === b) continue;
        const { w, h } = dims(b);
        if (dims(s).w !== w || dims(s).h !== h) { s.rect = Object.assign({}, s.rect, { w, h }); out.add(s); }
        const to = { x: b.rect.x, y: b.rect.y, folded: !!b.rect.folded, z: (s.rect.z || 0) > top ? s.rect.z : top + 1 };
        top = to.z;
        if (s.rect.x !== to.x || s.rect.y !== to.y || !!s.rect.folded !== to.folded || s.rect.z !== to.z) { s.rect = Object.assign({}, s.rect, to); out.add(s); }
      }
    }
    return [...out];
  }
  // May this sheet go on that one? Returns the sheet it would really lie on, or null.
  function target(sheets, s, onto) {
    if (!shown(s) || !shown(onto)) return null;
    const b = base(sheets, onto) || onto;
    return b === s || base(sheets, s) === b ? null : b;
  }
  // Lays s (with anything already on it) over onto. The paper grows if a stroke would fall off it; no stroke moves.
  function lay(sheets, s, onto) {
    const b = target(sheets, s, onto);
    if (!b) return [];
    const carried = base(sheets, s) ? [s] : stack(sheets, s);
    let top = stack(sheets, b).reduce((m, q) => Math.max(m, q.rect.z || 0), sheets.reduce((m, q) => Math.max(m, q.rect.z || 0), 0));
    const marks = carried.flatMap((q) => q.strokes || []).flatMap((k) => k.pts).map((p) => ({ u0: p[0], v0: p[1], w: 0, h: 0 }));
    // The inches of the drawing already there; on a 3-D view alone, those of the sheet laid on it.
    const first = stack(sheets, b).find(flat) || carried.find(flat);
    const win = first ? union([first.win].concat(marks), aspect(b)) : null;
    for (const q of carried) q.rect = Object.assign({}, q.rect, dims(b), { on: b.id, see: true, z: ++top, x: b.rect.x, y: b.rect.y, folded: !!b.rect.folded });
    if (win) for (const q of stack(sheets, b).filter(flat)) q.win = Object.assign({}, win);
    return stack(sheets, b);
  }
  // Takes a layer off, solid again, to the place given.
  function lift(s, spot) {
    const rect = Object.assign({}, s.rect, { see: false, x: spot[0], y: spot[1] });
    delete rect.on;
    s.rect = rect;
  }
  // Bring a whole stack to the top with s uppermost (the base stays underneath). Returns the sheets that changed.
  function raise(sheets, s) {
    const all = stack(sheets, s);
    const order = all.filter((q) => q !== s || q === all[0]).concat(s === all[0] ? [] : [s]);
    const list = sheets.slice().sort((a, b) => (a.rect.z || 0) - (b.rect.z || 0));
    const inOrder = order.every((q, i) => !i || list.indexOf(q) > list.indexOf(order[i - 1]));
    const covered = list.slice(list.indexOf(order[0]) + 1).some((t) => !order.includes(t) && order.some((q) => V.board.overlaps(q, t)));
    if (inOrder && !covered) return [];
    let z = V.board.nextZ(sheets);
    for (const q of order) q.rect = Object.assign({}, q.rect, { z: z++ });
    return order;
  }
  // The layers of one stack in a new order, bottom first. The new bottom sheet is the base; the rest lie on it.
  function reorder(sheets, ids) {
    const all = ids.map((id) => sheets.find((s) => s.id === id)).filter(Boolean);
    if (all.length < 2) return [];
    const base = all[0], from = Math.min(...all.map((s) => s.rect.z || 0));
    all.forEach((s, i) => {
      const rect = Object.assign({}, s.rect, { see: i > 0, z: from + i });
      if (i) rect.on = base.id; else delete rect.on;
      s.rect = rect;
    });
    return all;
  }
  const differ = (a, b) => MEASURED.has(a.kind) && MEASURED.has(b.kind) && a.kind !== b.kind;
  // What a layer's title adds: what it lies on, and a warning if the two look from different sides.
  function note(sheets, s) {
    const b = base(sheets, s);
    if (!b) return '';
    return ` · on ${b.letter || b.name}${differ(s, b) ? ' (views differ)' : ''}`;
  }

  V.overlay = { base, stack, settle, target, lay, lift, reorder, raise, differ, note };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
