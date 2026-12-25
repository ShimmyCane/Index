/* Drawing on Vellum: the table. One large table with edges; it grows when a sheet or a view comes near one and
   draws back when it leaves. The tools lie along its right and lower edges and the toolchest stands in the upper
   right corner, and they move with the edges. The measures are pure (tests/test_table.js); painting needs a page.
   Everything is in board units, like the sheets (js/board.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const HOME = { x0: -90, y0: -90, x1: 1650, y1: 1224 };      // the table when it is empty: room for four sheets
  const NEAR = { left: 90, top: 90, right: 330, bottom: 190 };  // clear table kept round the sheets: the tools lie right and below
  const SURFACES = { green: ['Green cover', '#93a896'], maple: ['Maple', '#dcb884'], ivory: ['Ivory cover', '#ddd6c1'] };
  const surfaceOf = (id) => (SURFACES[id] ? id : 'green');
  const CHEST = { w: 168, h: 196 };

  // The table these sheets need.
  function want(sheets) {
    if (!sheets.length) return Object.assign({}, HOME);
    const b = V.board.bounds(sheets);
    return { x0: Math.min(HOME.x0, b.x0 - NEAR.left), y0: Math.min(HOME.y0, b.y0 - NEAR.top), x1: Math.max(HOME.x1, b.x1 + NEAR.right), y1: Math.max(HOME.y1, b.y1 + NEAR.bottom) };
  }
  // One step of the edges towards where they should be. Returns true while they still move.
  function ease(now, to, share) {
    let moving = false;
    for (const k of ['x0', 'y0', 'x1', 'y1']) {
      const d = to[k] - now[k];
      if (!d) continue;
      if (share >= 1 || Math.abs(d) < 0.6) now[k] = to[k]; else { now[k] += d * share; moving = true; }
    }
    return moving;
  }
  const chestAt = (t) => ({ x: t.x1 - CHEST.w - 46, y: t.y0 + 40, w: CHEST.w, h: CHEST.h });
  const SIZE = 1.25;                                // a tool's length on the table, times 170 units
  // Where each tool lies: [id, x, y, turned by].
  function spots(t) {
    const x = t.x1 - 268, y = t.y0 + 290, b = t.y1 - 84, l = t.x0 + 80;
    const down = [['h2', 6, 0.05], ['hb', -8, -0.04], ['b2', 10, 0.06], ['red', -4, -0.05], ['fine', 8, 0.03], ['bold', -6, -0.05], ['marker', 4, 0.04]].map(([id, dx, a], i) => [id, x + dx, y + i * 56, a]);
    const along = [['scale', 0, 0, -0.04], ['curve', 262, 6, 0.08], ['tri', 520, 22, -0.03], ['shield', 742, 0, 0.12], ['brush', 930, -4, -0.05], ['rubber', 1196, 2, -0.16]].map(([id, dx, dy, a]) => [id, l + dx, b + dy, a]);
    return down.concat(along);
  }
  // The tool at a point of the board, or 'chest', or null. near: how far off a finger may be, in board units.
  function touch(t, p, near) {
    const c = chestAt(t);
    if (p[0] >= c.x - near && p[0] <= c.x + c.w + near && p[1] >= c.y - near && p[1] <= c.y + c.h + near) return 'chest';
    let best = null, least = near;
    for (const [id, x, y, a] of spots(t)) {
      const dx = (p[0] - x) / SIZE, dy = (p[1] - y) / SIZE, u = dx * Math.cos(a) + dy * Math.sin(a), v = dy * Math.cos(a) - dx * Math.sin(a), [l, top, r, b] = BOXES[id] || BOXES.pen;
      const off = Math.hypot(Math.max(l - u, 0, u - r), Math.max(top - v, 0, v - b)) * SIZE;
      if (off < least || (off === 0 && least > 0)) { best = id; least = off; }
    }
    return best;
  }
  const BOXES = { pen: [0, -8, 168, 8], tri: [0, -48, 140, 34], curve: [-2, -28, 152, 32], scale: [0, -13, 168, 13], rubber: [0, -14, 74, 14], shield: [0, -25, 96, 25], brush: [0, -8, 174, 33], marker: [0, -11, 140, 11] };

  V.table = { HOME, NEAR, SURFACES, surfaceOf, want, ease, spots, touch, chestAt, SIZE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = V; return; }

  const { tile, seeded } = V.tools, clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  let grain = null, wood = null;
  const GRAIN = () => grain || (grain = tile(420, 420, (c, w, h) => { const r = seeded(9); for (let i = 0; i < 26000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '20,40,30' : '255,255,255'},${r() * 0.09})`; c.fillRect(r() * w, r() * h, 1.2, 1.2); } }));
  const WOOD = () => wood || (wood = tile(900, 640, (c, w, h) => {
    const r = seeded(5);
    for (let p = 0; p < 5; p++) {
      const y0 = p * h / 5, tone = 212 + r() * 14;
      c.fillStyle = `rgb(${tone + 12},${tone - 24},${tone - 74})`; c.fillRect(0, y0, w, h / 5);
      for (let i = 0; i < 46; i++) { const y = y0 + r() * h / 5, a = 1 + r() * 5, f = Math.PI * 2 * Math.ceil(r() * 2) / w, q = r() * 9; c.strokeStyle = `rgba(140,88,40,${0.04 + r() * 0.13})`; c.lineWidth = 0.5 + r() * 1.5; c.beginPath(); for (let x = 0; x <= w; x += 20) c.lineTo(x, clamp(y + Math.sin(x * f + q) * a, y0, y0 + h / 5)); c.stroke(); }
      c.fillStyle = 'rgba(90,52,20,.45)'; c.fillRect(0, y0, w, 1.4);
    }
  }));
  const FLOOR = '#6f736e';
  // c is in page pixels; view is { x, y, z }. calm: a sheet fills the screen, so only the surface shows.
  function paint(c, t, size, view, surface, calm) {
    const z = view.z, X = (x) => (x - view.x) * z, Y = (y) => (y - view.y) * z, kind = surfaceOf(surface);
    const x = X(t.x0), y = Y(t.y0), w = (t.x1 - t.x0) * z, h = (t.y1 - t.y0) * z;
    const inside = x < -30 && y < -30 && x + w > size.w + 30 && y + h > size.h + 30;
    if (!inside && !calm) {                         // the floor, and the table's shadow on it
      c.fillStyle = FLOOR; c.fillRect(0, 0, size.w, size.h);
      for (let i = 6; i > 0; i--) { const o = i * 9 * clamp(z, 0.25, 1.2); c.fillStyle = 'rgba(22,22,16,.075)'; c.fillRect(x - o * 0.6, y - o * 0.2, w + o * 1.2, h + o * 1.7); }
      const deep = clamp(16 * z, 5, 26), g = c.createLinearGradient(0, y + h, 0, y + h + deep); g.addColorStop(0, '#b07c4a'); g.addColorStop(1, '#6b4526');
      c.fillStyle = g; c.fillRect(x, y + h - 1, w, deep + 1);               // the front edge, seen from above
    }
    c.save();
    if (!calm) { c.beginPath(); c.rect(x, y, w, h); c.clip(); }
    c.fillStyle = SURFACES[kind][1]; c.fillRect(0, 0, size.w, size.h);
    const k = Math.max(z, 0.3);                       // the grain, tied to the table
    c.save(); c.translate(X(0), Y(0)); c.scale(k, k); c.fillStyle = c.createPattern(kind === 'maple' ? WOOD() : GRAIN(), 'repeat'); c.fillRect(-X(0) / k, -Y(0) / k, size.w / k, size.h / k); c.restore();
    const cx = X(t.x0 + (t.x1 - t.x0) * 0.32), cy = Y(t.y0 + (t.y1 - t.y0) * 0.12), far = Math.max(w, h) * 0.95, light = c.createRadialGradient(cx, cy, 10, cx, cy, Math.max(far, 200));
    light.addColorStop(0, 'rgba(255,250,225,.30)'); light.addColorStop(0.55, 'rgba(255,250,225,0)'); light.addColorStop(1, 'rgba(30,30,20,.20)');
    c.fillStyle = light; c.fillRect(0, 0, size.w, size.h);
    c.restore();
    if (inside || calm) return;
    const lip = clamp(11 * z, 3, 16);                 // hardwood lipping
    c.strokeStyle = kind === 'maple' ? '#8f6234' : '#b9793f'; c.lineWidth = lip; c.strokeRect(x + lip / 2, y + lip / 2, w - lip, h - lip);
    c.strokeStyle = 'rgba(255,240,205,.5)'; c.lineWidth = 1; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
    c.strokeStyle = 'rgba(60,34,12,.45)'; c.strokeRect(x + lip, y + lip, w - 2 * lip, h - 2 * lip);
  }
  // The toolchest and the tools. held: the one in the hand, whose place is empty.
  function things(c, t, view, held) {
    if (view.z < 0.09) return;
    c.save(); c.scale(view.z, view.z); c.translate(-view.x, -view.y);
    const b = chestAt(t);
    c.fillStyle = 'rgba(20,15,8,.14)'; for (let i = 4; i > 0; i--) c.fillRect(b.x - i, b.y + 4, b.w + i * 5, b.h + i * 4);
    const top = c.createLinearGradient(b.x, 0, b.x + b.w, 0); top.addColorStop(0, '#8d5c34'); top.addColorStop(1, '#6d4425');
    c.fillStyle = top; c.fillRect(b.x, b.y, b.w, b.h); c.strokeStyle = '#4b2d16'; c.lineWidth = 2; c.strokeRect(b.x, b.y, b.w, b.h);
    const n = 6, each = (b.h - 14) / n;
    for (let i = 0; i < n; i++) {
      const y = b.y + 8 + i * each;
      c.fillStyle = '#bd8653'; c.fillRect(b.x + 9, y, b.w - 18, each - 5); c.fillStyle = 'rgba(255,225,170,.5)'; c.fillRect(b.x + 9, y, b.w - 18, 1.6); c.fillStyle = 'rgba(60,35,10,.45)'; c.fillRect(b.x + 9, y + each - 6.5, b.w - 18, 1.6);
      c.fillStyle = 'rgba(60,35,10,.55)'; c.fillRect(b.x + b.w / 2 - 20, y + 13, 40, 3); c.fillStyle = '#ead79f'; c.fillRect(b.x + b.w / 2 - 20, y + 8, 40, 6);
    }
    for (const [id, x, y, a] of spots(t)) (id === held ? V.tools.place : V.tools.put)(c, id, x, y, a, SIZE);
    c.restore();
  }
  // The table with all that lies on it. While the view keeps still (a line is being drawn) it is a kept picture, which
  // is many times quicker than painting it again. sharp: screen pixels to a page pixel.
  let kept = null, seen = '';
  function draw(c, t, size, view, surface, calm, held, sharp) {
    const all = (q) => { q.imageSmoothingQuality = 'low'; paint(q, t, size, view, surface, calm); if (!calm) things(q, t, view, held); };
    const key = JSON.stringify([t, size, view, surface, calm, held, sharp]);
    if (key !== seen) { seen = key; kept = null; c.save(); all(c); c.restore(); return; }
    if (!kept) kept = tile(Math.round(size.w * sharp), Math.round(size.h * sharp), (q) => { q.scale(sharp, sharp); all(q); });
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(kept, 0, 0); c.restore();
  }
  Object.assign(V.table, { paint, things, draw });
})(typeof window !== 'undefined' ? window : globalThis);
