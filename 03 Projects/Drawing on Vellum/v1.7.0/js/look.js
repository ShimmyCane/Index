/* Drawing on Vellum: what a sheet is made of and how it has aged. Vellum, Mylar or trace, each with its own texture,
   slightly torn edges (the same ones every time, from the sheet's own id), creases with use, a soft shadow that
   grows when the sheet is lifted, the shading on its back and the ghosts of rubbed-out lines.
   outline() is pure (tests/test_table.js); the rest paints. A sheet's paper is made once and kept as a picture. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const PAPERS = {
    vellum: { name: 'Vellum', fill: [252, 248, 236], old: [234, 214, 168], tex: 0.75, tear: 1, fold: 1, say: 'warm, a little rough' },
    mylar: { name: 'Mylar', fill: [240, 246, 247], old: [220, 230, 228], tex: 0.1, tear: 0.35, fold: 0, say: 'smooth film, hardly tears' },
    trace: { name: 'Trace', fill: [253, 240, 194], old: [240, 206, 124], tex: 0.6, tear: 1.25, fold: 1.3, say: 'thin yellow paper, tears easily' },
  };
  const paperOf = (s) => (s.rect.test ? 'mylar' : PAPERS[s.rect.paper] ? s.rect.paper : 'vellum');
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), mix = (a, b, t) => a + (b - a) * t;
  const seeded = (s) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const seedOf = (id) => { let h = 2166136261; for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h % 1000003 + 1; };

  // The edge of a sheet w by h: nearly straight, with nicks and tears that grow with age. Never outside its frame.
  // The upper edge is under the name strip, so it stays straight. Returns { pts, cuts }.
  function outline(w, h, age, tear, seed) {
    const r = seeded(seed), pts = [[0, 0]], cuts = [], sides = [[w, 0, 0, 1, h], [w, h, -1, 0, w], [0, h, 0, -1, h]];
    for (const [x, y, dx, dy, len] of sides) {
      const rips = [];
      for (let i = 0; i < 5; i++) { const at = 0.06 + r() * 0.88, need = 0.12 + r() * 0.95, deep = 6 + r() * 26; if (age * tear > need) rips.push([at * len, deep * clamp((age * tear - need) * 2.2, 0.25, 1.3)]); }
      rips.sort((a, b) => a[0] - b[0]);
      let ri = 0;
      for (let d = 0; d < len; d += 9) {
        const j = r() * (0.5 + age * tear * 1.8);    // inwards from the side
        pts.push([x + dx * d - dy * j, y + dy * d + dx * j]);
        if (ri < rips.length && d >= rips[ri][0] && d + 6 < len) {
          const deep = rips[ri++][1], lean = (r() - 0.5) * deep * 0.8, at = (along, into) => [clamp(x + dx * along - dy * into, 0, w), clamp(y + dy * along + dx * into, 0, h)];
          const mid = at(d + lean * 0.3 + 2, deep * 0.5), tip = at(d + lean, deep);
          pts.push(mid, tip, at(d + lean * 0.3 + 4, deep * 0.5), at(d + 5.5, 0)); cuts.push([mid, tip]);
        }
      }
    }
    return { pts, cuts };
  }

  V.look = { PAPERS, paperOf, outline, seedOf };
  if (typeof module !== 'undefined' && module.exports) { module.exports = V; return; }

  const { tile } = V.tools;
  let fibres = null;
  const FIBRES = () => fibres || (fibres = tile(420, 420, (c, w, h) => {
    const r = seeded(3);
    for (let i = 0; i < 1500; i++) { c.strokeStyle = `rgba(${r() > 0.5 ? '120,100,60' : '255,255,250'},${0.05 + r() * 0.12})`; c.lineWidth = 0.4 + r() * 0.8; const x = r() * w, y = r() * h, a = r() * 7, l = 4 + r() * 16; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.6) * l * 1.6, y + Math.sin(a + 0.6) * l * 1.6); c.stroke(); }
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(90,75,45,${r() * 0.07})`; c.fillRect(r() * w, r() * h, 1, 1); }
  }));
  const path = (pts, k) => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0] * k, q[1] * k) : p.moveTo(q[0] * k, q[1] * k))); p.closePath(); return p; };

  // One made sheet of paper: its picture, and its outline in the units of the board.
  const KEEP = 14, SHARP = 1.25, skins = new Map();
  function skin(type, w, h, age, seed) {
    const key = `${type}|${w}|${h}|${age}|${seed}`, had = skins.get(key);
    if (had) { skins.delete(key); skins.set(key, had); return had; }        // the last used go last
    const P = PAPERS[type], { pts, cuts } = outline(w, h, age, P.tear, seed), r = seeded(seed + 50), k = Math.min(SHARP, 2000 / Math.max(w, h)), edge = path(pts, 1);
    const tone = P.fill.map((n, i) => Math.round(mix(n, P.old[i], clamp(age - 0.25, 0, 1) * 0.8)));
    const canvas = tile(Math.ceil(w * k), Math.ceil(h * k), (c) => {
      c.scale(k, k);
      c.save(); c.clip(edge);
      c.fillStyle = `rgb(${tone.join(',')})`; c.fillRect(0, 0, w, h);
      c.globalAlpha = P.tex; c.fillStyle = c.createPattern(FIBRES(), 'repeat'); c.fillRect(0, 0, w, h); c.globalAlpha = 1;
      if (type === 'mylar') { const g = c.createLinearGradient(0, 0, w, h); [[0, 'rgba(255,255,255,.7)'], [0.35, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,.55)'], [0.62, 'rgba(255,255,255,0)'], [1, 'rgba(120,150,165,.16)']].forEach(([n, q]) => g.addColorStop(n, q)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      for (let i = 0; i < Math.round((age - 0.15) * 7 * P.fold); i++) {      // creases
        const x = r() * w, y = r() * h, a = r() * 3.1, l = 40 + r() * w * 0.5;
        for (const [off, col] of [[0, 'rgba(95,72,35,.13)'], [1.4, 'rgba(255,255,248,.6)']]) { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l + off); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l + off); c.stroke(); }
      }
      if (P.fold) for (const [x0, y0, x1, y1, a] of [[0, 0, 60, 0, 0.16], [w, 0, w - 60, 0, 0.16], [0, h, 0, h - 60, 0.2]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(130,92,35,${age * a})`); g.addColorStop(1, 'rgba(130,92,35,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }   // handled edges
      c.restore();
      c.strokeStyle = type === 'mylar' ? 'rgba(70,90,100,.7)' : 'rgba(110,88,50,.62)'; c.lineWidth = 1.2; c.stroke(edge);
      for (const [a, b] of cuts) { c.strokeStyle = 'rgba(255,255,250,.9)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(a[0] - 1.2, a[1]); c.lineTo(b[0] - 1, b[1]); c.stroke(); }
      if (age > 0.45 && P.fold) {                    // a turned corner, at the lower left
        const n = 10 + age * 24; c.fillStyle = 'rgba(30,25,15,.25)'; c.beginPath(); c.moveTo(n, h); c.lineTo(n - 4, h - n + 5); c.lineTo(0, h - n); c.closePath(); c.fill();
        c.fillStyle = `rgb(${tone.map((t) => Math.round(t * 0.93)).join(',')})`; c.beginPath(); c.moveTo(n, h); c.lineTo(n - 1, h - n + 1); c.lineTo(0, h - n); c.closePath(); c.fill(); c.strokeStyle = 'rgba(100,80,45,.6)'; c.lineWidth = 0.8; c.stroke();
      }
    });
    const out = { canvas, edge, w, h };
    skins.set(key, out);
    if (skins.size > KEEP) skins.delete(skins.keys().next().value);
    return out;
  }
  const skinOf = (s, revision) => { const d = V.board.dims(s); return skin(paperOf(s), d.w, d.h, V.marks.age(s, revision), seedOf(s.id)); };
  // Lays the paper in the box and keeps the pen inside its torn edge.
  function lay(c, s, box, alpha, revision) {
    const q = skinOf(s, revision), kx = box.w / q.w, ky = box.h / q.h;
    const keep = c.imageSmoothingQuality;
    c.globalAlpha = alpha;
    c.imageSmoothingQuality = kx < 0.7 ? 'high' : 'low';      // enlarged, it needs no care, and it is painted for every point of a line
    c.drawImage(q.canvas, box.x, box.y, box.w, box.h);
    c.globalAlpha = 1; c.imageSmoothingQuality = keep;
    c.translate(box.x, box.y); c.scale(kx, ky); c.clip(q.edge); c.scale(1 / kx, 1 / ky); c.translate(-box.x, -box.y);
  }
  // The same paper once more, half see-through, over what was drawn on the other side of it.
  function veil(c, s, box, alpha, revision) { c.save(); c.globalAlpha = alpha; c.drawImage(skinOf(s, revision).canvas, box.x, box.y, box.w, box.h); c.restore(); }
  // A line round the torn edge, for the sheet in use.
  function rim(c, s, box, colour, width, revision, behind) {
    const q = skinOf(s, revision), k = box.w / q.w;
    c.save();
    if (behind) { c.translate(2 * box.x + box.w, 0); c.scale(-1, 1); }
    c.translate(box.x, box.y); c.scale(k, k); c.strokeStyle = colour; c.lineWidth = width / k; c.lineJoin = 'round'; c.stroke(q.edge); c.restore();
  }

  // ---------- shadow: one soft square, stretched by its corners -------------------------------------
  const S = 96, IN = 32;                           // the picture is S square, the soft part IN wide on each side
  let soft = null;
  const softly = () => soft || (soft = tile(S, S, (c) => { c.shadowColor = '#17150e'; c.shadowBlur = IN * 0.92; c.shadowOffsetX = 1000; c.fillStyle = '#000'; c.fillRect(IN - 1000, IN, S - 2 * IN, S - 2 * IN); }));
  // lift: 0.7 lying flat, up to 7 carried. Only outside the sheet, so what is see-through is not darkened by it.
  function shadow(c, x, y, w, h, z, lift) {
    const e = Math.max(3, (5 + lift * 5) * z), dx = (1.5 + lift * 2.2) * z, dy = (2.5 + lift * 4.2) * z, img = softly();
    c.save();
    c.beginPath(); c.rect(x - 4 * e - 20, y - 4 * e - 20, w + 8 * e + 40 + dx, h + 8 * e + 40 + dy); c.rect(x, y, w, h); c.clip('evenodd');
    c.globalAlpha = Math.max(0.3, 0.62 - lift * 0.045);
    const X = x + dx - e, Y = y + dy - e, W = w + 2 * e, H = h + 2 * e, d = Math.min(2 * e, W / 2, H / 2), m = S - 2 * IN;
    const xs = [[0, IN * 2 - 8, X, d], [IN * 2 - 8, m - 2 * IN + 16, X + d, W - 2 * d], [S - IN * 2 + 8, IN * 2 - 8, X + W - d, d]], ys = [[0, IN * 2 - 8, Y, d], [IN * 2 - 8, 1, Y + d, H - 2 * d], [S - IN * 2 + 8, IN * 2 - 8, Y + H - d, d]];
    for (const [sx, sw, tx, tw] of xs) for (const [sy, sh, ty, th] of ys) if (tw > 0 && th > 0) c.drawImage(img, sx, sy, Math.max(1, sw), Math.max(1, sh), tx, ty, tw, th);
    c.restore();
  }
  // The edges of the sheets under the top one, peeping out at the right and below.
  function pile(c, x, y, w, h, z, many) {
    for (let i = Math.min(many, 4); i > 0; i--) { const o = i * Math.max(1.4, 2.4 * z); c.fillStyle = i % 2 ? '#e6dfcb' : '#f3eedd'; c.strokeStyle = 'rgba(80,66,40,.55)'; c.lineWidth = 0.8; c.fillRect(x + o, y + o, w, h); c.strokeRect(x + o, y + o, w, h); }
  }

  // ---------- on the paper: ghosts and the shading of the back ----------------------------------------
  const run = (c, pts, win, box) => { const k = box.w / win.w; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](box.x + (p[0] - win.u0) * k, box.y + (p[1] - win.v0) * k)); c.stroke(); };
  function ghosts(c, s, box) {
    const g = V.marks.wear(s).g;
    if (!g || !g.length) return;
    c.save(); c.lineCap = c.lineJoin = 'round';
    for (const pts of g) { c.strokeStyle = 'rgba(255,254,246,.4)'; c.lineWidth = Math.max(4, box.w * 0.018); run(c, pts, s.win, box); }
    for (const pts of g) { c.strokeStyle = 'rgba(96,80,66,.15)'; c.lineWidth = Math.max(1, box.w * 0.0036); run(c, pts, s.win, box); }
    c.restore();
  }
  // Graphite takes on the tooth of the paper: a speckled picture of each colour, used as ink.
  const speck = {};
  const speckled = (colour) => speck[colour] || (speck[colour] = tile(160, 160, (c, w, h) => { const r = seeded(77); c.fillStyle = `rgba(${colour},.62)`; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { c.fillStyle = r() > 0.45 ? `rgba(${colour},.5)` : 'rgba(0,0,0,1)'; c.globalCompositeOperation = c.fillStyle === '#000000' ? 'destination-out' : 'source-over'; c.globalAlpha = 0.35; c.fillRect(r() * w, r() * h, 1.6, 1.6); } }));
  // behind: looking at the back, where it was put. From the front it only shows through.
  function shading(c, s, box, behind) {
    const list = V.marks.back(s);
    if (!list.length) return;
    const k = box.w / s.win.w, keep = c.globalAlpha;
    c.save(); c.translate(box.x, box.y); c.lineCap = c.lineJoin = 'round';      // the speckle moves with the sheet
    const at = { x: 0, y: 0, w: box.w, h: box.h };
    for (const b of list) {
      c.strokeStyle = c.createPattern(speckled((V.marks.COLOURS[b.c] || V.marks.COLOURS.graphite)[1]), 'repeat');
      c.globalAlpha = keep * (behind ? 0.72 : 0.34); c.lineWidth = Math.max(1, b.w * k);
      run(c, b.pts, s.win, at);
    }
    c.restore();
  }
  Object.assign(V.look, { lay, veil, rim, shadow, pile, ghosts, shading, skinOf, kept: () => skins.size });
})(typeof window !== 'undefined' ? window : globalThis);
