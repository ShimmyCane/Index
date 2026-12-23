/* Drawing on Vellum: rain on a drawing. Every line is a barrier on a grid of small cells. Drops fall at a slant
   that wanders, with gusts now and then; then they run down faces, cling under ledges until an edge lets them go,
   creep along ledges and through gaps, and stand where they cannot get out. Water that crosses into the side to
   keep dry, or into the inside of the construction, is counted and marked.
   A teaching model: no materials, no suction, no real pressures. Pure, so Node can test it (tests/test_rain.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const OUT = 1, ROOM = 2, HOLLOW = 3;              // what an empty cell belongs to: outdoors, the dry side, inside the construction
  const SEALS = [2, 4, 7, 11];                      // holes this many cells deep each side are closed, smallest first, only to tell the sides apart
  const HARD = { light: 1.2, steady: 2.6, storm: 5 };

  // Which cells can be reached from the seeds, keeping off the blocked ones.
  function reach(w, h, blocked, seeds, label, name) {
    const q = seeds.filter((i) => !blocked[i] && !label[i]);
    for (const i of q) label[i] = name;
    for (let n = 0; n < q.length; n++) {
      const i = q[n], x = i % w, y = (i - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + dx, b = y + dy, j = b * w + a;
        if (a >= 0 && a < w && b >= 0 && b < h && !blocked[j] && !label[j]) { label[j] = name; q.push(j); }
      }
    }
    return q;
  }
  function thicken(w, h, solid, by) {
    let from = solid;
    for (let pass = 0; pass < 2; pass++) {
      const to = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!from[y * w + x]) continue;
        for (let d = -by; d <= by; d++) { const a = pass ? x : x + d, b = pass ? y + d : y; if (a >= 0 && a < w && b >= 0 && b < h) to[b * w + a] = 1; }
      }
      from = to;
    }
    for (let y = 0; y < h; y++) if (y < by || y >= h - by) from.fill(1, y * w, (y + 1) * w);      // the drawing is cut off above and below: a wall that nearly gets there closes
    return from;
  }
  // A slot that goes on above the drawing (between two panes, inside a wall) is not open to the sky: it gets a lid. It is
  // narrow, and both its sides run down a way from the upper edge. Returns the cells with the lids added.
  function lids(w, h, solid, top) {
    const out = solid.slice(), deep = Math.floor(h * 0.12), most = w * 0.12;
    const run = (x, y) => { let a = x, b = x; while (a > 0 && !solid[y * w + a - 1]) a--; while (b < w - 1 && !solid[y * w + b + 1]) b++; return a > 0 && b < w - 1 && b - a < most ? [a, b] : null; };
    for (let y = top + 1; y <= top + 6 && y + deep < h; y++) for (let x = 1; x < w - 1; x++) {
      if (solid[y * w + x]) continue;
      const r = run(x, y);
      if (!r) { while (x < w - 1 && !solid[y * w + x + 1]) x++; continue; }
      const mid = (r[0] + r[1]) >> 1;
      let on = true;
      for (let d = 1; d <= deep && on; d++) on = !solid[(y + d) * w + mid] && !!run(mid, y + d);
      if (on) for (let a = r[0]; a <= r[1]; a++) out[y * w + a] = 1;
      x = r[1];
    }
    return out;
  }
  // Tells the sides apart. dry: a cell [x, y] on the side to keep dry. from: 1, the weather is on the right; -1, on the left.
  // Returns { label, apart }: apart is false when nothing separates the dry place from the weather.
  function sides(w, h, solid, dry, from) {
    for (const seal of SEALS) { const out = split(w, h, solid, dry, from, seal); if (out.apart) return out; }
    return split(w, h, solid, dry, from, SEALS[0]);
  }
  function split(w, h, solid, dry, from, seal) {
    const thick = thicken(w, h, solid, seal), label = new Uint8Array(w * h), edge = from > 0 ? w - 1 : 0;
    let seed = -1, best = Infinity;                  // the open cell nearest the dry place
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!thick[y * w + x]) { const d = (x - dry[0]) ** 2 + (y - dry[1]) ** 2; if (d < best) { best = d; seed = y * w + x; } }
    if (seed >= 0) reach(w, h, thick, [seed], label, ROOM);
    let apart = seed >= 0;
    for (let y = seal; y < h - seal && apart; y++) if (label[y * w + edge] === ROOM) apart = false;
    if (!apart) { label.fill(0); }
    const open = [];
    for (let x = 0; x < w; x++) open.push(seal * w + x);
    for (let y = 0; y < h; y++) open.push(y * w + edge);
    reach(w, h, thick, open, label, OUT);
    for (let i = 0; i < label.length; i++) if (!thick[i] && !label[i]) label[i] = HOLLOW;
    // The cells beside the lines take the side they are nearest to.
    let ring = [];
    for (let i = 0; i < label.length; i++) if (label[i]) ring.push(i);
    while (ring.length) {
      const next = [];
      for (const i of ring) { const x = i % w, y = (i - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy, j = b * w + a; if (a >= 0 && a < w && b >= 0 && b < h && !solid[j] && !label[j]) { label[j] = label[i]; next.push(j); } } }
      ring = next;
    }
    return { label, apart };
  }
  // A good first dry place: the middle of the roomiest space that is cut off from the weather, or else the far side.
  function guess(w, h, solid, from) {
    for (const seal of SEALS) { const at = roomiest(w, h, solid, from, seal); if (at) return at; }
    return [from > 0 ? w * 0.12 : w * 0.88, h * 0.5];
  }
  function roomiest(w, h, solid, from, seal) {
    const thick = thicken(w, h, solid, seal), label = new Uint8Array(w * h), edge = from > 0 ? w - 1 : 0;
    const start = [];
    for (let y = 0; y < h; y++) start.push(y * w + edge);
    reach(w, h, thick, start, label, OUT);
    // Covered from above and roomy is a room; else a side that runs up out of the drawing (a room behind a wall).
    let best = null, most = 0;
    for (let i = 0; i < label.length; i++) {
      if (thick[i] || label[i]) continue;
      const cells = reach(w, h, thick, [i], label, HOLLOW), open = cells.some((k) => k < (seal + 1) * w), share = cells.length / (w * h);
      if (share < 0.012) continue;
      const score = share + (open ? 1 : share > 0.12 ? 2 : 0);
      if (score > most) { most = score; best = cells; }
    }
    if (!best) return null;
    let sx = 0, sy = 0;
    for (const i of best) { sx += i % w; sy += Math.floor(i / w); }
    sx /= best.length; sy /= best.length;
    const at = best.reduce((m, i) => { const d = (i % w - sx) ** 2 + (Math.floor(i / w) - sy) ** 2; return d < m[0] ? [d, i] : m; }, [Infinity, best[0]])[1];
    return [at % w, Math.floor(at / w)];
  }

  // The wind: a slant that wanders, and gusts. Slant is cells across for each cell down. Mostly at an angle.
  function weather(random) {
    const wx = { slant: 0.35, to: 0.35, gust: 0, next: 200 + random() * 260, turn: 0 };
    wx.tick = () => {
      if (wx.gust > 0) { if (--wx.gust <= 0) { wx.to = 0.2 + random() * 0.3; wx.next = 220 + random() * 380; } } else if (--wx.next <= 0) { wx.gust = 50 + random() * 80; wx.to = 1.1 + random() * 0.9; }      // a gust: a second or two, every 4 to 10 seconds
      else if (--wx.turn <= 0) { wx.turn = 60 + random() * 140; wx.to = 0.12 + random() * 0.45; }
      wx.slant += (wx.to - wx.slant) * (wx.gust > 0 ? 0.12 : 0.03);
    };
    return wx;
  }

  // opts: { w, h, solid, dry: [x, y], from, hard, random }
  function create(opts) {
    const { w, h } = opts, top = opts.top || 0, solid = lids(w, h, opts.solid, top), from = opts.from < 0 ? -1 : 1, random = opts.random || Math.random, blow = -from;      // blow: the way the wind pushes
    const foot = Math.floor(h * 0.94);         // rows where the drawing is cut off: nothing is counted there
    const { label, apart } = sides(w, h, solid, opts.dry, from), wx = weather(random), rate = HARD[opts.hard] || HARD.steady;
    const water = new Uint8Array(w * h), wet = new Uint16Array(w * h), leaks = new Map(), box = opts.box || null;
    let drops = [], landed = 0, got = 0, tick = 0, owed = 0;
    const at = (x, y) => (x < 0 || x >= w || y < 0 || y >= h ? 0 : solid[y * w + x] || water[y * w + x]);
    const inBox = (x, y) => box && x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
    const side = (x, y) => (x < 0 || x >= w || y < 0 || y >= h ? OUT : label[y * w + x]);
    const starts = [];                               // the open cells of the upper edge, if they are outdoors
    for (let x = 0; x < w; x++) if (!solid[x] && label[x] === OUT) starts.push(x);

    function spawn() {
      const slope = wx.slant * h * 0.9, weatherEdge = from > 0 ? w - 1 : 0;
      if (random() * (w + slope) < slope) {
        const y = Math.floor(random() * h * 0.92);
        if (!solid[y * w + weatherEdge] && label[y * w + weatherEdge] === OUT) drops.push({ x: weatherEdge, y, air: true, dir: blow });
        return;
      }
      if (!starts.length) return;
      const x = starts[Math.floor(random() * starts.length)];
      drops.push({ x, y: 0, air: true, dir: blow });
    }
    function fall(q) {
      const vy = q.drip ? (q.v = Math.min(3, (q.v || 0.6) + 0.12)) : 3, vx = blow * wx.slant * vy * (q.drip ? 0.35 : 1), n = Math.ceil(Math.max(vy, Math.abs(vx)));
      for (let i = 0; i < n; i++) {
        const x = q.x + vx / n, y = q.y + vy / n, a = Math.round(x), b = Math.round(y);
        if (at(a, b)) {
          q.x = Math.round(q.x); q.y = Math.round(q.y); q.air = q.drip = false; q.dir = random() < 0.25 ? -blow : blow; q.still = 0;
          if (at(q.x, q.y)) q.gone = true;
          if (!q.met) { q.met = true; landed++; }
          return;
        }
        q.x = x; q.y = y;
        if (x < -1 || x > w || y > h) { q.gone = true; return; }
      }
    }
    // One cell at a time along whatever it touches.
    function creep(q) {
      const gust = wx.gust > 0, { x, y } = q;
      const let_go = () => { q.air = q.drip = true; q.v = 0.6; };
      if (y >= h - 1 || x <= 0 || x >= w - 1) { q.gone = true; return; }
      if (!at(x, y + 1)) {                           // nothing under it
        const L = at(x - 1, y), R = at(x + 1, y);
        if (L || R) { q.y++; q.face = L ? -1 : 1; return; }                             // down a face
        if (at(x, y - 1)) {                          // hanging from an underside
          if (random() < 0.015 || !at(x + q.dir, y - 1)) { let_go(); return; }           // too heavy, or the edge of a groove
          q.x += q.dir; return;
        }
        const s = at(x - 1, y - 1) ? -1 : at(x + 1, y - 1) ? 1 : 0;                      // just past the lower corner of a face
        if (s && random() < 0.3) { q.x += s; q.dir = s; return; }                       // round it, onto the underside
        let_go(); return;
      }
      // Standing on something: go to the nearest place where it can fall. A gust pushes it with the wind.
      if (gust && random() < 0.35) {
        q.dir = blow;
        for (const up of [0, 1, 2]) if (!at(x + blow, y - up) && (up === 0 || random() < 0.05)) { q.x += blow; q.y -= up; return; }
      }
      const way = (d) => { for (let i = 1; i < w; i++) { if (at(x + d * i, y)) return Infinity; if (!at(x + d * i, y + 1)) return i; } return Infinity; };
      const ahead = way(q.dir), behind = way(-q.dir);
      if (ahead === Infinity && behind === Infinity) { if (++q.still > 24) { water[y * w + x] = 1; q.gone = true; } else { const d = random() < 0.5 ? 1 : -1; if (!at(x + d, y)) q.x += d; } return; }      // it stands
      if (behind < ahead) q.dir = -q.dir;
      q.x += q.dir;
    }
    function step() {
      tick++;
      wx.tick();
      for (owed += rate * (1 + wx.slant * 0.4); owed >= 1; owed--) if (drops.length < 900) spawn();
      for (const q of drops) {
        if (q.bad) { if (--q.bad <= 1) { q.gone = true; continue; } }
        if (q.air) fall(q); else for (let i = 0; i < 2 && !q.gone && !q.air; i++) creep(q);
        if (q.gone) continue;
        const x = Math.round(q.x), y = Math.round(q.y);
        if (!q.air && x >= 0 && x < w && y >= 0 && y < h) { const i = y * w + x; if (wet[i] < 9999) wet[i]++; }
        if (!q.bad && apart && (y <= top + 4 || y >= foot) && side(x, y) !== OUT) { q.gone = true; continue; }
        if (!q.bad && (apart ? side(x, y) !== OUT && side(x, y) !== 0 : inBox(x, y))) {
          if (!q.met) { q.met = true; landed++; }
          got++; q.bad = 50;
          const k = y * w + x; leaks.set(k, (leaks.get(k) || 0) + 1);
        }
        if (++q.age > 4000) q.gone = true;
      }
      drops = drops.filter((q) => !q.gone);
    }
    // Points gathered into places: [[x, y, how many], ...], the largest first.
    function places(points, apartBy) {
      const out = [];
      for (const [x, y, n] of points) { const c = out.find((p) => Math.abs(p[0] - x) <= apartBy && Math.abs(p[1] - y) <= apartBy); if (c) { c[0] += (x - c[0]) * n / (c[2] + n); c[1] += (y - c[1]) * n / (c[2] + n); c[2] += n; } else out.push([x, y, n]); }
      return out.sort((a, b) => b[2] - a[2]);
    }
    return {
      w, h, apart, label, water, wet, wx, from, step,
      drops: () => drops, ticks: () => tick, landed: () => landed, got: () => got,
      percent: () => (landed ? Math.round(1000 * got / landed) / 10 : 0),
      leaks: () => places([...leaks].map(([k, n]) => [k % w, Math.floor(k / w), n]), 9).slice(0, 12),
      pools() { const p = []; for (let i = 0; i < water.length; i++) if (water[i]) p.push([i % w, Math.floor(i / w), 1]); return places(p, 10).filter((q) => q[2] >= 3).slice(0, 8); },
    };
  }

  V.rain = { create, lids, sides, guess, weather, thicken, HARD, OUT, ROOM, HOLLOW };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
