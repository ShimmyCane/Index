/* Drawing on Vellum: how words, leaders, dimensions and section marks are laid out, as primitives (see core/items.js).
   Every size follows h, the height of a capital letter in the sheet's inches, so a note reads the same at any scale.
   `at` of a text is the upper left corner of its words. Pure (tests/test_drafting.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./geometry.js'); require('./units.js'); }
  const G = V.geo, LINE = 1.65, PAD = 0.6;          // from one line of words to the next; from words to their leader

  // ---------- words. Widths are of an ordinary sans serif letter, in capital heights, so every device wraps alike -----
  const WIDE = { ' ': 0.39, i: 0.32, j: 0.33, l: 0.32, I: 0.4, f: 0.42, t: 0.42, r: 0.5, m: 1.2, w: 1.02, M: 1.18, W: 1.36, '-': 0.48, "'": 0.3, '"': 0.52, '.': 0.39, ',': 0.39,
    ':': 0.39, ';': 0.39, '/': 0.42, '(': 0.48, ')': 0.48, 1: 0.78, '@': 1.4 };
  const letter = (c) => WIDE[c] || (/[A-Z&]/.test(c) ? 0.96 : /[a-z0-9]/.test(c) ? 0.78 : /[\u3000-\uffff]/.test(c) ? 1.39 : 0.82);
  const wide = (text, h, bold) => Array.from(text).reduce((n, c) => n + letter(c), 0) * h * (bold ? 1.13 : 1.06);
  function wrap(text, width, h, bold) {
    const out = [];
    for (const para of String(text === undefined || text === null ? '' : text).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (!width || !line || wide(next, h, bold) <= width) line = next; else { out.push(line); line = word; }
        while (width && Array.from(line).length > 1 && wide(line, h, bold) > width) {      // one long word
          let n = 1;
          while (wide(line.slice(0, n + 1), h, bold) <= width) n++;
          out.push(line.slice(0, n)); line = line.slice(n);
        }
      }
      out.push(line);
    }
    return out;
  }
  const alignOf = (it) => ({ center: 'middle', middle: 'middle', right: 'end', end: 'end' }[it.align] || 'start');
  // { lines, box: [u0, v0, u1, v1], width, leader: the whole run from the tip to the words, or null }
  function words(it) {
    const h = it.h || 1, said = it.caps ? String(it.text || '').toUpperCase() : it.text, lines = wrap(said, it.width, h, it.bold),
      width = it.width || Math.max(h, ...lines.map((l) => wide(l, h, it.bold)));
    const [u, v] = it.at, high = h * (1 + LINE * (lines.length - 1)), box = [u, v, u + width, v + high];
    if (!it.leader || !it.leader.length) return { lines, box, width, leader: null };
    const last = it.leader[it.leader.length - 1], left = last[0] < u + width / 2;      // from the left it meets the first line; from the right, the last
    const used = alignOf(it) === 'start' && !left ? wide(lines[lines.length - 1], h, it.bold) : width;
    const to = left ? [u - PAD * h, v + h / 2] : [u + used + PAD * h, v + high - h / 2], land = [to[0] + (left ? -1 : 1) * 1.2 * h, to[1]];
    const free = left ? last[0] < land[0] : last[0] > land[0];      // no room for the level piece: straight to the words
    return { lines, box, width, leader: it.leader.map((p) => p.slice(0, 2)).concat(free ? [land, to] : [to]) };
  }
  const arrow = (tip, from, h) => { const d = G.unit(G.sub(tip, from)), n = [-d[1], d[0]], b = G.sub(tip, G.mul(d, h * 1.35));
    return { k: 'path', pts: [tip, G.add(b, G.mul(n, h * 0.24)), G.sub(b, G.mul(n, h * 0.24))], closed: true, fill: true }; };
  function textPrims(it) {
    const h = it.h || 1, w = words(it), align = alignOf(it), u = it.at[0] + (align === 'middle' ? w.width / 2 : align === 'end' ? w.width : 0), out = [];
    w.lines.forEach((text, i) => { if (text.trim()) out.push({ k: 'text', at: [u, it.at[1] + h + i * LINE * h], text, h, align, angle: 0, bold: !!it.bold }); });
    if (w.leader) out.push({ k: 'path', pts: w.leader, width: 0.6 }, arrow(w.leader[0], w.leader[1], h));
    return out;
  }

  // ---------- dimensions: { mode, orient, a, b, at, vertex, h, text } ------------------------------------
  // Which way a straight dimension runs, from where its line was put.
  function orientOf(a, b, at) {
    const out = (i) => Math.max(0, Math.min(a[i], b[i]) - at[i], at[i] - Math.max(a[i], b[i]));
    if (!out(0) && !out(1)) return Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 'h' : 'v';
    return out(1) >= out(0) ? 'h' : 'v';
  }
  // The two ends of the dimension line itself.
  function dimLine(d) {
    const { a, b, at } = d;
    if (d.mode === 'ortho') return (d.orient || orientOf(a, b, at)) === 'v' ? [[at[0], a[1]], [at[0], b[1]]] : [[a[0], at[1]], [b[0], at[1]]];
    const n = G.unit(G.sub(b, a)), off = G.cross(n, G.sub(at, a)), up = G.mul([-n[1], n[0]], off);
    return [G.add(a, up), G.add(b, up)];
  }
  // The arc of an angle: { c, r, from, to }, on the side where its line was put.
  function dimArc(d) {
    const s = G.angle(d.vertex, d.a), e = G.angle(d.vertex, d.b), run = G.turnOf(e - s), way = G.turnOf(G.angle(d.vertex, d.at) - s) <= run;
    return { c: d.vertex, r: G.dist(d.vertex, d.at), from: way ? s : e, to: way ? s + run : e + G.TAU - run };
  }
  function measured(d) {
    if (d.mode === 'angular') { const q = dimArc(d); return (q.to - q.from) * 180 / Math.PI; }
    const [a, b] = dimLine(d);
    return G.dist(a, b);
  }
  const reads = (d) => { const n = measured(d), said = d.mode === 'angular' ? `${Math.round(n * 2) / 2}°` : V.units.format(n);
    return d.text ? String(d.text).split('<>').join(said) : said; };
  // read from the bottom or the right
  const upright = (a) => { let r = a; while (r > Math.PI / 2 - 1e-6) r -= Math.PI; while (r <= -Math.PI / 2 - 1e-6) r += Math.PI; return r; };
  const tick = (p, way, h) => { const d = G.mul(G.spin(way, -Math.PI / 4), h * 0.62); return { k: 'path', pts: [G.sub(p, d), G.add(p, d)], width: 2.6 }; };
  const extension = (p, q, h) => { const l = G.dist(p, q), d = G.unit(G.sub(q, p));
    return l > h * 0.7 ? [{ k: 'path', pts: [G.add(p, G.mul(d, h * 0.6)), G.add(q, G.mul(d, h * 0.9))], width: 0.7 }] : []; };
  function dimPrims(d) {
    const h = d.h || 1, text = reads(d);
    if (d.mode === 'angular') return anglePrims(d, h, text);
    const [A, B] = dimLine(d), way = G.unit(G.sub(B, A)), turn = upright(Math.atan2(way[1], way[0])), up = [Math.sin(turn), -Math.cos(turn)];
    const long = G.dist(A, B), w = wide(text, h), tight = w > long - h * 0.6;
    const over = h * 0.6, at = G.add(G.mid(A, B), G.mul(up, h * (tight ? 1.75 : 0.45)));      // no room between the ticks: the words stand higher, clear of the next ones
    return extension(d.a, A, h).concat(extension(d.b, B, h), [
      { k: 'path', pts: [G.sub(A, G.mul(way, over)), G.add(B, G.mul(way, over))], width: 0.7 }, tick(A, way, h), tick(B, way, h),
      { k: 'text', at, text, h, align: 'middle', angle: turn }]);
  }
  function anglePrims(d, h, text) {
    const q = dimArc(d), out = [], mid = (q.from + q.to) / 2, way = [Math.cos(mid), Math.sin(mid)], turn = upright(mid + Math.PI / 2), up = [Math.sin(turn), -Math.cos(turn)];
    for (const p of [d.a, d.b]) { const l = G.dist(p, d.vertex); if (q.r > l) out.push(...extension(p, G.at(d.vertex, q.r, G.angle(d.vertex, p)), h)); }
    out.push({ k: 'arc', c: q.c, r: q.r, from: q.from, to: q.to, width: 0.7 });
    for (const a of [q.from, q.to]) out.push(tick(G.at(q.c, q.r, a), [-Math.sin(a), Math.cos(a)], h));
    const at = G.add(G.at(q.c, q.r, mid), G.mul(way, G.dot(up, way) < 0 ? h * 1.45 : h * 0.45));
    out.push({ k: 'text', at, text, h, align: 'middle', angle: turn });
    return out;
  }

  // ---------- a kept measurement, and the line of a section -------------------------------------------------
  const BROWN = '#8a5a12';
  function measurePrims(it) {
    const l = G.dist(it.a, it.b), h = it.h || l / 14 || 1, d = G.unit(G.sub(it.b, it.a)), n = [-d[1], d[0]], turn = upright(Math.atan2(d[1], d[0])),
      up = [Math.sin(turn), -Math.cos(turn)];
    const end = (p) => ({ k: 'path', pts: [G.sub(p, G.mul(n, h * 0.6)), G.add(p, G.mul(n, h * 0.6))], color: BROWN, width: 1.6 });
    return [{ k: 'path', pts: [it.a, it.b], color: BROWN, width: 1.6 }, end(it.a), end(it.b),
      { k: 'text', at: G.add(G.mid(it.a, it.b), G.mul(up, h * 0.6)), text: V.units.format(l), h, align: 'middle', angle: turn, color: BROWN, bold: true }];
  }
  // Which way a section looks, on the plan. Standing at a and facing b it looks to the left.
  const lookOf = (it) => { const d = G.unit(G.sub(it.b, it.a)), k = it.flip ? -1 : 1; return [d[1] * k, -d[0] * k]; };
  const cutSize = (it) => it.h || Math.max(G.dist(it.a, it.b) / 40, 0.01);
  // A long and short dashed line between two bubbles, each with a solid point on the side it looks to.
  function cutPrims(it) {
    const h = cutSize(it), r = 1.7 * h, d = G.unit(G.sub(it.b, it.a)), look = lookOf(it), out = [], l = G.dist(it.a, it.b);
    for (let t = 0; t < l; t += h * 7.5) {
      const p = (n) => G.add(it.a, G.mul(d, Math.min(l, n)));
      out.push({ k: 'path', pts: [p(t), p(t + h * 5)], width: 2 });
      if (t + h * 5.75 < l) out.push({ k: 'path', pts: [p(t + h * 5.75), p(t + h * 6.75)], width: 2 });
    }
    for (const c of bubbles(it)) {
      out.push({ k: 'path', pts: [G.add(c, G.mul(look, r * 1.75)), G.add(c, G.mul(d, r * 1.1)), G.add(c, G.mul(d, -r * 1.1))], closed: true, fill: true });
      out.push({ k: 'arc', c, r, from: 0, to: G.TAU, fill: '#fffefa', width: 1.4 });
      if (it.label) { const n = Math.min(h * 1.15, r * 1.5 / wide(it.label, 1, true));
        out.push({ k: 'text', at: [c[0], c[1] + n / 2], text: it.label, h: n, align: 'middle', angle: 0, bold: true }); }
    }
    return out;
  }
  const bubbles = (it) => { const d = G.unit(G.sub(it.b, it.a)), r = 1.7 * cutSize(it); return [G.sub(it.a, G.mul(d, r)), G.add(it.b, G.mul(d, r))]; };

  V.annotate = { LINE, wide, wrap, alignOf, words, textPrims, orientOf, dimLine, dimArc, measured, reads, dimPrims, measurePrims, cutPrims, cutSize, bubbles, lookOf, arrow };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
