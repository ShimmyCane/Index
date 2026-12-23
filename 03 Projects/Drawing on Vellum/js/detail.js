/* Detail sketches on a Vellum sheet, and the library dialog that holds them.
   Adapted from Quick Detail (ShimmyCane/quick-detail, commit 9322299): sketch/paint.js, units.js, annot.js and hatch.js.
   The look is the same: smooth pen curves with a pressure width, notes with leaders, dimensions with feet-inch text,
   material hatches clipped to their outline. Plain classic script: runs in the page and in Node (for the tests). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const D = {};

  const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  const INK = '#2d2a26';
  const PAPER_COLOUR = '#fffdf7';
  // Sizes on paper, in inches. Multiply by the factor (real inches per paper inch) for real inches.
  const PAPER = { text: 3 / 32, arrow: 1 / 8, dot: 1 / 16, landing: 1 / 8, gap: 1 / 16, over: 1 / 8, line: 0.01 };
  const WEIGHTS = { w1: 0.01, w2: 0.02, w3: 0.035, w4: 0.06 };
  const PENS = { yellow: '#e8b400', red: '#d1342b', blue: '#2456c7', green: '#1f8a4c', magenta: '#c81e8c', grey: '#808080', orange: '#e8741c', purple: '#6a3bb5' };
  const HATCH_MARGIN = 1 / 32;
  const KINDS = ['stroke', 'note', 'dim', 'hatch', 'line', 'rect', 'image'];

  // ---------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------
  const finite = (n) => typeof n === 'number' && isFinite(n);
  const posOr = (n, dflt) => (finite(n) && n > 0 ? n : dflt);
  const pt = (p) => Array.isArray(p) && finite(p[0]) && finite(p[1]);
  const goodPts = (list) => (Array.isArray(list) ? list.filter(pt) : []);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const mul = (a, s) => [a[0] * s, a[1] * s];
  const len = (a) => Math.hypot(a[0], a[1]);
  const unit = (a) => { const l = len(a); return l ? [a[0] / l, a[1] / l] : [1, 0]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const rotv = (a, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return [a[0] * c - a[1] * s, a[0] * s + a[1] * c]; };
  const mod = (a, m) => ((a % m) + m) % m;
  const readable = (ang) => {
    while (ang > Math.PI / 2 + 1e-9) ang -= Math.PI;
    while (ang <= -Math.PI / 2 + 1e-9) ang += Math.PI;
    return ang;
  };

  // Width of a piece of text, in world inches for a text height `size`. Measured on a canvas in the page; estimated
  // in Node (no canvas), where an average Helvetica letter is about 0.56 of the text height.
  let meter = null;
  D.measure = function (text, size) {
    if (typeof document !== 'undefined') {
      if (!meter) meter = document.createElement('canvas').getContext('2d');
      if (meter) { meter.font = '100px ' + FONT; return meter.measureText(String(text)).width * size / 100; }
    }
    return Array.from(String(text)).length * 0.56 * size;
  };

  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  // Feet and inches, as 2'-6" or 1 1/2", to the nearest 1/16.
  function feetInches(inches) {
    const den = 16, units = Math.round(Math.abs(inches) * den);
    const feet = Math.floor(units / (12 * den)), rem = units - feet * 12 * den;
    const whole = Math.floor(rem / den), frac = rem - whole * den;
    let fracText = '';
    if (frac) { const g = gcd(frac, den); fracText = (frac / g) + '/' + (den / g); }
    const inText = whole || (feet && fracText) ? String(whole) + (fracText ? ' ' + fracText : '') : (fracText || '0');
    const sign = inches < 0 && units ? '-' : '';
    return sign + (feet ? feet + "'-" + inText + '"' : inText + '"');
  }
  function lengthText(inches) {
    return typeof V.formatLength === 'function' ? V.formatLength(inches) : feetInches(inches);
  }

  // ---------------------------------------------------------------
  // Scale
  // ---------------------------------------------------------------
  // Real inches per paper inch. 3"=1'-0" is 4; 1/4"=1'-0" is 48; NTS, Full size, image or anything unknown is 1.
  D.factorOf = function (scale) {
    if (finite(scale)) return scale > 0 ? scale : 1;
    const s = String(scale == null ? '' : scale).trim();
    const m = /^([\d\s/.]+?)\s*"\s*=\s*1\s*'/.exec(s);
    if (!m) return 1;
    let inches = 0;
    m[1].trim().split(/\s+/).forEach((part) => {
      const fr = /^(\d+)\/(\d+)$/.exec(part);
      if (fr) inches += Number(fr[1]) / Number(fr[2]);
      else if (/^\d+(\.\d+)?$/.test(part)) inches += Number(part);
      else inches = NaN;
    });
    return finite(inches) && inches > 0 ? 12 / inches : 1;
  };

  // ---------------------------------------------------------------
  // Items: which ones can be drawn. A bad item is left out, never an error.
  // ---------------------------------------------------------------
  D.clean = function (items) {
    if (!Array.isArray(items)) return [];
    return items.filter((it) => {
      if (!it || typeof it !== 'object' || KINDS.indexOf(it.kind) < 0) return false;
      if (it.kind === 'stroke') return goodPts(it.pts).length >= 1;
      if (it.kind === 'note') return pt(it.at);
      if (it.kind === 'dim') return pt(it.p1) && pt(it.p2) && (it.mode !== 'angular' || pt(it.vertex));
      if (it.kind === 'hatch') return goodPts(it.pts).length >= 3;
      if (it.kind === 'line') return goodPts(it.pts).length >= 2;
      if (it.kind === 'rect') return finite(it.x) && finite(it.y) && finite(it.w) && finite(it.h);
      if (it.kind === 'image') return pt(it.at) && typeof it.src === 'string' && posOr(it.w, 0) > 0 && posOr(it.h, 0) > 0;
      return false;
    });
  };

  // ---------------------------------------------------------------
  // Pen strokes (Quick Detail's 'curves' shape and width rule)
  // ---------------------------------------------------------------
  function strokeWidth(s) {
    const p = goodPts(s.pts);
    let sum = 0;
    p.forEach((q) => { sum += finite(q[2]) ? q[2] : 0.5; });
    const avg = p.length ? sum / p.length : 0.5;
    return (posOr(s.w, WEIGHTS.w2)) * (0.55 + 0.9 * avg);
  }

  function thin(p, keep) {
    const n = p.length;
    if (keep >= 1 || n < 3) return p;
    const m = Math.max(3, Math.round(n * keep));
    if (m >= n) return p;
    const out = [];
    for (let i = 0; i < m; i++) out.push(p[Math.round(i * (n - 1) / (m - 1))]);
    return out;
  }

  // The circle through pts by least squares. Returns null when the points are not a circle.
  function fitCircle(pts) {
    const n = pts.length;
    if (n < 3) return null;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sz = 0, sxz = 0, syz = 0;
    pts.forEach((q) => {
      const x = q[0], y = q[1], z = x * x + y * y;
      sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sz += z; sxz += x * z; syz += y * z;
    });
    const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]], v = [sxz, syz, sz];
    const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const d = det3(M);
    if (Math.abs(d) < 1e-9) return null;
    const col = (k) => M.map((row, i) => row.map((x, j) => (j === k ? v[i] : x)));
    const a = det3(col(0)) / d, b = det3(col(1)) / d, c = det3(col(2)) / d;
    const cx = a / 2, cy = b / 2, r2 = c + cx * cx + cy * cy;
    if (!(r2 > 0)) return null;
    const r = Math.sqrt(r2);
    if (r > 5000) return null;
    let worst = 0;
    pts.forEach((q) => { worst = Math.max(worst, Math.abs(Math.hypot(q[0] - cx, q[1] - cy) - r)); });
    let sweep = 0, prev = Math.atan2(pts[0][1] - cy, pts[0][0] - cx);
    for (let i = 1; i < n; i++) {
      const ang = Math.atan2(pts[i][1] - cy, pts[i][0] - cx);
      let dl = ang - prev;
      if (dl > Math.PI) dl -= 2 * Math.PI; else if (dl < -Math.PI) dl += 2 * Math.PI;
      sweep += dl; prev = ang;
    }
    return { cx, cy, r, a0: Math.atan2(pts[0][1] - cy, pts[0][0] - cx), sweep, worst };
  }

  // The circle a stroke runs round (points in screen pixels), or null unless it is a clear arc of at least 35 degrees.
  function strokeArc(pts) {
    const f = pts.length >= 4 ? fitCircle(pts) : null;
    if (!f || f.worst > 0.03 * f.r + 0.5 || Math.abs(f.sweep) < 35 * Math.PI / 180) return null;
    return f;
  }

  // ---------------------------------------------------------------
  // Notes, arrows and dimensions (Quick Detail's annot.js)
  // ---------------------------------------------------------------
  function arrowPrims(tip, from, style, f) {
    const a = PAPER.arrow * f;
    const u = unit(sub(tip, from));
    const n = [-u[1], u[0]];
    const base = sub(tip, mul(u, a));
    if (style === 'none') return [];
    if (style === 'dot') return [{ k: 'dot', c: tip, r: PAPER.dot * f / 2 }];
    if (style === 'tick') {
      const d = rotv(u, -Math.PI / 4);
      return [{ k: 'path', pts: [sub(tip, mul(d, a / 2)), add(tip, mul(d, a / 2))], heavy: true }];
    }
    if (style === 'open') {
      const w = a * 0.27;
      return [{ k: 'path', pts: [add(base, mul(n, w)), tip, sub(base, mul(n, w))] }];
    }
    return [{ k: 'path', pts: [tip, add(base, mul(n, a / 6)), sub(base, mul(n, a / 6))], closed: true, fill: style !== 'closed' }];
  }

  function breakWord(word, width, size, measure) {
    const pieces = [];
    let cur = '';
    Array.from(word).forEach((ch) => {
      const cand = cur + ch;
      if (cur !== '' && measure(cand, size) > width) { pieces.push(cur); cur = ch; } else cur = cand;
    });
    pieces.push(cur);
    return pieces;
  }

  function wrap(text, width, size, measure) {
    const out = [];
    String(text).split('\n').forEach((para) => {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push(''); return; }
      let line = '';
      words.forEach((word) => {
        const next = line === '' ? word : line + ' ' + word;
        if (measure(next, size) <= width) { line = next; return; }
        if (line !== '') out.push(line);
        if (measure(word, size) <= width) { line = word; return; }
        const pieces = breakWord(word, width, size, measure);
        for (let k = 0; k < pieces.length - 1; k++) out.push(pieces[k]);
        line = pieces[pieces.length - 1];
      });
      out.push(line);
    });
    return out;
  }

  // The leaders of a note: its leaders list, or the single tip of an older note.
  function leadersOf(note) {
    const list = Array.isArray(note.leaders) ? note.leaders : (pt(note.tip) ? [{ tip: note.tip, arrow: note.arrow }] : []);
    return list.filter((ld) => ld && pt(ld.tip)).map((ld) => ({ tip: ld.tip, bends: goodPts(ld.bends), arrow: ld.arrow }));
  }

  function noteLayout(note, ac) {
    const f = ac.factor;
    const h = posOr(note.size, PAPER.text) * f;
    const lineH = h * 1.5;
    const width = posOr(note.width, 2 * f);
    const raw0 = note.text == null ? '' : String(note.text);
    const raw = ac.caps ? raw0.toUpperCase() : raw0;
    let lines = raw === '' ? [] : wrap(raw, width, h, ac.measure);
    const autoH = Math.max(1, lines.length) * lineH;
    const boxH = posOr(note.height, 0) ? Math.max(lineH, note.height) : autoH;
    const fits = Math.max(1, Math.floor(boxH / lineH + 1e-6));
    if (lines.length > fits) { lines = lines.slice(0, fits); lines[fits - 1] += '…'; }
    const x = note.at[0], y = note.at[1], w = width, cx = x + w / 2;
    const leaders = leadersOf(note);
    const sides = leaders.map((ld) => (ld.tip[0] < cx ? 'left' : 'right'));
    const wanted = ['left', 'center', 'right'];
    const align = wanted.indexOf(note.justify) >= 0 ? note.justify
      : (sides.length && sides.every((s) => s === 'right') ? 'right' : 'left');
    const anchorX = align === 'right' ? x + w : align === 'center' ? x + w / 2 : x;
    const prims = [];
    lines.forEach((ln, i) => prims.push({ k: 'text', at: [anchorX, y + i * lineH + h], text: ln, size: h, rot: 0, align }));
    const gap = h * 0.5, land = PAPER.landing * f, ay = y + h * 0.6;
    const leaderPaths = leaders.map((ld, i) => {
      const left = sides[i] === 'left';
      const attach = left ? [x - gap, ay] : [x + w + gap, ay];
      const landEnd = left ? [attach[0] - land, ay] : [attach[0] + land, ay];
      const pts = [ld.tip].concat(ld.bends, [landEnd, attach]);
      prims.push({ k: 'path', pts: pts });
      arrowPrims(ld.tip, pts[1], ld.arrow || 'filled', f).forEach((p) => prims.push(p));
      return pts;
    });
    return { prims: prims, box: { x: x, y: y, w: w, h: boxH }, leaderPaths: leaderPaths };
  }

  function orthoOrient(p1, p2, at) {
    const minx = Math.min(p1[0], p2[0]), maxx = Math.max(p1[0], p2[0]);
    const miny = Math.min(p1[1], p2[1]), maxy = Math.max(p1[1], p2[1]);
    const outX = Math.max(0, minx - at[0], at[0] - maxx);
    const outY = Math.max(0, miny - at[1], at[1] - maxy);
    if (!outX && !outY) return (maxx - minx) >= (maxy - miny) ? 'h' : 'v';
    return outY >= outX ? 'h' : 'v';
  }

  function angularArc(d) {
    const Vx = d.vertex;
    const a1 = Math.atan2(d.p1[1] - Vx[1], d.p1[0] - Vx[0]);
    const a2 = Math.atan2(d.p2[1] - Vx[1], d.p2[0] - Vx[0]);
    const aa = Math.atan2(d.at[1] - Vx[1], d.at[0] - Vx[0]);
    const s12 = mod(a2 - a1, 2 * Math.PI);
    const inside = s12 < 1e-9 || mod(aa - a1, 2 * Math.PI) <= s12;
    return { r: len(sub(d.at, Vx)), start: inside ? a1 : a2, sweep: inside ? s12 : 2 * Math.PI - s12 };
  }

  function extLine(P0, A, gap, over) {
    const v = sub(A, P0), l = len(v);
    if (l <= gap) return null;
    const s = mul(v, 1 / l);
    return { k: 'path', pts: [add(P0, mul(s, gap)), add(A, mul(s, over))] };
  }

  // A dimension: its measured value as text, feet and inches (or degrees for an angle), or the override with <> for the value.
  function dimText(d) {
    const measured = d.mode === 'angular' ? formatAngle(angularArc(d).sweep * 180 / Math.PI)
      : feetInches(d.mode === 'ortho' ? (d.orient === 'v' ? Math.abs(d.p2[1] - d.p1[1]) : Math.abs(d.p2[0] - d.p1[0])) : len(sub(d.p2, d.p1)));
    if (d.text == null || d.text === '') return measured;
    return String(d.text).split('<>').join(measured);
  }
  function formatAngle(deg) {
    const r = Math.round(deg * 2) / 2;
    return (r % 1 ? r.toFixed(1) : String(r)) + '°';
  }

  function dimLayout(d, ac) {
    const f = ac.factor;
    const gap = PAPER.gap * f, over = PAPER.over * f, h = posOr(d.size, PAPER.text) * f;
    const end = d.end || 'tick';
    let prims = [];
    const txt = dimText(d);
    if (d.mode === 'angular') {
      const Vx = d.vertex, arc = angularArc(d);
      [d.p1, d.p2].forEach((p) => {
        const dp = len(sub(p, Vx));
        if (arc.r > dp + gap) {
          const dir = unit(sub(p, Vx));
          prims.push({ k: 'path', pts: [add(Vx, mul(dir, dp + gap)), add(Vx, mul(dir, arc.r + over))] });
        }
      });
      const n = Math.max(8, Math.ceil(arc.sweep / (Math.PI / 24)));
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const a = arc.start + arc.sweep * i / n;
        pts.push([Vx[0] + arc.r * Math.cos(a), Vx[1] + arc.r * Math.sin(a)]);
      }
      prims.push({ k: 'path', pts: pts });
      const tS = [-Math.sin(arc.start), Math.cos(arc.start)];
      const aE = arc.start + arc.sweep;
      const tE = [-Math.sin(aE), Math.cos(aE)];
      prims = prims.concat(arrowPrims(pts[0], add(pts[0], tS), end, f), arrowPrims(pts[n], sub(pts[n], tE), end, f));
      const m = arc.start + arc.sweep / 2;
      const out = [Math.cos(m), Math.sin(m)];
      const r = readable(m + Math.PI / 2);
      const up = [Math.sin(r), -Math.cos(r)];
      let at = add(Vx, mul(out, arc.r + gap));
      if (dot(up, out) < 0) at = add(at, mul(out, h));
      prims.push({ k: 'text', at: at, text: txt, size: h, rot: r, align: 'center' });
      return prims;
    }
    let A, B;
    const mid = mul(add(d.p1, d.p2), 0.5);
    const at = pt(d.at) ? d.at : mid;
    if (d.mode === 'ortho') {
      const orient = d.orient === 'v' || d.orient === 'h' ? d.orient : orthoOrient(d.p1, d.p2, at);
      if (orient === 'v') { A = [at[0], d.p1[1]]; B = [at[0], d.p2[1]]; }
      else { A = [d.p1[0], at[1]]; B = [d.p2[0], at[1]]; }
    } else {
      const uu = unit(sub(d.p2, d.p1));
      const nn = [-uu[1], uu[0]];
      const off = dot(sub(at, d.p1), nn);
      A = add(d.p1, mul(nn, off));
      B = add(d.p2, mul(nn, off));
    }
    [extLine(d.p1, A, gap, over), extLine(d.p2, B, gap, over)].forEach((e) => { if (e) prims.push(e); });
    const u = unit(sub(B, A));
    const past = end === 'tick' || end === 'dot' ? gap : 0;
    prims.push({ k: 'path', pts: [sub(A, mul(u, past)), add(B, mul(u, past))] });
    prims = prims.concat(arrowPrims(A, add(A, u), end, f), arrowPrims(B, sub(B, u), end, f));
    const rr = readable(Math.atan2(u[1], u[0]));
    const lift = [Math.sin(rr) * gap, -Math.cos(rr) * gap];
    prims.push({ k: 'text', at: add(mul(add(A, B), 0.5), lift), text: txt, size: h, rot: rr, align: 'center' });
    return prims;
  }

  // Dimension mode: 'aligned' unless it says otherwise. An angular one needs its vertex, which D.clean checks.
  function dimPrims(it, ac) {
    const d = it.mode === 'ortho' || it.mode === 'angular' ? it : Object.assign({}, it, { mode: 'aligned' });
    return dimLayout(d, ac);
  }

  // ---------------------------------------------------------------
  // Hatches (Quick Detail's hatch.js). Spacing is in paper inches, so a pattern looks the same at any scale.
  // ---------------------------------------------------------------
  const HATCHES = [
    { key: 'none' },
    { key: 'wood1', fams: [{ a: 0, s: 0.16 }] },
    { key: 'wood2', fams: [{ a: 45, s: 0.16 }] },
    { key: 'plywood', fams: [{ a: 0, s: 0.22 }, { a: 90, s: 0.22 }] },
    { key: 'gypsum', fams: [{ a: 45, s: 0.2 }] },
    { key: 'insulation', fams: [{ a: 0, s: 0.3 }, { a: 90, s: 0.3 }] },
    { key: 'batt', zig: { row: 0.26, amp: 0.07, period: 0.36 } },
    { key: 'rigid', fams: [{ a: 45, s: 0.12 }, { a: -45, s: 0.12 }] },
    { key: 'brick', fams: [{ a: 45, s: 0.22 }] },
    { key: 'cmu', blocks: { h: 0.22, L: 0.44 } },
    { key: 'concrete', dots: 0.14, r: 0.012 },
    { key: 'gravel', dots: 0.24, r: 0.02 },
    { key: 'earth', fams: [{ a: 30, s: 0.25 }, { a: -30, s: 0.25 }] },
    { key: 'screen', dots: 0.06, r: 0.006 },
    { key: 'steel', solid: true },
    { key: 'brick-classic', blocks: { h: 0.30, L: 0.60 } },
    { key: 'stone-classic', packed: { tile: 2.4, rmin: 0.09, rmax: 0.17, gap: 0.035 } },
    { key: 'concrete-classic', scatter: { tile: 1.6, dmin: 0.13, dot: 0.012, tris: 10, size: 0.07, tmin: 0.1 } },
    { key: 'steel-classic', fams: [{ a: -45, s: 0.28 }, { a: -45, s: 0.28, o: 0.05 }] }
  ];
  const HATCH_ALIAS = { wood: 'wood1', steel: 'steel', none: 'none' };
  // A pattern we do not know is drawn as plain 45 degree lines, so the region still reads as filled.
  const HATCH_UNKNOWN = { key: 'unknown', fams: [{ a: 45, s: 0.2 }] };

  function hatchDef(name) {
    if (name == null || name === '' || name === 'none') return null;
    const key = HATCH_ALIAS[name] || name;
    for (let i = 0; i < HATCHES.length; i++) if (HATCHES[i].key === key) return HATCHES[i].key === 'none' ? null : HATCHES[i];
    return HATCH_UNKNOWN;
  }

  function pointInPoly(p, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  function segDist(p, a, b) {
    const abx = b[0] - a[0], aby = b[1] - a[1];
    const l2 = abx * abx + aby * aby;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / l2)) : 0;
    return Math.hypot(p[0] - a[0] - abx * t, p[1] - a[1] - aby * t);
  }
  function edgeDist(p, poly) {
    let best = Infinity;
    for (let i = 0; i < poly.length; i++) best = Math.min(best, segDist(p, poly[i], poly[(i + 1) % poly.length]));
    return best;
  }
  function clipLine(poly, o, u) {
    const n = [-u[1], u[0]];
    const c = n[0] * o[0] + n[1] * o[1];
    const ts = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const sp = n[0] * p[0] + n[1] * p[1] - c, sq = n[0] * q[0] + n[1] * q[1] - c;
      if ((sp > 0) !== (sq > 0)) {
        const t = sp / (sp - sq);
        ts.push(u[0] * (p[0] + (q[0] - p[0]) * t) + u[1] * (p[1] + (q[1] - p[1]) * t) - (u[0] * o[0] + u[1] * o[1]));
      }
    }
    ts.sort((x, y) => x - y);
    const out = [];
    for (let j = 0; j + 1 < ts.length; j += 2) out.push([ts[j], ts[j + 1]]);
    return out;
  }
  function keepSeg(s0, s1, poly) {
    const mid = [(s0[0] + s1[0]) / 2, (s0[1] + s1[1]) / 2];
    return edgeDist(mid, poly) > 1e-7;
  }
  function bbox(poly) {
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    poly.forEach((p) => { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); });
    return [minx, miny, maxx, maxy];
  }
  function familySegments(poly, a, d, m, off) {
    const rad = a * Math.PI / 180;
    const u = [Math.cos(rad), Math.sin(rad)], n = [-Math.sin(rad), Math.cos(rad)];
    let lo = Infinity, hi = -Infinity;
    const sh = off || 0;
    poly.forEach((p) => { const v = n[0] * p[0] + n[1] * p[1]; lo = Math.min(lo, v); hi = Math.max(hi, v); });
    const out = [];
    for (let k = Math.ceil((lo - sh) / d); k * d + sh <= hi; k++) {
      const c = k * d + sh;
      const o = [n[0] * c, n[1] * c];
      clipLine(poly, o, u).forEach((iv) => {
        const t0 = iv[0] + m, t1 = iv[1] - m;
        if (t1 <= t0) return;
        const s0 = [o[0] + u[0] * t0, o[1] + u[1] * t0];
        const s1 = [o[0] + u[0] * t1, o[1] + u[1] * t1];
        if (keepSeg(s0, s1, poly)) out.push([s0, s1]);
      });
    }
    return out;
  }
  function blockSegments(poly, h, L, m) {
    const out = familySegments(poly, 0, h, m);
    const b = bbox(poly);
    for (let r = Math.floor(b[1] / h); r * h <= b[3]; r++) {
      const y0 = r * h, y1 = y0 + h;
      const off = (r % 2 === 0 ? 0 : 0.5);
      for (let i = Math.floor(b[0] / L) - 1; (i - off) * L <= b[2] + L; i++) {
        const x = (i + off) * L;
        if (x < b[0] - 1e-9 || x > b[2] + 1e-9) continue;
        clipLine(poly, [x, 0], [0, 1]).forEach((iv) => {
          const a = Math.max(iv[0], y0) + m, bb = Math.min(iv[1], y1) - m;
          if (bb <= a) return;
          const s0 = [x, a], s1 = [x, bb];
          if (keepSeg(s0, s1, poly)) out.push([s0, s1]);
        });
      }
    }
    return out;
  }
  function waveSegments(poly, row, amp, period, m) {
    const b = bbox(poly);
    const out = [];
    const step = period / 8;
    for (let base = Math.ceil(b[1] / row) * row; base <= b[3]; base += row) {
      let prev = null;
      for (let x = b[0]; x <= b[2] + step; x += step) {
        const phase = ((x - b[0]) % period) / period;
        const tri = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
        const q = [x, base + amp * (tri * 2 - 1)];
        if (prev && pointInPoly(prev, poly) && pointInPoly(q, poly) && edgeDist(prev, poly) > m && edgeDist(q, poly) > m) out.push([prev, q]);
        prev = q;
      }
    }
    return out;
  }
  function hash(i, j, salt) {
    const x = Math.sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453;
    return x - Math.floor(x);
  }
  function dotPoints(poly, d, m) {
    const b = bbox(poly);
    const out = [];
    for (let i = Math.floor(b[0] / d); i * d <= b[2] + d; i++) {
      for (let j = Math.floor(b[1] / d); j * d <= b[3] + d; j++) {
        const x = (i + 0.25 + 0.5 * hash(i, j, 1)) * d;
        const y = (j + 0.25 + 0.5 * hash(i, j, 2)) * d;
        if (pointInPoly([x, y], poly) && edgeDist([x, y], poly) > m) out.push([x, y]);
      }
    }
    return out;
  }
  function prng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function torusDist(a, b, P) {
    let dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]);
    dx = Math.min(dx, P - dx); dy = Math.min(dy, P - dy);
    return Math.hypot(dx, dy);
  }
  function clipHalfPlane(poly, nx, ny, c) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const fa = nx * a[0] + ny * a[1] - c, fb = nx * b[0] + ny * b[1] - c;
      if (fa <= 0) out.push(a);
      if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) {
        const t = fa / (fa - fb);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }
  function stoneCells(P, cfg) {
    const rnd = prng(20261031);
    const seeds = [];
    for (let n = 0; n < 20000 && seeds.length < 240; n++) {
      const r = cfg.rmin + (cfg.rmax - cfg.rmin) * rnd();
      const c = [rnd() * P, rnd() * P];
      if (seeds.every((q) => torusDist(c, q.c, P) >= r + q.r)) seeds.push({ c: c, r: r });
    }
    const copies = [];
    seeds.forEach((q) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) copies.push([q.c[0] + i * P, q.c[1] + j * P]); });
    const cells = [];
    seeds.forEach((q) => {
      const s0 = q.c;
      let cell = [[s0[0] - P, s0[1] - P], [s0[0] + P, s0[1] - P], [s0[0] + P, s0[1] + P], [s0[0] - P, s0[1] + P]];
      copies.forEach((t) => {
        const dx = t[0] - s0[0], dy = t[1] - s0[1], L = Math.hypot(dx, dy);
        if (L < 1e-9 || L > 3 * P) return;
        const ux = dx / L, uy = dy / L;
        const c = ux * s0[0] + uy * s0[1] + (L / 2 - cfg.gap / 2);
        cell = clipHalfPlane(cell, ux, uy, c);
      });
      if (cell.length >= 3) cells.push(cell.map((v) => [v[0] - s0[0], v[1] - s0[1]]).concat([[s0[0], s0[1]]]));
    });
    return cells;
  }
  function packedStones(poly, factor, cfg, m) {
    const P = cfg.tile * factor, out = [];
    const b = bbox(poly);
    const cells = stoneCells(P, { rmin: cfg.rmin * factor, rmax: cfg.rmax * factor, gap: cfg.gap * factor });
    const i0 = Math.floor(b[0] / P) - 1, i1 = Math.ceil(b[2] / P) + 1;
    const j0 = Math.floor(b[1] / P) - 1, j1 = Math.ceil(b[3] / P) + 1;
    cells.forEach((cell) => {
      const rel = cell.slice(0, cell.length - 1), sc = cell[cell.length - 1];
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const c = [sc[0] + i * P, sc[1] + j * P];
        const verts = rel.map((q) => [c[0] + q[0], c[1] + q[1]]);
        if (!verts.every((q) => pointInPoly(q, poly) && edgeDist(q, poly) > m)) continue;
        out.push(verts.concat([verts[0]]));
      }
    });
    return out;
  }
  function scatterTile(P, cfg) {
    const rnd = prng(20261031 + 7);
    const dots = [], tris = [];
    for (let t = 0, guard = 0; t < cfg.tris && guard < 4000; guard++) {
      const q = [rnd() * P, rnd() * P];
      if (tris.every((u) => torusDist(q, u.c, P) >= cfg.size * 2.4)) { tris.push({ c: q, th: rnd() * 2 * Math.PI }); t++; }
    }
    for (let n = 0; n < 8000 && dots.length < 600; n++) {
      const c = [rnd() * P, rnd() * P];
      const inTri = tris.some((u) => torusDist(c, u.c, P) < cfg.size + cfg.tmin);
      if (!inTri && dots.every((d) => torusDist(c, d, P) >= cfg.dmin)) dots.push(c);
    }
    return { dots: dots, tris: tris };
  }
  function scatterSegments(poly, factor, cfg, m) {
    const P = cfg.tile * factor, dmin = cfg.dmin * factor, size = cfg.size * factor, out = [];
    const tile = scatterTile(P, { dmin: dmin, tris: cfg.tris, size: size, tmin: cfg.tmin * factor });
    const b = bbox(poly);
    const r = cfg.dot * factor;
    const i0 = Math.floor(b[0] / P) - 1, i1 = Math.ceil(b[2] / P) + 1;
    const j0 = Math.floor(b[1] / P) - 1, j1 = Math.ceil(b[3] / P) + 1;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const ox = i * P, oy = j * P;
      tile.dots.forEach((d) => {
        const c = [d[0] + ox, d[1] + oy];
        if (pointInPoly(c, poly) && edgeDist(c, poly) > m) out.push({ k: 'dot', c: c, r: r });
      });
      tile.tris.forEach((t) => {
        const cx = t.c[0] + ox, cy = t.c[1] + oy;
        const v = [0, 1, 2].map((k) => {
          const a = t.th + k * 2 * Math.PI / 3;
          return [cx + size * Math.cos(a), cy + size * Math.sin(a)];
        });
        const closed = v.concat([v[0]]);
        if (closed.every((q) => pointInPoly(q, poly) && edgeDist(q, poly) > m)) out.push({ k: 'path', pts: closed });
      });
    }
    return out;
  }

  // The drawing primitives of a hatch: its outline (when outline is set) and its pattern clipped inside it.
  function hatchPrims(item, factor) {
    const out = [];
    const poly = goodPts(item.pts);
    if (item.outline && poly.length > 1) out.push({ k: 'path', pts: poly.concat([poly[0]]) });
    const h = hatchDef(item.pattern);
    if (!h || poly.length < 3) return out;
    const m = HATCH_MARGIN * factor;
    if (h.solid) { out.push({ k: 'path', pts: poly, closed: true, fill: true }); return out; }
    if (h.dots) dotPoints(poly, h.dots * factor, m).forEach((c) => out.push({ k: 'dot', c: c, r: h.r * factor }));
    (h.fams || []).forEach((f) => {
      familySegments(poly, f.a, f.s * factor, m, (f.o || 0) * factor).forEach((seg) => out.push({ k: 'path', pts: seg }));
    });
    if (h.blocks) blockSegments(poly, h.blocks.h * factor, h.blocks.L * factor, m).forEach((seg) => out.push({ k: 'path', pts: seg }));
    if (h.packed) packedStones(poly, factor, h.packed, m).forEach((pts) => out.push({ k: 'path', pts: pts }));
    if (h.scatter) scatterSegments(poly, factor, h.scatter, m).forEach((p) => out.push(p));
    if (h.zig) waveSegments(poly, h.zig.row * factor, h.zig.amp * factor, h.zig.period * factor, m).forEach((seg) => out.push({ k: 'path', pts: seg }));
    return out;
  }
  // Hatches are the slow part, so each one is worked out once per factor and kept against its item object.
  const hatchCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function hatchPrimsCached(it, factor) {
    const hit = hatchCache && hatchCache.get(it);
    if (hit && hit.factor === factor) return hit.prims;
    const prims = hatchPrims(it, factor);
    if (hatchCache) hatchCache.set(it, { factor: factor, prims: prims });
    return prims;
  }

  // ---------------------------------------------------------------
  // Images: decoded once per source, then the sheet is repainted through D.onReady when one loads
  // ---------------------------------------------------------------
  const images = new Map();
  function imageFor(src) {
    if (typeof Image === 'undefined') return null;
    let im = images.get(src);
    if (!im) {
      im = new Image();
      im.onload = () => { if (typeof D.onReady === 'function') D.onReady(); };
      im.src = src;
      images.set(src, im);
    }
    return im.complete && im.naturalWidth ? im : null;
  }

  // ---------------------------------------------------------------
  // Bounds
  // ---------------------------------------------------------------
  function textCorners(p, ac) {
    const w = ac.measure(p.text, p.size);
    const x0 = p.align === 'left' ? 0 : p.align === 'right' ? -w : -w / 2;
    const local = [[x0, -p.size], [x0 + w, -p.size], [x0 + w, p.size * 0.25], [x0, p.size * 0.25]];
    return local.map((q) => add(p.at, rotv(q, p.rot || 0)));
  }
  function primPoints(prims, ac) {
    const pts = [];
    prims.forEach((p) => {
      if (p.k === 'path') goodPts(p.pts).forEach((q) => pts.push(q));
      else if (p.k === 'dot') pts.push([p.c[0] - p.r, p.c[1] - p.r], [p.c[0] + p.r, p.c[1] + p.r]);
      else if (p.k === 'text') textCorners(p, ac).forEach((q) => pts.push(q));
    });
    return pts;
  }
  function imageCorners(it) {
    const w = it.w, h = it.h, c = [it.at[0] + w / 2, it.at[1] + h / 2], r = finite(it.rot) ? it.rot : 0;
    return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map((q) => add(c, rotv(q, r)));
  }

  // The box that holds the drawing, in real inches: { u0, v0, w, h } (u0 and v0 are the upper left corner).
  // factor sizes the notes and their text, as the painter does; it defaults to 1 when the scale is not known.
  D.bounds = function (items, factor) {
    const f = posOr(factor, 1);
    const ac = { factor: f, measure: D.measure, caps: true, roundTo: 1 / 16 };
    const pts = [];
    D.clean(items).forEach((it) => {
      if (it.kind === 'stroke') {
        const pad = strokeWidth(it) * 1.45 / 2;
        goodPts(it.pts).forEach((q) => { pts.push([q[0] - pad, q[1] - pad], [q[0] + pad, q[1] + pad]); });
      } else if (it.kind === 'hatch') {
        goodPts(it.pts).forEach((q) => pts.push(q));
      } else if (it.kind === 'line') {
        const pad = weightInches(it, f) / 2;
        goodPts(it.pts).forEach((q) => { pts.push([q[0] - pad, q[1] - pad], [q[0] + pad, q[1] + pad]); });
      } else if (it.kind === 'rect') {
        const pad = weightInches(it, f) / 2;
        pts.push([it.x - pad, it.y - pad], [it.x + it.w + pad, it.y + it.h + pad]);
      } else if (it.kind === 'image') {
        imageCorners(it).forEach((q) => pts.push(q));
      } else if (it.kind === 'note') {
        const layout = noteLayout(it, ac);
        pts.push([layout.box.x, layout.box.y], [layout.box.x + layout.box.w, layout.box.y + layout.box.h]);
        primPoints(layout.prims, ac).forEach((q) => pts.push(q));
      } else if (it.kind === 'dim') {
        primPoints(dimPrims(it, ac), ac).forEach((q) => pts.push(q));
      }
    });
    if (!pts.length) return { u0: 0, v0: 0, w: 0, h: 0 };
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    pts.forEach((q) => {
      if (q[0] < minx) minx = q[0];
      if (q[1] < miny) miny = q[1];
      if (q[0] > maxx) maxx = q[0];
      if (q[1] > maxy) maxy = q[1];
    });
    return { u0: minx, v0: miny, w: maxx - minx, h: maxy - miny };
  };

  // ---------------------------------------------------------------
  // Painting
  // ---------------------------------------------------------------
  function penOf(it) {
    const key = it.c != null ? it.c : it.pen;
    if (typeof key === 'string' && /^#[0-9a-f]{6}$/i.test(key)) return key.toLowerCase();
    return PENS[key] || INK;
  }
  function weightInches(it, f) {
    if (typeof it.weight === 'string' && WEIGHTS[it.weight]) return WEIGHTS[it.weight] * f;
    if (finite(it.w) && it.w > 0) return it.w;
    return WEIGHTS.w2 * f;
  }

  function strokeItem(ctx, it, S, k) {
    const p = goodPts(it.pts);
    if (!p.length) return;
    ctx.lineWidth = Math.max(strokeWidth(it) * k, 0.9);
    const keep = finite(it.keep) ? it.keep / 100 : 1;
    const q = thin(p, keep);
    const sp = q.map(S);
    const s0 = sp[0];
    ctx.beginPath();
    ctx.moveTo(s0[0], s0[1]);
    if (p.length === 1) {
      ctx.lineTo(s0[0] + 0.1, s0[1]);
    } else {
      const arc = sp.length > 3 ? strokeArc(sp) : null;
      if (arc) {
        ctx.arc(arc.cx, arc.cy, arc.r, arc.a0, arc.a0 + arc.sweep, arc.sweep < 0);
      } else {
        for (let i = 1; i < q.length - 1; i++) {
          const a = sp[i];
          const m = S([(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]);
          ctx.quadraticCurveTo(a[0], a[1], m[0], m[1]);
        }
        const e = sp[sp.length - 1];
        ctx.lineTo(e[0], e[1]);
      }
    }
    ctx.stroke();
  }

  function pathPrim(ctx, pr, S, annoPx) {
    ctx.lineWidth = annoPx * (pr.heavy ? 2.4 : 1);
    ctx.beginPath();
    goodPts(pr.pts).forEach((q, i) => {
      const s = S(q);
      if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]);
    });
    if (pr.closed) ctx.closePath();
    if (pr.fill) ctx.fill(); else ctx.stroke();
  }

  function paintPrims(ctx, prims, S, k, annoPx) {
    prims.forEach((pr) => {
      if (pr.k === 'path') {
        pathPrim(ctx, pr, S, annoPx);
      } else if (pr.k === 'dot') {
        const sc = S(pr.c);
        ctx.beginPath();
        ctx.arc(sc[0], sc[1], Math.max(pr.r * k, 1), 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.k === 'text') {
        const px = pr.size * k;
        if (!(px >= 2)) return;
        const st = S(pr.at);
        ctx.save();
        ctx.translate(st[0], st[1]);
        if (pr.rot) ctx.rotate(pr.rot);
        ctx.font = px + 'px ' + FONT;
        ctx.textAlign = pr.align || 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(pr.text, 0, 0);
        ctx.restore();
      }
    });
  }

  function drawImage(ctx, it, S, k) {
    const im = imageFor(it.src);
    if (!im) return;
    ctx.globalAlpha = it.noPrint ? 0.55 : 1;
    if (finite(it.rot) && it.rot) {
      const c = S([it.at[0] + it.w / 2, it.at[1] + it.h / 2]);
      ctx.save();
      ctx.translate(c[0], c[1]);
      ctx.rotate(it.rot);
      ctx.drawImage(im, -it.w * k / 2, -it.h * k / 2, it.w * k, it.h * k);
      ctx.restore();
    } else {
      const s = S(it.at);
      ctx.drawImage(im, s[0], s[1], it.w * k, it.h * k);
    }
    ctx.globalAlpha = 1;
  }

  // Paints items onto a 2D context. place = { x, y, k }: the canvas pixel of the item's point (0, 0) and the pixels per
  // real inch. factor is the sheet's real inches per paper inch. No clipping and no background are painted here.
  D.paint = function (ctx, items, factor, place) {
    if (!ctx || !Array.isArray(items)) return;
    const f = posOr(factor, 1);
    const k = place && posOr(place.k, 0) ? place.k : 1;
    const ox = place && finite(place.x) ? place.x : 0, oy = place && finite(place.y) ? place.y : 0;
    const S = (p) => [p[0] * k + ox, p[1] * k + oy];
    const ac = { factor: f, measure: D.measure, caps: true, roundTo: 1 / 16 };
    const annoPx = Math.max(PAPER.line * f * k, 0.75);
    const list = D.clean(items), alpha = place && finite(place.alpha) ? place.alpha : 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    list.forEach((it) => { if (it.kind === 'image') drawImage(ctx, it, S, k); });
    list.forEach((it) => {
      if (it.kind === 'image') return;
      const ink = penOf(it);
      ctx.strokeStyle = ink;
      ctx.fillStyle = ink;
      ctx.globalAlpha = alpha;
      if (it.kind === 'stroke') strokeItem(ctx, it, S, k);
      else if (it.kind === 'line' || it.kind === 'rect') {
        const pts = it.kind === 'rect'
          ? [[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h], [it.x, it.y]]
          : goodPts(it.pts);
        ctx.lineWidth = Math.max(weightInches(it, f) * k, 0.75);
        ctx.beginPath();
        pts.forEach((q, i) => { const s = S(q); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
        ctx.stroke();
      } else if (it.kind === 'note') paintPrims(ctx, noteLayout(it, ac).prims, S, k, annoPx);
      else if (it.kind === 'dim') paintPrims(ctx, dimPrims(it, ac), S, k, annoPx);
      else if (it.kind === 'hatch') paintPrims(ctx, hatchPrimsCached(it, f), S, k, annoPx);
    });
    ctx.globalAlpha = alpha;
  };

  // The primitives of one note, dimension or hatch in real inches, and the corners of a text one, for picking (js/cad.js).
  D.prims = function (it, factor) {
    const f = posOr(factor, 1), ac = { factor: f, measure: D.measure, caps: true, roundTo: 1 / 16 };
    if (it.kind === 'note') return noteLayout(it, ac).prims;
    if (it.kind === 'dim') return dimPrims(it, ac);
    return it.kind === 'hatch' ? hatchPrims(it, f) : [];
  };
  D.textCorners = (p) => textCorners(p, { measure: D.measure });

  // Draws items to fit a canvas of w by h CSS pixels, centred, with pad pixels round the edge. Clears to paper first.
  D.drawFit = function (ctx, items, factor, w, h, pad) {
    ctx.save();
    ctx.fillStyle = PAPER_COLOUR;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    const b = D.bounds(items, factor);
    if (!(b.w > 0 || b.h > 0)) return;
    const room = { w: Math.max(w - 2 * pad, 1), h: Math.max(h - 2 * pad, 1) };
    const k = Math.min(room.w / Math.max(b.w, 1e-6), room.h / Math.max(b.h, 1e-6), 200);
    const x = (w - b.w * k) / 2 - b.u0 * k, y = (h - b.h * k) / 2 - b.v0 * k;
    D.paint(ctx, items, factor, { x: x, y: y, k: k });
  };

  // ---------------------------------------------------------------
  // The sketch library dialog
  // ---------------------------------------------------------------
  const LIB_SITE = 'https://shimmycane.github.io/Detail-Library/';
  const LIB_DATA = LIB_SITE + 'library-data.js';
  let libPromise = null;

  // The Detail Library's list of pictures, loaded once by a script tag. A failed load can be tried again.
  function loadLibrary() {
    if (Array.isArray(root.LIBRARY_ITEMS)) return Promise.resolve(root.LIBRARY_ITEMS);
    if (!libPromise) {
      libPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = LIB_DATA;
        s.async = true;
        let timer = null;
        const fail = (msg) => {
          clearTimeout(timer);
          s.remove();
          libPromise = null;
          reject(new Error(msg));
        };
        timer = setTimeout(() => fail('timeout'), 15000);
        s.onload = () => {
          clearTimeout(timer);
          if (Array.isArray(root.LIBRARY_ITEMS)) resolve(root.LIBRARY_ITEMS);
          else fail('no list');
        };
        s.onerror = () => fail('network');
        document.head.appendChild(s);
      });
    }
    return libPromise;
  }

  // The URL of a library picture on its site. Each path segment is encoded; a path that climbs out is refused.
  function libraryUrl(path) {
    if (typeof path !== 'string' || !path || path.split('/').some((seg) => seg === '..' || seg === '.')) return null;
    return LIB_SITE + path.split('/').map(encodeURIComponent).join('/');
  }

  function rowItems(row) {
    if (!row) return [];
    let items = row.items;
    if (typeof items === 'string') { try { items = JSON.parse(items); } catch (e) { items = []; } }
    return D.clean(items);
  }

  function rowSketchSize(row, factor) {
    const b = D.bounds(rowItems(row), factor);
    return { w: b.w, h: b.h };
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  }

  function createLibrary(opts) {
    const o = opts || {};
    const cloud = o.cloud || {};
    const signedIn = typeof o.signedIn === 'function' ? o.signedIn : () => false;
    const toast = typeof o.toast === 'function' ? o.toast : () => {};
    const insertDetail = o.insertDetail, insertPicture = o.insertPicture;

    let built = null;         // the dialog's parts, once built
    let isOpen = false;
    let gen = 0;              // bumps on every open and close, so late results are dropped
    let rows = new Map();     // sketch id -> row, kept while the dialog is open
    let painted = new Map();  // canvas -> { items, factor }, so an image that loads can repaint it
    let chain = Promise.resolve();
    let io = null, returnFocus = null, prevReady = null;

    function build() {
      const backdrop = el('div', 'dl-backdrop');
      backdrop.hidden = true;
      const dialog = el('section', 'dl-dialog');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'dl-title');

      const head = el('div', 'dl-head');
      const title = el('h2', 'dl-title', 'Sketch library');
      title.id = 'dl-title';
      const close = el('button', 'dl-close', 'Close');
      close.type = 'button';
      head.append(title, close);

      const search = el('input', 'dl-search');
      search.type = 'search';
      search.placeholder = 'Search by name or tag';
      search.setAttribute('aria-label', 'Search by name or tag');

      const body = el('div', 'dl-body');
      const mine = group('My sketches');
      const lib = group('Library pictures');
      body.append(mine.section, lib.section);

      const view = el('div', 'dl-view');
      view.hidden = true;
      const back = el('button', 'dl-back', 'Back to the list');
      back.type = 'button';
      const big = el('canvas', 'dl-big');
      const facts = el('div', 'dl-facts');
      const credit = el('div', 'dl-credit');
      const bigImg = el('img', 'dl-bigimg');
      bigImg.alt = '';
      const put = el('button', 'dl-put', 'Put on the sheet');
      put.type = 'button';
      view.append(back, bigImg, big, facts, credit, put);

      dialog.append(head, search, body, view);
      backdrop.append(dialog);
      document.body.append(backdrop);

      close.addEventListener('click', () => api.close());
      back.addEventListener('click', showList);
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) api.close(); });
      search.addEventListener('input', filter);

      built = { backdrop, dialog, close, search, body, mine, lib, view, back, big, bigImg, facts, credit, put };
      return built;
    }

    function group(name) {
      const section = el('section', 'dl-group');
      const h = el('h3', 'dl-h', name);
      const msg = el('p', 'dl-msg');
      const retry = el('button', 'dl-retry', 'Try again');
      retry.type = 'button';
      retry.hidden = true;
      const grid = el('div', 'dl-grid');
      const none = el('p', 'dl-none', 'Nothing matches that search.');
      none.hidden = true;
      section.append(h, msg, retry, grid, none);
      return { section, msg, retry, grid, none };
    }

    function filter() {
      const q = built.search.value.trim().toLowerCase();
      [built.mine, built.lib].forEach((g) => {
        let shown = 0;
        g.grid.querySelectorAll('.dl-card').forEach((card) => {
          const hit = !q || card.dataset.q.indexOf(q) >= 0;
          card.hidden = !hit;
          if (hit) shown++;
        });
        g.none.hidden = !(q && shown === 0 && g.grid.children.length);
      });
    }

    function showList() {
      built.view.hidden = true;
      built.search.hidden = false;
      built.body.hidden = false;
      painted.delete(built.big);
      built.big.width = 0;
      built.put.onclick = null;
      built.put.disabled = false;
      built.close.focus();
    }

    function showView() {
      built.view.hidden = false;
      built.search.hidden = true;
      built.body.hidden = true;
    }

    function tags(list) {
      return Array.isArray(list) ? list.filter((t) => typeof t === 'string').join(', ') : '';
    }

    // Fits a canvas to its box on screen, so it is sharp on a retina screen.
    function fitCanvas(cv, items, factor, pad) {
      const dpr = root.devicePixelRatio || 1;
      const w = cv.clientWidth || 160, h = cv.clientHeight || 120;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      D.drawFit(ctx, items, factor, w, h, pad);
      painted.set(cv, { items, factor, pad });
    }

    // Sketch cards: the picture is drawn when the card scrolls into view, one at a time.
    function sketchCard(row) {
      const id = row && row.id;
      const card = el('button', 'dl-card');
      card.type = 'button';
      card.dataset.id = String(id);
      const name = row && typeof row.name === 'string' && row.name ? row.name : 'Untitled sketch';
      const pic = el('canvas', 'dl-pic');
      pic.setAttribute('aria-hidden', 'true');
      const label = el('span', 'dl-name', name);
      const scale = row && typeof row.scale === 'string' ? row.scale : '';
      const meta = el('span', 'dl-meta', scale ? 'Scale ' + scale : 'Scale not stated');
      const tagText = tags(row && row.tags);
      const tagLine = el('span', 'dl-tags', tagText);
      card.append(pic, label, meta, tagLine);
      card.dataset.q = (name + ' ' + tagText + ' ' + scale).toLowerCase();
      const job = { id: String(id), card, pic, meta, name, scale, tags: tagText, factor: D.factorOf(scale), loaded: false, queued: false };
      card.__job = job;   // the observer finds the job from its card
      card.addEventListener('click', () => showSketch(job));
      return job;
    }

    function drawSketchJob(job, my) {
      return Promise.resolve().then(() => {
        if (my !== gen || !job.card.isConnected) return null;
        let row = rows.get(job.id);
        if (row) return row;
        return cloud.sketch(job.id).then((r) => { if (my === gen) rows.set(job.id, r); return r; });
      }).then((row) => {
        if (!row || my !== gen) return;
        const items = rowItems(row);
        const size = rowSketchSize(row, job.factor);
        job.meta.textContent = (job.scale ? 'Scale ' + job.scale : 'Scale not stated') + ' · ' + lengthText(size.w) + ' by ' + lengthText(size.h);
        if (typeof row.thumb === 'string' && row.thumb.indexOf('data:image/') === 0) {
          const img = el('img', 'dl-pic');
          img.alt = '';
          img.src = row.thumb;
          job.pic.replaceWith(img);
          job.pic = img;
        } else {
          fitCanvas(job.pic, items, job.factor, 10);
        }
        job.loaded = true;
      }).catch(() => { job.meta.textContent = 'Could not load this sketch.'; });
    }

    function enqueue(job) {
      if (job.loaded || job.queued) return;
      job.queued = true;
      const my = gen;
      chain = chain.then(() => drawSketchJob(job, my));
    }

    function libraryCard(item) {
      const url = libraryUrl(item.path);
      const card = el('button', 'dl-card');
      card.type = 'button';
      const img = el('img', 'dl-pic');
      img.loading = 'lazy';
      img.alt = '';
      img.src = url;
      const title = typeof item.title === 'string' && item.title ? item.title : (typeof item.path === 'string' ? item.path : 'Picture');
      const tagText = tags(item.tags);
      card.append(img, el('span', 'dl-name', title), el('span', 'dl-meta', 'Picture · scale not stated'), el('span', 'dl-tags', tagText));
      card.dataset.q = (title + ' ' + tagText).toLowerCase();
      card.addEventListener('click', () => showLibrary(item, url, title));
      return card;
    }

    function loadMine(my) {
      const g = built.mine;
      g.grid.textContent = '';
      g.retry.hidden = true;
      if (!signedIn()) { g.msg.textContent = 'Sign in (⚙️) to see your sketches.'; return; }
      g.msg.textContent = 'Loading your sketches…';
      Promise.resolve().then(() => cloud.sketches()).then((list) => {
        if (my !== gen) return;
        const items = Array.isArray(list) ? list.filter((r) => r && r.id != null) : [];
        g.msg.textContent = items.length ? '' : 'You have no saved sketches yet.';
        const jobs = items.map(sketchCard);
        jobs.forEach((j) => g.grid.append(j.card));
        if (io) jobs.forEach((j) => io.observe(j.card)); else jobs.forEach(enqueue);
        filter();
      }).catch(() => {
        if (my === gen) g.msg.textContent = 'Your sketches could not be loaded. Check that you are online, then open this again.';
      });
    }

    function loadLib(my) {
      const g = built.lib;
      g.grid.textContent = '';
      g.retry.hidden = true;
      g.msg.textContent = 'Loading the library…';
      loadLibrary().then((list) => {
        if (my !== gen) return;
        const pics = list.filter((it) => it && (it.kind === 'raster' || it.kind === 'svg') && libraryUrl(it.path));
        g.msg.textContent = pics.length ? '' : 'The library has no pictures yet.';
        pics.forEach((it) => g.grid.append(libraryCard(it)));
        filter();
      }).catch(() => {
        if (my !== gen) return;
        g.msg.textContent = 'The library could not be reached. Are you online?';
        g.retry.hidden = false;
      });
    }

    function setBusy(btn, busy) { btn.disabled = busy; }

    function showSketch(job) {
      const my = gen;
      const b = built;
      showView();
      b.bigImg.hidden = true;
      b.big.hidden = false;
      b.big.width = 0;
      b.facts.textContent = '';
      b.credit.textContent = '';
      b.put.disabled = true;
      b.put.textContent = 'Put on the sheet';
      b.facts.append(el('p', 'dl-fact', job.name));
      const status = el('p', 'dl-fact', 'Loading the sketch…');
      b.facts.append(status);
      b.put.onclick = null;
      b.back.focus();
      Promise.resolve().then(() => {
        const row = rows.get(job.id);
        return row || cloud.sketch(job.id).then((r) => { if (my === gen) rows.set(job.id, r); return r; });
      }).then((row) => {
        if (my !== gen || built.view.hidden || !row) return;
        const items = rowItems(row);
        const factor = D.factorOf(job.scale);
        const size = rowSketchSize(row, factor);
        b.facts.textContent = '';
        b.facts.append(el('p', 'dl-fact dl-fact-name', job.name));
        b.facts.append(el('p', 'dl-fact', 'Real size: ' + lengthText(size.w) + ' by ' + lengthText(size.h)));
        b.facts.append(el('p', 'dl-fact', 'Scale: ' + (job.scale || 'not stated')));
        if (job.tags) b.facts.append(el('p', 'dl-fact', 'Tags: ' + job.tags));
        if (!items.length) {
          b.facts.append(el('p', 'dl-fact', 'This sketch has no lines to show.'));
          return;
        }
        fitCanvas(b.big, items, factor, 16);
        b.put.disabled = false;
        b.put.onclick = () => putOnSheet(() => insertDetail({ name: job.name || 'Sketch detail', items, factor, from: { detail: job.id, scale: job.scale || null } }), 'That sketch could not be put on the sheet. Try again.');
      }).catch(() => {
        if (my === gen && !built.view.hidden) status.textContent = 'This sketch could not be loaded. Check that you are online, then try again.';
      });
    }

    function showLibrary(item, url, title) {
      const b = built;
      showView();
      b.big.hidden = true;
      b.bigImg.hidden = false;
      b.bigImg.src = url;
      b.bigImg.alt = title;
      b.facts.textContent = '';
      b.facts.append(el('p', 'dl-fact dl-fact-name', title));
      b.facts.append(el('p', 'dl-fact', 'Scale: not stated'));
      if (typeof item.source === 'string' && item.source) b.facts.append(el('p', 'dl-fact', 'Source: ' + item.source));
      b.credit.textContent = '';
      b.credit.append(el('p', 'dl-fact', 'Credit: ' + (typeof item.credit === 'string' && item.credit ? item.credit : 'none given')));
      const licence = typeof item.licence === 'string' && item.licence ? item.licence : 'not stated';
      b.credit.append(el('p', 'dl-fact', licence === 'unverified' ? 'Licence not checked: for your own reference.' : 'Licence: ' + licence));
      b.put.disabled = false;
      b.put.onclick = () => putOnSheet(async () => {
        const res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const blob = await res.blob();
        if (!blob || !blob.size) throw new Error('empty');
        await insertPicture({ name: title, blob: blob, from: { library: item.path, credit: item.credit || '', licence: licence } });
      }, 'That picture could not be fetched. Check that you are online, then try again.');
      b.back.focus();
    }

    async function putOnSheet(action, failMessage) {
      const b = built;
      b.put.disabled = true;
      try {
        await action();
        api.close();
      } catch (e) {
        toast(failMessage);
        b.put.disabled = false;
      }
    }

    function onKey(e) {
      if (e.key === 'Escape' && isOpen) { e.preventDefault(); api.close(); }
    }

    const api = {
      open() {
        if (isOpen) return;
        const b = built || build();
        isOpen = true;
        gen++;
        const my = gen;
        rows = new Map();
        painted = new Map();
        chain = Promise.resolve();
        returnFocus = document.activeElement;
        b.search.value = '';
        b.search.hidden = false;
        b.body.hidden = false;
        b.view.hidden = true;
        b.backdrop.hidden = false;
        filter();
        if (typeof IntersectionObserver === 'function') {
          io = new IntersectionObserver((entries) => {
            entries.forEach((en) => {
              if (!en.isIntersecting) return;
              io.unobserve(en.target);
              const job = en.target.__job;
              if (job) enqueue(job);
            });
          }, { root: b.body, rootMargin: '200px 0px' });
        } else io = null;
        document.addEventListener('keydown', onKey);
        prevReady = D.onReady;
        D.onReady = () => {
          if (typeof prevReady === 'function') prevReady();
          painted.forEach((p, cv) => { if (cv.isConnected) fitCanvas(cv, p.items, p.factor, p.pad); });
        };
        b.close.focus();
        loadMine(my);
        loadLib(my);
      },
      close() {
        if (!isOpen) return;
        isOpen = false;
        gen++;
        chain = Promise.resolve();
        if (io) { io.disconnect(); io = null; }
        rows = new Map();
        painted = new Map();
        document.removeEventListener('keydown', onKey);
        D.onReady = prevReady;
        prevReady = null;
        built.backdrop.hidden = true;
        built.view.hidden = true;
        built.mine.grid.textContent = '';
        built.lib.grid.textContent = '';
        if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
        returnFocus = null;
      }
    };
    return api;
  }

  D.libraryUrl = libraryUrl;
  D.feetInches = feetInches;
  V.detail = D;
  V.createLibrary = createLibrary;

  if (typeof module !== 'undefined' && module.exports) module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
