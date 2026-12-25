/* Drawing on Vellum: the tools on the table and in the toolchest. What each one is, the line it leaves, and the
   geometry of the ones that change a line (triangle, French curve, erasing shield). A stroke remembers its tool in
   stroke.tool; one without it is the red pencil, as it always was. The rules are pure (tests/test_table.js); the
   pictures of the tools need a page. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const OWN = 10, SHOWN = 5;                       // buttons of your own: all ten in full screen, five beside the usual ones
  // ink, w (times the usual width), grain: a pencil's second, rougher pass; clear: see-through ink, one flat pass
  const TOOLS = {
    h2: { name: '2H pencil', short: '2H', group: 'Leads', does: 'draw', ink: '#8d979b', w: 0.6, grain: 1, say: 'Light, for setting out' },
    hb: { name: 'HB pencil', short: 'HB', group: 'Leads', does: 'draw', ink: '#4c5154', w: 0.95, grain: 1, say: 'The everyday line' },
    b2: { name: '2B pencil', short: '2B', group: 'Leads', does: 'draw', ink: '#26292c', w: 1.9, grain: 1, say: 'Soft and dark' },
    red: { name: 'Red pencil', short: 'Red', group: 'Leads', does: 'pencil', say: 'The Pencil button' },
    fine: { name: 'Pen 0.25', short: 'Pen .25', group: 'Pens', does: 'draw', ink: '#14171a', w: 0.5, even: 1, say: 'Thin and even' },
    bold: { name: 'Pen 0.70', short: 'Pen .70', group: 'Pens', does: 'draw', ink: '#14171a', w: 1.55, even: 1, say: 'What is cut through' },
    marker: { name: 'Grey marker', short: 'Marker', group: 'Pens', does: 'draw', ink: 'rgba(80,84,92,0.22)', w: 8, clear: 1, say: 'Tone, not a line' },
    tri: { name: 'Triangle', short: 'Triangle', group: 'Guides', does: 'straight', say: 'Straight lines, true at every 15°' },
    curve: { name: 'French curve', short: 'Curve', group: 'Guides', does: 'smooth', say: 'Smooths the line you draw' },
    scale: { name: 'Scale', short: 'Scale', group: 'Guides', does: 'measure', say: 'Drag to measure' },
    rubber: { name: 'White eraser', short: 'Eraser', group: 'Erasers', does: 'erase', say: 'The Erase button: whole lines' },
    shield: { name: 'Erasing shield', short: 'Shield', group: 'Erasers', does: 'shield', say: 'Lay it down, then erase through its openings' },
    brush: { name: 'Dusting brush', short: 'Brush', group: 'Erasers', does: 'dust', say: 'Sweeps away the ghosts of old lines' },
    select: { name: 'Select', short: 'Select', group: 'CAD', does: 'select', say: 'Pick, move, copy and group', noHand: 1 },
    cpen: { name: 'Colour pen', short: 'Colour', group: 'CAD', does: 'draw', ink: '#14171a', w: 1, even: 1, say: 'Eight colours, four weights' },
    text: { name: 'Text', short: 'Text', group: 'CAD', does: 'text', say: 'Words with an arrow', noHand: 1 },
    dim: { name: 'Dimension', short: 'Dim', group: 'CAD', does: 'dim', say: 'Straight, aligned or angle', noHand: 1 },
    hatch: { name: 'Hatch', short: 'Hatch', group: 'CAD', does: 'hatch', say: 'Fill with a material', noHand: 1 },
    lens: { name: 'Lens', short: 'Lens', group: 'CAD', does: 'lens', say: 'A detail inside its bubble', noHand: 1 },
  };
  const GROUPS = ['Leads', 'Pens', 'Guides', 'Erasers', 'CAD'];
  const START = ['hb', 'b2', 'bold', 'tri', 'shield'];
  const known = (id) => Object.prototype.hasOwnProperty.call(TOOLS, id);
  // The five buttons as kept on this device, without anything unknown or twice.
  const own = (list) => [...new Set(Array.isArray(list) ? list.filter(known) : START)].slice(0, OWN);

  // ---------- lines ------------------------------------------------------------------
  // A straight line from a to b, turned to the nearest 15 degrees when it is within 5 of it. Its length is kept.
  function straight(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (!len) return [a.slice(), b.slice()];
    const step = Math.PI / 12, ang = Math.atan2(dy, dx), near = Math.round(ang / step) * step;
    const to = Math.abs(ang - near) <= Math.PI / 36 ? near : ang;
    return [a.slice(), [a[0] + Math.cos(to) * len, a[1] + Math.sin(to) * len].concat(b.slice(2))];
  }
  // A shaky line made fair: even steps along it, each averaged with its neighbours. The ends stay put.
  function smooth(pts, count) {
    if (pts.length < 4) return pts.map((p) => p.slice());
    const run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = run[run.length - 1], n = count || Math.min(64, Math.max(12, pts.length));
    if (!total) return pts.map((p) => p.slice());
    let out = [], j = 0;
    for (let i = 0; i <= n; i++) {
      const d = total * i / n;
      while (j < pts.length - 2 && run[j + 1] < d) j++;
      const t = (d - run[j]) / ((run[j + 1] - run[j]) || 1), a = pts[j], b = pts[j + 1];
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.5]);
    }
    for (let k = 0; k < 14; k++) out = out.map((p, i) => (i && i < out.length - 1 ? [(out[i - 1][0] + 2 * p[0] + out[i + 1][0]) / 4, (out[i - 1][1] + 2 * p[1] + out[i + 1][1]) / 4, p[2]] : p));
    return out;
  }
  // How near a point is to a line (all in inches).
  function distance(p, pts) {
    let best = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[i + 1] || a, dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
    }
    return best;
  }
  // Rubs out only the part of each line within r of p (and, with `only`, that only(q) lets through: the shield's
  // openings, stepped finely enough for them). The first piece keeps the line's id, so another device's whole copy does
  // not come back beside it. Returns { list, cut: how many lines were touched }.
  function cut(strokes, p, r, only, step) {
    let touched = 0;
    const away = (q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < r && (!only || only(q));
    const list = strokes.flatMap((s) => {
      if (s.tool === 'note' || s.tool === 'dim' || s.tool === 'hatch' || distance(p, s.pts) >= r) return [s];      // words, dimensions and hatches go whole
      const fine = [];                              // long pieces are split first, so only the touched part goes
      s.pts.forEach((b, i) => {
        const a = s.pts[i - 1];
        if (a) { const n = Math.min(400, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.min(r / 3, step || r))); for (let k = 1; k < n; k++) fine.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n].concat(b.slice(2)).concat({ made: 1 })); }
        fine.push(b.slice());
      });
      if (only && !fine.some(away)) return [s];
      touched++;
      const runs = [[]];
      for (const q of fine) if (away(q)) { if (runs[runs.length - 1].length) runs.push([]); } else runs[runs.length - 1].push(q);
      const made = (q) => typeof q[q.length - 1] === 'object', plain = (q) => (made(q) ? q.slice(0, -1) : q);
      const pieces = runs.filter((k) => k.length > 1).map((k) => k.filter((q, i) => !made(q) || !i || i === k.length - 1).map(plain));      // the added points go again
      let n = 0;
      const free = (id) => { let to; do to = `${id}~${++n}`; while (strokes.some((q) => q.id === to)); return to; };
      return pieces.map((pts, i) => Object.assign({}, s, { id: i ? free(s.id) : s.id, pts }));
    });
    return { list, cut: touched };
  }
  // Fewer points for the same line (Douglas and Peucker), for shading and ghosts, which need no fine grain.
  function thin(pts, off) {
    if (pts.length < 3) return pts;
    const a = pts[0], b = pts[pts.length - 1], keep = [a];
    let far = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i++) { const d = distance(pts[i], [a, b]); if (d > far) { far = d; at = i; } }
    if (far > off) return thin(pts.slice(0, at + 1), off).slice(0, -1).concat(thin(pts.slice(at), off));
    keep.push(b);
    return keep;
  }
  const lineOf = (stroke) => (stroke && stroke.tool && known(stroke.tool) && TOOLS[stroke.tool].ink ? TOOLS[stroke.tool] : null);
  // What the AI is told a line was drawn with, when it was not the red pencil.
  const drawnWith = (stroke) => { const t = lineOf(stroke); return t ? `${t.name} (${t.say.toLowerCase()})` : undefined; };

  V.tools = { TOOLS, GROUPS, START, OWN, SHOWN, known, own, straight, smooth, distance, cut, thin, lineOf, drawnWith };
  if (typeof module !== 'undefined' && module.exports) { module.exports = V; return; }

  // ---------- the pictures: each tool lies from its tip at 0,0 to the right, about 170 long --------------------
  const seeded = (s) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  function tile(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; }
  function barrel(c, x, w, h, cols) { const g = c.createLinearGradient(0, -h / 2, 0, h / 2); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); c.fillStyle = g; c.fillRect(x, -h / 2, w, h); }
  const metal = ['#f4f6f6', '#c3c9cb', '#8b9396', '#5f676a'];
  const wooden = (col, tip) => (c) => { c.fillStyle = tip; c.beginPath(); c.moveTo(0, 0); c.lineTo(7, -1.7); c.lineTo(7, 1.7); c.fill(); c.fillStyle = '#e4c08d'; c.beginPath(); c.moveTo(6, -1.5); c.lineTo(25, -5); c.lineTo(25, 5); c.lineTo(6, 1.5); c.fill(); barrel(c, 24, 116, 10, col); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(24, -1.8, 116, 1); barrel(c, 140, 12, 10, metal); barrel(c, 152, 11, 9, ['#eea79d', '#d9766a', '#b3564b']); };
  const penOf = (band, wide) => (c) => { c.fillStyle = '#c9ced0'; c.fillRect(0, -wide / 2, 9, wide); barrel(c, 9, 14, 6, metal); barrel(c, 23, 9, 11, [band, band]); barrel(c, 32, 118, 13, ['#4b5052', '#25292b', '#101314']); barrel(c, 128, 5, 14, [band, band]); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(34, -4, 90, 1.3); };
  const ART = {
    h2: wooden(['#4d8a72', '#2e6b55', '#1c4a39'], '#777'), hb: wooden(['#f7cf5a', '#e6ad2a', '#b9821a'], '#333'),
    b2: wooden(['#4f7fc0', '#2d5c9c', '#1b3d6d'], '#1b1b1b'), red: wooden(['#e36a55', '#c43a26', '#8d2314'], '#c43422'),
    fine: penOf('#e9e6dc', 1.3), bold: penOf('#4c7fc4', 2.6),
    marker: (c) => { c.fillStyle = '#777d86'; c.beginPath(); c.moveTo(0, 4); c.lineTo(10, -5); c.lineTo(16, -5); c.lineTo(16, 5); c.fill(); barrel(c, 16, 24, 16, ['#777', '#444', '#222']); barrel(c, 40, 100, 21, ['#fff', '#d9d8d2', '#a8a69c']); barrel(c, 122, 18, 22, ['#8d939c', '#737984', '#565b64']); },
    scale: (c) => { barrel(c, 0, 168, 25, ['#fbf4dc', '#efe3bd', '#cdbb88', '#a8935f']); c.strokeStyle = '#4a3f27'; c.lineWidth = 0.7; for (let i = 0; i <= 40; i++) { c.beginPath(); c.moveTo(4 + i * 4, -12.5); c.lineTo(4 + i * 4, i % 10 ? (i % 5 ? -8.5 : -6) : -3); c.stroke(); } c.strokeStyle = 'rgba(180,50,30,.8)'; c.beginPath(); c.moveTo(0, 2); c.lineTo(168, 2); c.stroke(); },
    tri: (c) => { c.fillStyle = 'rgba(238,150,70,.38)'; c.strokeStyle = 'rgba(150,80,25,.85)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 34); c.lineTo(140, 34); c.lineTo(0, -48); c.closePath(); c.moveTo(22, 20); c.lineTo(22, -12); c.lineTo(76, 20); c.closePath(); c.fill('evenodd'); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.moveTo(3, 31); c.lineTo(3, -40); c.stroke(); },
    curve: (c) => { c.fillStyle = 'rgba(110,175,150,.42)'; c.strokeStyle = 'rgba(35,95,75,.85)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(4, 14); c.bezierCurveTo(-8, -24, 46, -38, 60, -12); c.bezierCurveTo(72, 8, 108, -28, 146, -8); c.bezierCurveTo(158, 2, 138, 18, 110, 14); c.bezierCurveTo(80, 10, 66, 36, 38, 30); c.bezierCurveTo(20, 28, 8, 28, 4, 14); c.closePath(); c.moveTo(38, 2); c.ellipse(28, 2, 11, 14, 0.5, 0, 7); c.fill('evenodd'); c.stroke(); },
    rubber: (c) => { barrel(c, 0, 30, 25, ['#fff', '#f3f2ec', '#cfcdc2']); barrel(c, 26, 48, 27, ['#5e92c9', '#326aa5', '#214a78']); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(26, -4, 48, 7); },
    shield: (c) => { barrel(c, 0, 96, 50, ['#f3f5f5', '#c8cdcf', '#aab1b3', '#cfd4d5']); c.globalCompositeOperation = 'destination-out'; for (const [x, y, w, h] of [[10, -16, 34, 4], [10, -6, 22, 3], [54, -16, 7, 26], [70, -14, 12, 12], [10, 6, 34, 7]]) c.fillRect(x, y, w, h); c.beginPath(); c.arc(76, 10, 6, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; },
    select: (c) => { c.fillStyle = '#fffdf7'; c.strokeStyle = '#2d2a26'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(46, 9); c.lineTo(33, 15); c.lineTo(58, 36); c.lineTo(48, 44); c.lineTo(26, 21); c.lineTo(19, 33); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#2456c7'; c.lineWidth = 2.5; c.setLineDash([9, 6]); c.strokeRect(62, -18, 70, 46); c.setLineDash([]); },
    cpen: (c) => { penOf('#d1342b', 3)(c); ['#d1342b', '#e8741c', '#1f8a4c', '#2456c7', '#6a3bb5'].forEach((col, i) => { c.fillStyle = col; c.fillRect(48 + i * 15, -6.5, 15, 13); }); },
    text: (c) => { c.strokeStyle = '#2d2a26'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(34, 16); c.lineTo(58, 16); c.stroke(); c.fillStyle = '#2d2a26'; c.beginPath(); c.moveTo(0, 0); c.lineTo(15, 2); c.lineTo(9, 12); c.fill(); c.font = '800 44px system-ui, sans-serif'; c.textBaseline = 'middle'; c.fillText('Abc', 66, 12); },
    dim: (c) => { c.strokeStyle = '#2d2a26'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 8); c.lineTo(150, 8); for (const x of [8, 142]) { c.moveTo(x, -14); c.lineTo(x, 30); c.moveTo(x - 8, 16); c.lineTo(x + 8, 0); } c.stroke(); c.fillStyle = '#2d2a26'; c.font = '800 26px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('2\'-6"', 75, -2); },
    hatch: (c) => { c.fillStyle = '#fffdf7'; c.fillRect(0, -26, 130, 52); c.save(); c.beginPath(); c.rect(0, -26, 130, 52); c.clip(); c.strokeStyle = '#8a5a12'; c.lineWidth = 2.5; c.beginPath(); for (let x = -52; x < 140; x += 16) { c.moveTo(x, 26); c.lineTo(x + 52, -26); } c.stroke(); c.restore(); c.strokeStyle = '#2d2a26'; c.lineWidth = 3; c.strokeRect(0, -26, 130, 52); },
    lens: (c) => { barrel(c, 0, 52, 11, ['#d59a5c', '#a86a34', '#74441d']); c.fillStyle = '#e8f2fb'; c.strokeStyle = '#2d2a26'; c.lineWidth = 4; c.beginPath(); c.arc(84, 0, 33, 0, 7); c.fill(); c.stroke(); c.strokeStyle = '#2456c7'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(68, -10); c.lineTo(100, -10); c.lineTo(100, 2); c.lineTo(80, 2); c.lineTo(80, 16); c.lineTo(68, 16); c.closePath(); c.stroke(); },
    brush: (c) => { barrel(c, 70, 104, 11, ['#d59a5c', '#a86a34', '#74441d']); barrel(c, 0, 74, 14, ['#d59a5c', '#a86a34', '#74441d']); const r = seeded(4); for (let i = 0; i < 120; i++) { const x = 3 + r() * 68; c.strokeStyle = `rgba(${40 + r() * 60},${30 + r() * 40},25,.75)`; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 6); c.lineTo(x + (r() - 0.5) * 8, 26 + r() * 7); c.stroke(); } },
  };
  // How much of the picture each one fills, for a touch: [left, top, right, bottom].
  const BOX = { tri: [0, -48, 140, 34], curve: [-2, -28, 152, 32], rubber: [0, -14, 74, 14], shield: [0, -25, 96, 25], brush: [0, -8, 174, 33], marker: [0, -11, 140, 11], select: [-2, -20, 134, 46], text: [-2, -10, 148, 34], dim: [-2, -26, 152, 32], hatch: [-2, -28, 132, 28], lens: [-2, -35, 120, 35] };
  const boxOf = (id) => BOX[id] || [0, -8, 168, 8];
  const W = 190, H = 124, OX = 8, OY = 62, SHARP = 2.5;
  const made = {};
  // Drawn once each, with the shadow baked in, so a table full of them stays quick.
  function art(id, bare) {
    const key = id + (bare ? '.' : '');
    if (made[key]) return made[key];
    const plain = tile(W * SHARP, H * SHARP, (c) => { c.setTransform(SHARP, 0, 0, SHARP, OX * SHARP, OY * SHARP); ART[id](c); });
    if (bare) return (made[key] = plain);
    return (made[key] = tile(W * SHARP, H * SHARP, (c) => { c.shadowColor = 'rgba(20,18,10,.5)'; c.shadowBlur = 7 * SHARP; c.shadowOffsetX = 3 * SHARP; c.shadowOffsetY = 5 * SHARP; c.drawImage(plain, 0, 0); }));
  }
  // Puts a tool with its tip at x,y, turned by a, in the units of the canvas as it stands.
  function put(c, id, x, y, a, s) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.drawImage(art(id), -OX, -OY, W, H); c.restore(); }
  // The empty place it was picked up from.
  function place(c, id, x, y, a, s) {
    const [l, t, r, b] = boxOf(id);
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.globalAlpha = 0.55; c.strokeStyle = 'rgba(30,28,20,.55)'; c.lineWidth = 1.2; c.setLineDash([5, 5]); c.strokeRect(l, t, r - l, b - t); c.restore();
  }
  // A tool as a small picture on a button, fitted to w by h.
  function icon(cv, id, w, h) {
    const d = Math.min(root.devicePixelRatio || 1, 3), [l, t, r, b] = boxOf(id), k = Math.min((w - 2) / (r - l), (h - 2) / (b - t));
    cv.width = w * d; cv.height = h * d; cv.style.width = `${w}px`; cv.style.height = `${h}px`;
    const c = cv.getContext('2d');
    c.setTransform(d * k, 0, 0, d * k, d * (w - (r - l) * k) / 2 - l * d * k, d * (h - (b - t) * k) / 2 - t * d * k);
    c.drawImage(art(id, true), -OX, -OY, W, H);
  }
  Object.assign(V.tools, { art, put, place, icon, boxOf, tile, seeded });
})(typeof window !== 'undefined' ? window : globalThis);
