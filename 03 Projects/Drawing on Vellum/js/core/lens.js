/* Drawing on Vellum: a lens. A call-out bubble on a section shows a detail sheet inside it when you come close. The detail
   keeps the bubble: sheet.lenses = [{ on: the sheet the bubble is on, u, v, rx, ry: the bubble in that sheet's inches, fit }].
   Drawn in place (the detail's lines lie in the bubble, at the same inches) it shows where it is; drawn elsewhere (fit) it
   is scaled into the bubble. Pure (tests/test_lens.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./items.js'); require('./geometry.js'); require('./numbers.js'); require('./sheets.js'); }
  const G = V.geo, r4 = G.r4;
  const FROM = 80, FULL = 130;                      // the bubble's size on screen, in pixels, as the detail comes up

  const inside = (l, p) => ((p[0] - l.u) / l.rx) ** 2 + ((p[1] - l.v) / l.ry) ** 2 <= 1;
  const strength = (px) => Math.min(1, Math.max(0, (px - FROM) / (FULL - FROM)));
  // Was this drawing (its box, or null) made in the bubble? Its middle is inside, and it is not much bigger than it.
  const inPlace = (b, l) => !!b && inside(l, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]) && b[2] - b[0] <= l.rx * 2.5 && b[3] - b[1] <= l.ry * 2.5;
  // The part of the detail's own inches that fills the box round the bubble. b: the box of its items.
  function view(b, l) {
    if (!l.fit || !b) return { u0: l.u - l.rx, v0: l.v - l.ry, w: l.rx * 2, h: l.ry * 2 };
    const aspect = l.rx / l.ry, w = Math.max((b[2] - b[0]) * 1.15, (b[3] - b[1]) * 1.15 * aspect, 0.01), h = w / aspect;
    return { u0: (b[0] + b[2]) / 2 - w / 2, v0: (b[1] + b[3]) / 2 - h / 2, w, h };
  }
  // A point of the bubble's sheet in the detail's inches, and back; k is detail inches for one of the sheet's.
  function through(b, l) {
    const win = view(b, l), k = win.w / (l.rx * 2);
    return { k, win, to: (p) => [win.u0 + (p[0] - l.u + l.rx) * k, win.v0 + (p[1] - l.v + l.ry) * k].concat(p.slice(2)),
      from: (p) => [l.u - l.rx + (p[0] - win.u0) / k, l.v - l.ry + (p[1] - win.v0) / k].concat(p.slice(2)) };
  }
  // A bubble from a loop or a closed area, or from a drag from its middle outwards.
  function around(poly) { const [a, b, c, d] = G.boxOf(poly); return { u: r4((a + c) / 2), v: r4((b + d) / 2), rx: r4((c - a) / 2), ry: r4((d - b) / 2) }; }
  function circle(c, to) { const r = r4(G.dist(c, to)); return { u: r4(c[0]), v: r4(c[1]), rx: r, ry: r }; }
  // The bubble's sheet changed its inches: at() maps a point, k is how much bigger.
  function map(l, at, k) { const [u, v] = at([l.u, l.v]); return Object.assign({}, l, { u: r4(u), v: r4(v), rx: r4(l.rx * k), ry: r4(l.ry * k) }); }
  const same = (a, b) => a.on === b.on && Math.hypot(a.u - b.u, a.v - b.v) < Math.min(a.rx, a.ry) / 2;
  // The number for a new detail under this one: F1 gives F1.1, F1.2; F gives F1, F2.
  function nextUnder(number, used) {
    const x = V.numbers.parse(number);
    if (!x || x.n.length > 3) return null;
    const stem = x.n.length ? `${x.l}${x.n.join('.')}.` : x.l, taken = new Set(used.map(String));
    for (let i = 1; i < 1000; i++) if (!taken.has(stem + i)) return stem + i;
    return null;
  }

  // ---------- among the sheets -------------------------------------------------------------------------
  // The details shown in bubbles on this sheet: [{ sheet, lens }], the smallest bubble last, so it lies on top.
  function on(list, host) {
    const out = list.filter((d) => d.lenses && d.id !== host.id
      && V.sheets.shown(d)).flatMap((sheet) => sheet.lenses.filter((l) => l.on === host.id).map((lens) => ({ sheet, lens })));
    return out.sort((a, b) => b.lens.rx * b.lens.ry - a.lens.rx * a.lens.ry);
  }
  // The one at a point of the sheet, at least `least` pixels across, on it or on a sheet it lies with. k: pixels for an inch.
  function at(list, s, p, k, least) {
    for (const q of V.sheets.stack(list, s)) {
      const got = on(list, q).reverse().find(({ lens }) => inside(lens, p) && 2 * Math.max(lens.rx, lens.ry) * k >= (least || 0));
      if (got) return got;
    }
    return null;
  }
  // Fields to change, [[id, fields]], so that this detail and no other shows in the bubble. b: the box of its items.
  function link(list, detail, mark, b) {
    const out = unlink(list, mark).filter(([id]) => id !== detail.id), kept = (detail.lenses || []).filter((l) => !same(l, mark));
    return out.concat([[detail.id, { lenses: kept.concat([Object.assign({}, mark, { fit: !!b && !inPlace(b, mark) })]) }]]);
  }
  function unlink(list, mark) {
    return list.filter((d) => (d.lenses || []).some((l) => same(l, mark))).map((d) => { const left = d.lenses.filter((l) => !same(l, mark));
      return [d.id, { lenses: left.length ? left : null }]; });
  }
  // A new sheet for a bubble. Its paper is the bubble's own inches, with a little round it.
  function detail(list, host, mark, o) {
    const side = r4(Math.max(mark.rx, mark.ry) * 2.15),
      number = nextUnder(host.number, list.filter((s) => !s.deleted).map((s) => s.number)) || V.numbers.next(list.map((s) => s.number));
    const w = 440, h = 440, spot = V.sheets.freeSpot(list.filter(V.sheets.shown), { w, h, x: host.x + V.sheets.size(host).w + 40, y: host.y });
    return Object.assign(V.sheets.make(Object.assign({ kind: 'detail', name: '', number, w, h, z: V.sheets.topZ(list) + 1 }, spot)), {
      window: { u0: r4(mark.u - side / 2), v0: r4(mark.v - side / 2), w: side, h: side }, placed: true, lenses: [Object.assign({}, mark, { on: host.id, fit: false })] }, o);
  }

  V.lens = { FROM, FULL, inside, strength, inPlace, view, through, around, circle, map, same, nextUnder, on, at, link, unlink, detail };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
