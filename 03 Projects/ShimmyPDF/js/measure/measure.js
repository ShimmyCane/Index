/* Scales and dimensions.
   page.scales = [{ id, rect:[x,y,w,h]|null, perPt (real inches per page point), units:'imperial'|'metric', checked, source, label, nts }]
   A dimension stores only its points; its number is worked out from the scale every time it is drawn, so it follows
   moves, stretches and scale changes. All text drawn here stays inside WinAnsi, so the PDF writer can print it. */
(function () {
  'use strict';
  const SP = window.SP, UI = SP.ui, V = SP.viewer, G = SP.geom, h = UI.h;
  const M = SP.measure = {};
  const BLUE = '#1f5f8b';

  /* ---------- reading and formatting ---------- */

  const clean = (s) => String(s).replace(/[″“”]/g, '"').replace(/[′‘’]/g, "'").replace(/''/g, '"').replace(/⁄/g, '/');
  const num = (s) => {           // "1 1/2", "1-1/2", "3/16", "0.25"
    const m = /^(?:(\d+(?:\.\d+)?)[\s-]+)?(\d+)\/(\d+)$/.exec(s.trim());
    return m ? (+m[1] || 0) + m[2] / m[3] : +s;
  };
  const N = '(?:\\d+[\\s-]+\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.?\\d+)';
  const ARCH = new RegExp(`(${N})\\s*"\\s*=\\s*(\\d+(?:\\.\\d+)?)\\s*'(?:\\s*-?\\s*(${N})\\s*")?`, 'g');
  const RATIO = /(^|[^\d.:])1\s*:\s*(\d{1,3}(?:,\d{3})+|\d+)(?![\d:])(?!\s*(?:[ap]\.?m\b|slope))/gi;
  const COMMON = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 200, 250, 500, 1000, 1250, 2000, 2500, 5000];
  const NTS = /\bN\.T\.S\.?|\bNTS\b|\bNOT\s+TO\s+SCALE\b/gi;

  // Every scale written in a piece of text, in order: { label, perPt, units, nts, index }.
  M.readScales = (text) => {
    const s = clean(text || ''), out = [];
    let m;
    ARCH.lastIndex = 0;
    while ((m = ARCH.exec(s))) {
      const paper = num(m[1]), real = +m[2] * 12 + (m[3] ? num(m[3]) : 0);
      if (paper > 0 && real > 0) out.push({ index: m.index, label: m[0].trim(), perPt: real / paper / 72, units: 'imperial', nts: false });
    }
    RATIO.lastIndex = 0;
    while ((m = RATIO.exec(s))) {
      const r = +m[2].replace(/,/g, ''), said = /scale/i.test(s);
      if (r > 0 && (said || (COMMON.includes(r) && r > 1))) out.push({ index: m.index + m[1].length, label: '1:' + r, perPt: r / 72, units: 'metric', nts: false });
    }
    NTS.lastIndex = 0;
    while ((m = NTS.exec(s))) out.push({ index: m.index, label: 'NTS', perPt: null, units: 'imperial', nts: true });
    return out.sort((a, b) => a.index - b.index);
  };
  M.readScale = (text) => { const r = M.readScales(text)[0]; if (!r) return null; delete r.index; return r; };

  // A typed length -> { inches, units } or null. A bare number uses `units`: feet (imperial) or millimetres (metric).
  M.parseLength = (text, units) => {
    const s = clean(text || '').trim().toLowerCase().replace(/,(?=\d{3}\b)/g, '');
    let m = /^(\d*\.?\d+)\s*(mm|cm|m)$/.exec(s);
    if (m) return { inches: m[1] * { mm: 1, cm: 10, m: 1000 }[m[2]] / 25.4, units: 'metric' };
    m = new RegExp(`^(?:(\\d*\\.?\\d+)\\s*(?:'|ft|feet))?\\s*-?\\s*(?:(${N})\\s*(?:"|in|inch|inches))?$`).exec(s);
    if (m && (m[1] || m[2])) return { inches: (+m[1] || 0) * 12 + (m[2] ? num(m[2]) : 0), units: 'imperial' };
    m = /^\d*\.?\d+$/.exec(s);
    if (m) return units === 'metric' ? { inches: +s / 25.4, units: 'metric' } : { inches: +s * 12, units: 'imperial' };
    return null;
  };

  const settings = () => Object.assign({ precision: 16 }, SP.store.get('meta:measure'));
  M.format = (inches, units) => {
    if (inches === null || inches === undefined || !isFinite(inches)) return '?';
    if (units === 'metric') { const mm = inches * 25.4; return mm < 999.5 ? Math.round(mm) + ' mm' : (mm / 1000).toFixed(3) + ' m'; }
    const d = settings().precision;
    let parts = Math.round(Math.abs(inches) * d);
    const feet = Math.floor(parts / (12 * d)); parts -= feet * 12 * d;
    const whole = Math.floor(parts / d);
    let a = parts - whole * d, b = d;
    while (a && a % 2 === 0) { a /= 2; b /= 2; }
    const tail = (a ? (whole ? whole + ' ' : '') + a + '/' + b : String(whole)) + '"';
    return (inches < 0 ? '-' : '') + (feet ? feet + "'-" + tail : tail);
  };
  M.formatArea = (sqin, units) => (units === 'metric' ? (sqin * 0.00064516).toFixed(2) + ' m²' : (sqin / 144).toFixed(1) + ' sq ft');

  /* ---------- scales ---------- */

  const inside = (r, p) => p[0] >= r[0] && p[0] <= r[0] + r[2] && p[1] >= r[1] && p[1] <= r[1] + r[3];
  const scalesOf = (pageId) => ((SP.store.get('page:' + pageId) || {}).scales || []);
  // The smallest detail region holding the point, else the whole-page scale, else null.
  M.at = (pageId, pt) => {
    const all = scalesOf(pageId);
    const regions = pt ? all.filter((s) => s.rect && inside(s.rect, pt)).sort((a, b) => a.rect[2] * a.rect[3] - b.rect[2] * b.rect[3]) : [];
    return regions[0] || all.find((s) => !s.rect) || null;
  };
  // Real inches for a length in page points at a place, or null when there is no usable scale.
  M.toReal = (pageId, lengthPts, pt) => { const s = M.at(pageId, pt); return s && s.perPt ? lengthPts * s.perPt : null; };
  function writeScales(pageId, fn) {
    const page = SP.store.get('page:' + pageId);
    if (!page) return;
    SP.store.tx((t) => t.put('page:' + pageId, Object.assign({}, page, { scales: fn((page.scales || []).slice()) })));
  }
  // Adds or replaces: by id; a page-wide entry replaces the page-wide one.
  M.setScale = (pageId, entry) => {
    const e = Object.assign({ id: SP.uid('sc'), rect: null, checked: false, source: 'typed', nts: false }, entry);
    writeScales(pageId, (list) => {
      const i = list.findIndex((s) => s.id === e.id || (!e.rect && !s.rect));
      if (i >= 0) list[i] = e; else list.push(e);
      return list;
    });
    return e;
  };
  M.removeScale = (pageId, id) => writeScales(pageId, (list) => list.filter((s) => s.id !== id));

  /* ---------- measurement values and drawing ---------- */

  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const add = (a, v, k) => [a[0] + v[0] * k, a[1] + v[1] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const pathLength = (pts, close) => sum(pts.slice(1).map((p, i) => G.dist(pts[i], p))) + (close ? G.dist(pts[pts.length - 1], pts[0]) : 0);
  const areaOf = (pts) => Math.abs(sum(pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return p[0] * q[1] - q[0] * p[1]; }))) / 2;
  const centroid = (pts) => {
    let a = 0, x = 0, y = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; });
    return Math.abs(a) < 1e-6 ? [sum(pts.map((p) => p[0])) / pts.length, sum(pts.map((p) => p[1])) / pts.length] : [x / (3 * a), y / (3 * a)];
  };
  const crosses = (pts) => {
    const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    const n = pts.length;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = pts[i], b = pts[i + 1], c = pts[j], d = pts[(j + 1) % n];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
    return false;
  };

  // How a length of `pts` points at `where` reads: text, inches (or null) and the flag for the label.
  function reading(pageId, pts, where) {
    const s = M.at(pageId, where);
    if (s && s.perPt) return { text: M.format(pts * s.perPt, s.units), inches: pts * s.perPt, scale: s, flag: s.checked ? '' : ' (unchecked)' };
    return { text: (pts / 72).toFixed(2) + '" on paper', inches: null, scale: s, flag: s && s.nts ? ' (NTS)' : ' (no scale)' };
  }
  // The direction a linear or chain dimension runs in.
  function axis(m) {
    const d = (m.data || {}).dir;
    if (d === 'h') return [1, 0];
    if (d === 'v') return [0, 1];
    const n = m.pts.length - 1;          // last point places the line
    return unit([m.pts[n - 1][0] - m.pts[0][0], m.pts[n - 1][1] - m.pts[0][1]]);
  }
  function segments(m) {
    const u = axis(m), q = m.pts[m.pts.length - 1], base = m.pts.slice(0, -1);
    const feet = base.map((p) => add(q, u, dot([p[0] - q[0], p[1] - q[1]], u)));
    return base.slice(1).map((p, i) => ({ a: base[i], b: p, fa: feet[i], fb: feet[i + 1], r: reading(m.page, Math.abs(dot([p[0] - base[i][0], p[1] - base[i][1]], u)), mid(base[i], p)) }));
  }
  function angleOf(m) {
    const [v, a, b, q] = m.pts, ang = (p) => Math.atan2(p[1] - v[1], p[0] - v[0]);
    const turn = (x) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    let a0 = ang(a), sweep = turn(ang(b) - a0);
    if (sweep > Math.PI) { a0 = ang(b); sweep = 2 * Math.PI - sweep; }
    if (q && turn(ang(q) - a0) > sweep) { a0 += sweep; sweep = 2 * Math.PI - sweep; }   // placed on the outer side
    return { v, a0, sweep, r: q ? G.dist(v, q) : Math.min(G.dist(v, a), G.dist(v, b)) * 0.6, deg: sweep * 180 / Math.PI };
  }
  const degrees = (d) => (Math.round(d * 10) / 10) + '°';

  const TYPES = ['dim', 'dimchain', 'dimangle', 'dimradius', 'mlength', 'mpath', 'marea'];
  // The number a measurement shows: { text, inches, sqin, degrees, unchecked, units }.
  M.value = (m) => {
    if (m.type === 'dim' || m.type === 'dimchain') {
      const seg = segments(m), known = seg.every((s) => s.r.inches !== null);
      const scales = new Set(seg.map((s) => s.r.scale && s.r.scale.perPt));
      return { text: seg.map((s) => s.r.text + s.r.flag).join(' | '), inches: known ? sum(seg.map((s) => s.r.inches)) : null, units: known ? seg[0].r.scale.units : null, unchecked: seg.some((s) => s.r.flag !== ''), mixed: scales.size > 1 };
    }
    if (m.type === 'dimangle') { const a = angleOf(m); return { text: degrees(a.deg), degrees: a.deg, inches: null, unchecked: false }; }
    if (m.type === 'dimradius') {
      const r = reading(m.page, G.dist(m.pts[0], m.pts[1]), m.pts[1]);
      return { text: 'R ' + r.text + r.flag, inches: r.inches, units: r.scale && r.scale.units, unchecked: r.flag !== '' };
    }
    if (m.type === 'mlength' || m.type === 'mpath') {
      const r = reading(m.page, pathLength(m.pts), m.pts[0]);
      return { text: r.text + r.flag, inches: r.inches, units: r.scale && r.scale.units, unchecked: r.flag !== '' };
    }
    if (m.type === 'marea') {
      const s = M.at(m.page, centroid(m.pts)), ok = s && s.perPt, pts2 = areaOf(m.pts);
      const sqin = ok ? pts2 * s.perPt * s.perPt : null, per = reading(m.page, pathLength(m.pts, true), centroid(m.pts));
      const area = ok ? M.formatArea(sqin, s.units) : (pts2 / 5184).toFixed(2) + ' sq in on paper';
      return { text: area + per.flag, area, perimeter: per.text, sqin, inches: per.inches, units: ok ? s.units : null, unchecked: per.flag !== '', selfCrossing: crosses(m.pts) };
    }
    return null;
  };

  const path = (d, s, more) => Object.assign({ k: 'path', d, stroke: s.stroke, width: s.width, dash: s.dash, fill: 'none', opacity: s.opacity }, more);
  const hit = (pts, close) => ({ k: 'path', d: G.line(pts, close), stroke: 'transparent', width: 12, fill: 'none' });
  // Text centred on `at`, along direction u (kept readable), on a white patch so linework does not run through it.
  function label(out, s, at, u, lines, lift) {
    let a = Math.atan2(u[1], u[0]) * 180 / Math.PI;
    if (a >= 90.5) a -= 180; else if (a < -89.5) a += 180;
    const r = a * Math.PI / 180, ux = [Math.cos(r), Math.sin(r)], down = [-ux[1], ux[0]];
    const lh = s.size * 1.2, w = Math.max(...lines.map((t) => t.length)) * s.size * 0.52 + 4, total = lines.length * lh;
    const c = add(at, down, -(lift || 0));
    const corner = (x, y) => add(add(c, ux, x), down, y);
    out.push({ k: 'path', d: G.line([corner(-w / 2, -total / 2), corner(w / 2, -total / 2), corner(w / 2, total / 2), corner(-w / 2, total / 2)], true), stroke: 'none', width: 0, fill: '#ffffff', opacity: 0.85 });
    lines.forEach((text, i) => {
      const p = add(c, down, -total / 2 + lh * i + s.size * 0.95);
      out.push({ k: 'text', x: Math.round(p[0] * 100) / 100, y: Math.round(p[1] * 100) / 100, text, size: s.size, color: s.color, anchor: 'middle', rotate: Math.round(a * 100) / 100 });
    });
  }
  const tick = (out, s, p, u) => { const d = unit([u[0] - u[1], u[0] + u[1]]); out.push(path(G.line([add(p, d, -4), add(p, d, 4)]), s, { width: s.width * 2, dash: null })); };
  const withNote = (m, text) => (m.text ? text + '  ' + m.text : text);

  function dimPrims(m, s) {
    const out = [], u = axis(m), seg = segments(m), feet = [seg[0].fa].concat(seg.map((x) => x.fb));
    m.pts.slice(0, -1).forEach((p, i) => {
      const f = feet[i], v = unit([f[0] - p[0], f[1] - p[1]]);
      if (G.dist(p, f) > 0.5) out.push(path(G.line([add(p, v, Math.min(3, G.dist(p, f))), add(f, v, 5)]), s, { width: s.width * 0.7, dash: null }));
    });
    const sorted = feet.slice().sort((a, b) => dot(a, u) - dot(b, u));
    out.push(path(G.line([add(sorted[0], u, -4), add(sorted[sorted.length - 1], u, 4)]), s));
    feet.forEach((f) => tick(out, s, f, u));
    seg.forEach((x, i) => label(out, s, mid(x.fa, x.fb), u, [i === seg.length - 1 ? withNote(m, x.r.text + x.r.flag) : x.r.text + x.r.flag], s.size * 0.8));
    out.push(hit(sorted));
    return out;
  }
  function anglePrims(m, s) {
    const a = angleOf(m), out = [], on = (t, r) => [a.v[0] + r * Math.cos(t), a.v[1] + r * Math.sin(t)];
    [a.a0, a.a0 + a.sweep].forEach((t) => out.push(path(G.line([a.v, on(t, a.r + 6)]), s, { width: s.width * 0.7 })));
    out.push(path(G.arc(a.v[0], a.v[1], a.r, a.a0, a.a0 + a.sweep), s));
    tick(out, s, on(a.a0, a.r), [-Math.sin(a.a0), Math.cos(a.a0)]);
    tick(out, s, on(a.a0 + a.sweep, a.r), [-Math.sin(a.a0 + a.sweep), Math.cos(a.a0 + a.sweep)]);
    const t = a.a0 + a.sweep / 2;
    label(out, s, on(t, a.r + s.size * 1.2), [-Math.sin(t), Math.cos(t)], [withNote(m, degrees(a.deg))]);
    out.push({ k: 'path', d: G.arc(a.v[0], a.v[1], a.r, a.a0, a.a0 + a.sweep), stroke: 'transparent', width: 12, fill: 'none' });
    return out;
  }
  function radiusPrims(m, s) {
    const [c, e, q] = m.pts, at = q || e, out = [], u = unit([e[0] - c[0], e[1] - c[1]]);
    out.push(path(G.line([c, e, at]), s), path(`M${c[0] - 4} ${c[1]} L${c[0] + 4} ${c[1]} M${c[0]} ${c[1] - 4} L${c[0]} ${c[1] + 4}`, s, { width: s.width * 0.7 }));
    out.push(path(G.line([add(add(e, u, -7), [-u[1], u[0]], 2.5), e, add(add(e, u, -7), [u[1], -u[0]], 2.5)], true), s, { fill: s.stroke }));
    label(out, s, at, [1, 0], [withNote(m, M.value(m).text)], at[1] > e[1] ? -s.size * 0.8 : s.size * 0.8);
    out.push(hit([c, e, at]));
    return out;
  }
  function lengthPrims(m, s) {
    const out = [path(G.line(m.pts), s)];
    [[m.pts[0], m.pts[1]], [m.pts[m.pts.length - 1], m.pts[m.pts.length - 2]]].forEach(([p, q]) => { const u = unit([q[0] - p[0], q[1] - p[1]]), v = [-u[1], u[0]]; out.push(path(G.line([add(p, v, 4), add(p, v, -4)]), s, { dash: null })); });
    // Label on the middle of the longest piece.
    let i = 0;
    m.pts.slice(1).forEach((p, k) => { if (G.dist(m.pts[k], p) > G.dist(m.pts[i], m.pts[i + 1])) i = k; });
    const a = m.pts[i], b = m.pts[i + 1];
    label(out, s, mid(a, b), unit([b[0] - a[0], b[1] - a[1]]), [withNote(m, M.value(m).text)], s.size * 0.8);
    out.push(hit(m.pts));
    return out;
  }
  function areaPrims(m, s) {
    const v = M.value(m), out = [path(G.line(m.pts, true), s, { fill: s.fill, opacity: 0.18, stroke: 'none' }), path(G.line(m.pts, true), s)];
    const lines = [withNote(m, 'A = ' + v.text), 'P = ' + v.perimeter];
    if (v.selfCrossing) lines.push('outline crosses itself: area wrong');
    label(out, s, centroid(m.pts), [1, 0], lines);
    out.push(hit(m.pts, true));
    return out;
  }
  const style = { stroke: BLUE, color: '#123a57', width: 0.75, size: 9 };
  const reg = (name, text, need, prims, more) => SP.types.register(name, { label: text, style: Object.assign({}, style, more), prims: (m, s) => (m.pts.length >= need ? prims(m, s) : [path(G.line(m.pts), s)]) });
  reg('dim', 'Dimension', 3, dimPrims);
  reg('dimchain', 'Chain dimension', 3, dimPrims);
  reg('dimangle', 'Angle dimension', 3, anglePrims);
  reg('dimradius', 'Radius dimension', 2, radiusPrims);
  reg('mlength', 'Length', 2, lengthPrims);
  reg('mpath', 'Polyline length', 2, lengthPrims);
  reg('marea', 'Area', 3, areaPrims, { fill: '#4a90c2' });

  /* ---------- snapping ---------- */

  let lineSnap = SP.pref('measure.linework') !== false;
  const linework = new Map();   // page key -> { cells: Map, count, capped } or 'loading'
  const CELL = 24, CAP = 150000;
  const lineKey = (p) => `${SP.doc && SP.doc.id}|${p.src}|${p.index}|${p.rotate || 0}`;
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  // Ends of straight lines, curves and rectangle corners in the PDF's own drawing commands, in page points.
  const pending = new Map();   // page key -> the load under way, so a second caller waits for it
  function loadLinework(page) {
    const key = lineKey(page);
    if (pending.has(key)) return pending.get(key);
    if (linework.has(key)) return Promise.resolve(linework.get(key));
    const job = readLinework(page, key).finally(() => pending.delete(key));
    pending.set(key, job);
    return job;
  }
  async function readLinework(page, key) {
    linework.set(key, 'loading');
    const data = { cells: new Map(), count: 0, capped: false };
    try {
      const p = await V.pdfPage(page);
      if (p) {
        const view = p.getViewport({ scale: 1, rotation: ((p.rotate + (page.rotate || 0)) % 360 + 360) % 360 }).transform;
        const list = await p.getOperatorList(), O = pdfjsLib.OPS, stack = [];
        let ctm = view;
        const put = (x, y) => {
          if (data.count >= CAP) { data.capped = true; return; }
          const pt = G.apply(ctm, [x, y]), k = Math.floor(pt[0] / CELL) + ',' + Math.floor(pt[1] / CELL);
          if (!data.cells.has(k)) data.cells.set(k, []);
          data.cells.get(k).push(pt); data.count++;
        };
        for (let i = 0; i < list.fnArray.length; i++) {
          const fn = list.fnArray[i], a = list.argsArray[i];
          if (fn === O.save) stack.push(ctm);
          else if (fn === O.restore) ctm = stack.pop() || view;
          else if (fn === O.transform) ctm = mul(ctm, a);
          else if (fn === O.paintFormXObjectBegin) { stack.push(ctm); if (a && a[0]) ctm = mul(ctm, a[0]); }
          else if (fn === O.paintFormXObjectEnd) ctm = stack.pop() || view;
          else if (fn === O.constructPath) {
            const ops = a[0], c = a[1];
            let j = 0;
            ops.forEach((op) => {
              if (op === O.moveTo || op === O.lineTo) { put(c[j], c[j + 1]); j += 2; }
              else if (op === O.rectangle) { const [x, y, w, hh] = c.slice(j, j + 4); put(x, y); put(x + w, y); put(x + w, y + hh); put(x, y + hh); j += 4; }
              else if (op === O.curveTo) { put(c[j + 4], c[j + 5]); j += 6; }
              else if (op === O.curveTo2 || op === O.curveTo3) { put(c[j + 2], c[j + 3]); j += 4; }
            });
          }
        }
      }
    } catch (e) { SP.err('Linework snapping is off for this page: ' + e.message); }
    linework.set(key, data);
    return data;
  }
  M.linework = (pageId) => loadLinework(SP.store.get('page:' + pageId));

  // The nearest end of a markup, else of the PDF's linework, within `r` page points.
  function snap(pageId, pt, r, extra) {
    let best = null, d = r;
    const consider = (p, kind) => { const x = G.dist(p, pt); if (x <= d) { d = x; best = { pt: [p[0], p[1]], kind }; } };
    (extra || []).forEach((p) => consider(p, 'point'));
    SP.store.markups(pageId).forEach((m) => { if (!V.filter || V.filter(m)) m.pts.forEach((p) => consider(p, 'markup')); });
    if (best || !lineSnap) return best;
    const page = SP.store.get('page:' + pageId), data = page && linework.get(lineKey(page));
    if (page && !data) loadLinework(page);
    if (data && data !== 'loading') {
      for (let i = Math.floor((pt[0] - r) / CELL); i <= Math.floor((pt[0] + r) / CELL); i++)
        for (let j = Math.floor((pt[1] - r) / CELL); j <= Math.floor((pt[1] + r) / CELL); j++) (data.cells.get(i + ',' + j) || []).forEach((p) => consider(p, 'line'));
    }
    return best;
  }

  /* ---------- the hint bar and HUD ---------- */

  document.head.append(h('style', null, `
    .mbar { flex: 1; min-width: 0; display: flex; gap: 4px; align-items: center; overflow-x: auto; white-space: nowrap; }
    .mbar > button { flex: none; }
    .mbar .hint { order: 9; flex: 0 1 auto; min-width: 16ch; overflow: hidden; text-overflow: ellipsis; margin-left: 6px; font-size: 12px; }
    .mscale { border: 1px solid var(--soft); padding: 4px 6px; margin-bottom: 6px; display: flex; flex-direction: column; gap: 3px; }
    .mbadge { display: inline-block; border: 1px solid var(--rule); border-radius: 3px; padding: 0 5px; font-size: 11px; background: var(--mark); }
    .mbadge.ok { background: #d8ecd9; }
    .mrow { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin: 4px 0; }
    .mlist tr[data-id] { cursor: pointer; }
    .mlist tr[data-id]:hover { background: var(--mark); }
    .hud .m-ghost { pointer-events: none; }
  `));
  let bar = null;
  function showBar(hint, buttons) {
    if (!bar) { bar = h('div', { class: 'mbar', role: 'toolbar', 'aria-label': 'Measure options' }); document.getElementById('optbar').append(bar); }
    bar.textContent = '';
    bar.append(h('span', { class: 'hint', 'aria-live': 'polite' }, hint), ...buttons.map((b) => h('button', { type: 'button', 'data-m': b.id, 'aria-pressed': b.on === undefined ? null : String(b.on), onclick: b.run }, b.label)));
  }
  const hideBar = () => { if (bar) bar.remove(); bar = null; };
  function layer(pageId, name) {
    const hud = V.hud(pageId);
    if (!hud) return null;
    let g = hud.querySelector('.' + name);
    if (!g) g = V.svgEl('g', { class: name + ' m-ghost' }, hud);
    g.textContent = '';
    return g;
  }
  const ours = (t) => !!t && !!t.measureTool;
  function drawRegions() {
    if (!ours(V.tool())) return;
    SP.store.pages().forEach((p) => {
      const g = layer(p.id, 'm-regions');
      if (!g) return;
      (p.scales || []).forEach((s) => {
        if (!s.rect) return;
        const [x, y, w, hh] = s.rect, k = 1 / V.zoom();
        V.draw(g, [{ k: 'path', d: G.line(G.rectPts([x, y], [x + w, y + hh]), true), stroke: '#7a4fb5', width: 1.5 * k, dash: [6 * k, 4 * k], fill: 'none' },
          { k: 'text', x: x + 4 * k, y: y + 13 * k, text: (s.label || 'calibrated') + (s.checked ? '' : ' (unchecked)'), size: 11 * k, color: '#5a2f95' }]);
      });
    });
  }

  /* ---------- tools ---------- */

  // One machine for every point-by-point tool. A point is taken when the pointer lifts, so a pinch never leaves one behind.
  const opts = { dimMode: 'linear', dir: 'aligned', measureMode: 'length', arc3: false };
  let draft = { page: null, pts: [], placing: false };
  let press = null, hover = null, cal = null, region = null;
  const resetDraft = () => { draft = { page: null, pts: [], placing: false }; press = null; };
  const modeOf = (tool) => (tool.id === 'dimension' ? opts.dimMode : tool.id === 'measure' ? opts.measureMode : tool.id);
  const tolerance = (e) => (e.pointerType === 'touch' ? 18 : 10) / V.zoom();

  function snapped(e) {
    let p = e.pt, s = null;
    if (!e.alt) s = snap(e.page, p, tolerance(e), draft.page === e.page ? draft.pts.slice(0, 1) : null);
    if (s) p = s.pt;
    const last = draft.page === e.page && !draft.placing && draft.pts[draft.pts.length - 1];
    if (e.shift && last) {
      const a = Math.round(Math.atan2(e.pt[1] - last[1], e.pt[0] - last[0]) / (Math.PI / 4)) * Math.PI / 4, l = G.dist(last, e.pt);
      p = [last[0] + l * Math.cos(a), last[1] + l * Math.sin(a)]; s = null;
    }
    return { pt: [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000], snap: s };
  }
  function ghost(tool, pageId, cursor, s) {
    const g = layer(pageId, 'm-draft');
    if (!g) return;
    const k = 1 / V.zoom(), pts = draft.page === pageId ? draft.pts : [], mode = modeOf(tool);
    const all = cursor ? pts.concat([cursor]) : pts;
    let shown = null;
    if (draft.placing && cursor) shown = build(mode, pageId, pts.concat([cursor]));
    else if (mode === 'area' && all.length > 2) shown = SP.store.newMarkup('marea', pageId, all);
    else if ((mode === 'length' || mode === 'path') && all.length > 1) shown = SP.store.newMarkup('mpath', pageId, all);
    else if (all.length > 1) V.draw(g, [{ k: 'path', d: G.line(all), stroke: BLUE, width: 1.2 * k, dash: [5 * k, 4 * k], fill: 'none' }]);
    if (shown) V.draw(g, SP.types.prims(shown).filter((p) => p.stroke !== 'transparent'));
    pts.forEach((p) => V.svgEl('circle', { cx: p[0], cy: p[1], r: 3 * k, fill: '#fff', stroke: BLUE, 'stroke-width': 1.5 * k }, g));
    if (s) V.svgEl(s.kind === 'line' ? 'rect' : 'circle', s.kind === 'line' ? { x: s.pt[0] - 5 * k, y: s.pt[1] - 5 * k, width: 10 * k, height: 10 * k, fill: 'none', stroke: '#d9480f', 'stroke-width': 1.5 * k, class: 'm-snap' }
      : { cx: s.pt[0], cy: s.pt[1], r: 6 * k, fill: 'none', stroke: '#d9480f', 'stroke-width': 1.5 * k, class: 'm-snap' }, g);
  }
  const clearGhost = () => SP.store.pages().forEach((p) => layer(p.id, 'm-draft'));

  function build(mode, pageId, pts) {
    const make = (type, data) => SP.store.newMarkup(type, pageId, pts, { data: data || {} });
    if (mode === 'linear') return make('dim', { dir: opts.dir });
    if (mode === 'chain') return make('dimchain', { dir: opts.dir });
    if (mode === 'angle') return make('dimangle');
    if (mode === 'radius') return make('dimradius');
    return make({ length: 'mlength', path: 'mpath', area: 'marea' }[mode]);
  }
  function commit(tool) {
    const m = build(modeOf(tool), draft.page, draft.pts);
    resetDraft(); clearGhost();
    SP.store.addMarkup(m);
    hint(tool);
    return m;
  }
  // Chain, polyline and area: the points are done.
  function finish(tool) {
    const mode = modeOf(tool), need = mode === 'area' ? 3 : 2;
    if (draft.pts.length < need || draft.placing) return;
    if (mode === 'chain') { draft.placing = true; hint(tool); ghost(tool, draft.page, hover, null); } else commit(tool);
  }
  function take(tool, pageId, p, px) {
    const mode = modeOf(tool);
    if (draft.page && draft.page !== pageId) resetDraft();
    draft.page = pageId;
    const n = draft.pts.length, last = draft.pts[n - 1], again = last && G.dist(last, p) < 6 * px;
    if (draft.placing) { draft.pts.push(p); commit(tool); return; }
    if (mode === 'chain' || mode === 'path' || mode === 'area') {
      if (again) { finish(tool); return; }
      if (mode === 'area' && n > 2 && G.dist(draft.pts[0], p) < 8 * px) { commit(tool); return; }
      draft.pts.push(p);
    } else {
      if (again) return;
      draft.pts.push(p);
      if (mode === 'linear' && draft.pts.length === 2) draft.placing = true;
      else if (mode === 'angle' && draft.pts.length === 3) draft.placing = true;
      else if (mode === 'radius' && opts.arc3 && draft.pts.length === 3) {
        const c = G.arc3(...draft.pts);
        if (!c) { UI.toast('Those three points are in a straight line. Pick three points on the curve.'); draft.pts.pop(); }
        else { draft.pts = [[c.cx, c.cy], draft.pts[1]]; draft.placing = true; }
      } else if (mode === 'radius' && !opts.arc3 && draft.pts.length === 2) draft.placing = true;
      else if (mode === 'length' && draft.pts.length === 2) { commit(tool); return; }
      else if (mode === 'calibrate' && draft.pts.length === 2) { const pts = draft.pts, page = draft.page; resetDraft(); clearGhost(); askLength(page, pts[0], pts[1]); return; }
    }
    hint(tool);
  }

  const HINTS = {
    linear: ['Click the first point.', 'Click the second point.', 'Click where the dimension line goes.'],
    chain: ['Click the first point.', 'Click the next point.', 'Click the next point, then Finish (or click the last point again).'],
    angle: ['Click the corner of the angle.', 'Click a point on one side.', 'Click a point on the other side.', 'Click where the arc goes.'],
    radius: ['Click the centre.', 'Click a point on the curve.', 'Click where the label goes.'],
    length: ['Click the first point, or drag.', 'Click the second point.'],
    path: ['Click the first point.', 'Click the next point, then Finish.'],
    area: ['Click the first corner.', 'Click the next corner.', 'Click the next corner; click the first one to close.'],
    calibrate: ['Click one end of a length you know.', 'Click the other end.'],
  };
  function hint(tool) {
    const mode = modeOf(tool), list = HINTS[mode] || [''];
    let text = draft.placing ? 'Click where it goes.' : list[Math.min(draft.pts.length, list.length - 1)];
    if (mode === 'radius' && opts.arc3 && !draft.placing) text = 'Click point ' + (draft.pts.length + 1) + ' of 3 on the curve.';
    const b = [], redo = () => { resetDraft(); clearGhost(); hint(tool); };
    const pick = (key, value, id, label) => b.push({ id, label, on: opts[key] === value, run: () => { opts[key] = value; redo(); } });
    if (tool.id === 'dimension') {
      [['linear', 'Linear'], ['chain', 'Chain'], ['angle', 'Angle'], ['radius', 'Radius']].forEach(([v, l]) => pick('dimMode', v, v, l));
      if (mode === 'linear' || mode === 'chain') [['aligned', 'Aligned'], ['h', 'Horizontal'], ['v', 'Vertical']].forEach(([v, l]) => pick('dir', v, 'dir-' + v, l));
      if (mode === 'radius') b.push({ id: 'arc3', label: '3 points on curve', on: opts.arc3, run: () => { opts.arc3 = !opts.arc3; redo(); } });
    }
    if (tool.id === 'measure') [['length', 'Length'], ['path', 'Polyline'], ['area', 'Area']].forEach(([v, l]) => pick('measureMode', v, v, l));
    if (draft.pts.length) {
      if ((mode === 'chain' || mode === 'path' || mode === 'area') && !draft.placing) b.push({ id: 'finish', label: 'Finish', run: () => finish(tool) });
      b.push({ id: 'cancel', label: 'Cancel', run: redo });
    } else if (mode !== 'angle' && mode !== 'calibrate' && !scalesOf(V.current()).length) {
      text = 'This page has no scale yet. ' + text;
      b.push({ id: 'read', label: 'Read scale…', run: () => readDialog() });
    }
    if (tool.id === 'calibrate' && cal) text = 'Check the scale: ' + text.charAt(0).toLowerCase() + text.slice(1);
    showBar(text, b);
  }

  function pointTool(def) {
    const tool = Object.assign({
      cursor: 'crosshair', measureTool: true,
      down(e) { press = { page: e.page, at: snapped(e), raw: e.pt }; },
      move(e) {
        const s = snapped(e);
        hover = s.pt;
        SP.store.pages().forEach((p) => { if (p.id !== e.page) layer(p.id, 'm-draft'); });
        ghost(tool, e.page, s.pt, s.snap);
      },
      up(e) {
        if (!press) return;
        const from = press, px = 1 / V.zoom();
        press = null;
        const end = snapped(e), dragged = G.dist(from.raw, e.pt) > 8 * px;
        const mode = modeOf(tool), two = (mode === 'linear' || mode === 'length' || mode === 'calibrate') && !draft.pts.length;
        // A drag (Pencil) gives both ends at once.
        if (two && dragged && from.page === e.page) { take(tool, e.page, from.at.pt, px); take(tool, e.page, end.pt, px); }
        else take(tool, from.page, from.page === e.page ? end.pt : from.at.pt, px);
        if (draft.page) ghost(tool, draft.page, null, null);
      },
      cancel() { press = null; },
      dbl() { /* finishing is handled by clicking the last point again */ },
      key_(ev) {
        if (ev.key === 'Escape' && draft.pts.length) { resetDraft(); clearGhost(); hint(tool); return true; }
        if (ev.key === 'Enter') { finish(tool); return true; }
        if (ev.key === 'Backspace' && draft.pts.length) { draft.pts.pop(); draft.placing = false; hint(tool); clearGhost(); if (draft.page) ghost(tool, draft.page, hover, null); return true; }
        return false;
      },
      stop() { resetDraft(); clearGhost(); hideBar(); cal = null; SP.store.pages().forEach((p) => layer(p.id, 'm-regions')); },
    }, def);
    return tool;
  }
  UI.tool(pointTool({ id: 'dimension', icon: '⟷', label: 'Dimension', key: 'd' }));
  UI.tool(pointTool({ id: 'measure', icon: '📏', label: 'Measure length, polyline, area', key: 'm' }));
  const calibrateTool = pointTool({ id: 'calibrate', icon: '⚖', label: 'Calibrate: set or check the scale with two points', key: 'q' });
  UI.tool(calibrateTool);

  // Drag a rectangle for a detail region.
  const regionTool = {
    id: 'scale-region', cursor: 'crosshair', measureTool: true,
    down(e) { press = { page: e.page, a: e.pt }; },
    move(e) {
      if (!press || press.page !== e.page) return;
      const g = layer(e.page, 'm-draft'), k = 1 / V.zoom();
      if (g) V.draw(g, [{ k: 'path', d: G.line(G.rectPts(press.a, e.pt), true), stroke: '#7a4fb5', width: 1.5 * k, dash: [6 * k, 4 * k], fill: 'none' }]);
    },
    up(e) {
      if (!press || press.page !== e.page) return;
      const b = G.bbox([press.a, e.pt]), page = press.page;
      press = null; clearGhost();
      if (b.w * V.zoom() < 12 || b.h * V.zoom() < 12) return;
      const rect = [b.x, b.y, b.w, b.h].map((v) => Math.round(v * 100) / 100), pre = region;
      region = null; UI.use('select');
      if (pre) applyRead(page, pre, rect); else readDialog(page, rect);
    },
    cancel() { press = null; clearGhost(); },
    key_() { return false; },
    stop() { press = null; region = null; clearGhost(); hideBar(); SP.store.pages().forEach((p) => layer(p.id, 'm-regions')); },
  };
  function pickRegion(preset) {
    V.setTool(regionTool); region = preset || null;
    showBar('Drag a rectangle round the detail' + (preset ? ' that is drawn at ' + preset.label : '') + '.', [{ id: 'cancel', label: 'Cancel', run: () => UI.use('select') }]);
  }
  function calibrate(pageId, entry) {
    UI.use('calibrate'); cal = entry ? { page: pageId, id: entry.id } : null; hint(calibrateTool);
  }

  /* ---------- dialogs ---------- */

  // Puts a scale read or typed on the page, unchecked, and goes on to the two-point check.
  function applyRead(pageId, found, rect, unchecked) {
    const e = M.setScale(pageId, { rect: rect || null, perPt: found.perPt, units: found.units, label: found.label, nts: found.nts, source: found.source || 'page text', checked: false });
    if (found.nts) UI.toast('Marked NTS. Calibrate with two points if you still need lengths.');
    else if (!unchecked) calibrate(pageId, e);
    return e;
  }

  function askLength(pageId, a, b) {
    const pts = G.dist(a, b);
    const target = cal && cal.page === pageId ? scalesOf(pageId).find((s) => s.id === cal.id) : null;
    const old = target || M.at(pageId, mid(a, b));
    const units = old ? old.units : 'imperial';
    UI.dialog(target || (old && old.perPt) ? 'Check the scale' : 'Calibrate', (body, close) => {
      const input = h('input', { id: 'm-length', placeholder: units === 'metric' ? 'e.g. 3600 mm or 3.6 m' : "e.g. 12'-0\" or 6\"", autocomplete: 'off' });
      const out = h('p', { id: 'm-verdict', 'aria-live': 'polite' }, 'Type the length as printed on the drawing.');
      const buttons = h('div', { class: 'mrow' });
      const whole = h('input', { type: 'checkbox', id: 'm-whole' });
      const done = () => { cal = null; close(); UI.use('dimension'); };
      const show = () => {
        buttons.textContent = '';
        const len = M.parseLength(input.value, units);
        if (!len || !(len.inches > 0)) { out.textContent = input.value.trim() ? 'Not read as a length.' : 'Type the length as printed on the drawing.'; return; }
        const perPt = len.inches / pts, id = old ? old.id : undefined;
        const rect = whole.checked ? null : old ? old.rect : null;
        const measured = () => {
          if (old && old.rect && whole.checked) M.setScale(pageId, { perPt, units: len.units, checked: true, source: 'calibrated', label: 'calibrated' });
          else M.setScale(pageId, { id, rect, perPt, units: len.units, checked: true, source: old && old.label && old.source !== 'calibrated' ? 'calibrated (text said ' + old.label + ')' : 'calibrated', label: 'calibrated' });
          done();
        };
        const diff = old && old.perPt ? (pts * old.perPt - len.inches) / len.inches : null;
        if (diff !== null && Math.abs(diff) <= 0.01) {
          out.textContent = `Read as ${M.format(len.inches, len.units)}. The scale ${old.label} gives ${M.format(pts * old.perPt, old.units)}: they agree (${(Math.abs(diff) * 100).toFixed(1)}% apart).`;
          buttons.append(h('button', { type: 'button', 'data-m': 'confirm', onclick: () => { M.setScale(pageId, Object.assign({}, old, { checked: true })); done(); } }, 'Confirm the scale'));
        } else {
          out.textContent = `Read as ${M.format(len.inches, len.units)}. ` + (diff === null ? 'This sets the scale.' : `WARNING: the scale ${old.label} gives ${M.format(pts * old.perPt, old.units)}, ${(Math.abs(diff) * 100).toFixed(1)}% apart. The sheet may have been printed at another size, or a point is wrong.`);
          buttons.append(h('button', { type: 'button', 'data-m': 'measured', onclick: measured }, diff === null ? 'Set the scale' : 'Use my measured length'));
          if (diff !== null) buttons.append(h('button', { type: 'button', onclick: () => { close(); calibrate(pageId, old); } }, 'Pick the points again'), h('button', { type: 'button', 'data-m': 'keep', onclick: done }, 'Keep it unchecked'));
        }
      };
      input.addEventListener('input', show); whole.addEventListener('change', show);
      input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); const first = buttons.querySelector('[data-m="confirm"],[data-m="measured"]'); if (first) first.click(); } });
      body.append(h('p', null, `The two points are ${(pts / 72).toFixed(2)}" apart on the sheet.`), h('label', null, 'Real length ', input), out,
        buttons);
      if (old && old.rect) body.insertBefore(h('label', null, whole, ' Use for the whole page, not only this region'), buttons);
    });
  }

  // The page's text with positions, joined into lines.
  async function textLines(pageId) {
    const page = SP.store.get('page:' + pageId), p = page && await V.pdfPage(page);
    if (!p) return [];
    const vp = p.getViewport({ scale: 1, rotation: ((p.rotate + (page.rotate || 0)) % 360 + 360) % 360 });
    const items = (await p.getTextContent()).items.filter((i) => i.str && i.str.trim()).map((i) => {
      const t = i.transform, a = G.apply(vp.transform, [t[4], t[5]]), u = unit([t[0], t[1]]), b = G.apply(vp.transform, [t[4] + u[0] * i.width, t[5] + u[1] * i.width]);
      return { str: i.str, a, b, size: Math.hypot(t[0], t[1]) || i.height || 8 };
    });
    items.sort((x, y) => Math.round((x.a[1] - y.a[1]) / 3) || x.a[0] - y.a[0]);
    const lines = [];
    items.forEach((i) => {
      const l = lines.find((q) => Math.abs(q.b[1] - i.a[1]) < 2.5 && i.a[0] - q.b[0] > -2 && i.a[0] - q.b[0] < q.size * 2.5);
      if (l) { l.str += (i.a[0] - l.b[0] > l.size * 0.15 ? ' ' : '') + i.str; l.b = i.b; } else lines.push(Object.assign({}, i));
    });
    return lines;
  }
  M.findScales = async (pageId) => {
    const out = [];
    (await textLines(pageId)).forEach((l) => M.readScales(l.str).forEach((s) => out.push(Object.assign(s, { at: l.a, line: l.str }))));
    return out;
  };

  async function readDialog(pageId, rect) {
    pageId = pageId || V.current();
    if (!pageId) return;
    let found = [];
    try { found = await M.findScales(pageId); } catch (e) { SP.err(e); }
    if (rect) found.sort((a, b) => (inside(rect, b.at) - inside(rect, a.at)) || G.dist(a.at, [rect[0] + rect[2] / 2, rect[1] + rect[3]]) - G.dist(b.at, [rect[0] + rect[2] / 2, rect[1] + rect[3]]));
    const page = SP.store.get('page:' + pageId);
    const where = (p) => `${p[1] < page.h / 3 ? 'top' : p[1] > page.h * 2 / 3 ? 'bottom' : 'middle'} ${p[0] < page.w / 3 ? 'left' : p[0] > page.w * 2 / 3 ? 'right' : 'centre'}`;
    UI.dialog(rect ? 'Scale for this detail' : 'Scale of this page', (body, close) => {
      body.append(h('p', null, found.length ? 'Found in the text of this page. A printed scale is only trusted after a two-point check: the sheet may have been resized.'
        : 'No scale was found in the text of this page (a scanned sheet has no text). Type one, or calibrate with two points.'));
      const use = (f, unchecked) => { close(); applyRead(pageId, f, rect, unchecked); };
      found.forEach((f) => body.append(h('div', { class: 'mscale', 'data-found': f.label },
        h('div', null, h('strong', null, f.label), ` at ${where(f.at)}${rect && inside(rect, f.at) ? ' (inside the region)' : ''}: "${f.line.slice(0, 60)}"`),
        h('div', { class: 'mrow' },
          h('button', { type: 'button', 'data-m': 'check', onclick: () => use(f) }, f.nts ? 'Mark as NTS' : rect ? 'Use and check' : 'Use for whole page and check'),
          f.nts ? null : h('button', { type: 'button', 'data-m': 'unchecked', onclick: () => use(f, true) }, 'Use unchecked'),
          rect ? null : h('button', { type: 'button', 'data-m': 'region', onclick: () => { close(); pickRegion(f); } }, 'For a detail region…')))));
      const input = h('input', { id: 'm-typed', placeholder: '1/4" = 1\'-0"  or  1:50', autocomplete: 'off' });
      const go = (unchecked) => {
        const s = M.readScale(/^\s*1\s*:/.test(input.value) ? 'scale ' + input.value : input.value);
        if (!s) { UI.toast('Not read as a scale.'); return; }
        use(Object.assign(s, { source: 'typed' }), unchecked);
      };
      input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); go(); } });
      body.append(h('h3', null, 'Or type it'), h('div', { class: 'mrow' }, input, h('button', { type: 'button', 'data-m': 'typed', onclick: () => go() }, 'Use and check'), h('button', { type: 'button', onclick: () => go(true) }, 'Use unchecked'),
        h('button', { type: 'button', onclick: () => { close(); if (rect) { const e = M.setScale(pageId, { rect, perPt: null, units: 'imperial', label: 'to calibrate', source: 'calibrated' }); calibrate(pageId, e); } else calibrate(pageId); } }, 'Calibrate with two points')));
    });
  }

  /* ---------- lists ---------- */

  const list = () => {
    const pages = SP.store.pages(), out = [];
    pages.forEach((p, i) => SP.store.markups(p.id).filter((m) => TYPES.includes(m.type)).forEach((m) => out.push({ m, v: M.value(m), page: p.label || String(i + 1), type: SP.types.get(m.type).label })));
    return out;
  };
  M.list = list;
  M.csv = () => {
    const cell = (v) => { const s = String(v === null || v === undefined ? '' : v); return '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"'; };
    return [['page', 'type', 'value', 'perimeter', 'unchecked', 'note', 'author']].concat(list().map((r) => [r.page, r.type, r.v.text, r.v.perimeter || '', r.v.unchecked ? 'yes' : 'no', r.m.text, r.m.author])).map((r) => r.map(cell).join(',')).join('\r\n');
  };
  function listDialog() {
    UI.dialog('Measurements', (body, close) => {
      const rows = list();
      if (!rows.length) { body.append(h('p', null, 'No dimensions or measurements yet.')); return; }
      const table = h('table', { class: 'mlist' }, h('tr', null, ['Page', 'Type', 'Value', 'By'].map((t) => h('th', null, t))),
        rows.map((r) => h('tr', { 'data-id': r.m.id, tabindex: 0, onclick: () => { close(); V.goTo(r.m.page); UI.use('select'); SP.selection.set([r.m.id]); }, onkeydown: (e) => { if (e.key === 'Enter') e.currentTarget.click(); } },
          h('td', null, r.page), h('td', null, r.type), h('td', null, r.v.text + (r.v.perimeter ? ', perimeter ' + r.v.perimeter : '') + (r.v.mixed ? ' (mixed scales)' : '')), h('td', null, r.m.author))));
      const total = (label, items, key, fmt) => {
        const ok = items.filter((r) => r.v[key] !== null && r.v[key] !== undefined);
        if (!ok.length) return null;
        const open = ok.some((r) => r.v.unchecked) ? ' (includes unchecked scales)' : '';
        return h('p', { 'data-total': label }, `${label}: ${fmt(sum(ok.map((r) => r.v[key])), ok[0].v.units)} from ${ok.length}${ok.length < items.length ? ' of ' + items.length + ' (the rest have no scale)' : ''}${open}`);
      };
      body.append(table,
        ...[total('Total of lengths', rows.filter((r) => r.m.type === 'mlength' || r.m.type === 'mpath'), 'inches', M.format),
          total('Total of areas', rows.filter((r) => r.m.type === 'marea'), 'sqin', M.formatArea)].filter(Boolean),
        h('div', { class: 'mrow' }, h('button', { type: 'button', onclick: () => navigator.clipboard.writeText(M.csv()).then(() => UI.toast('Copied as CSV.'), (e) => SP.err('Could not copy: ' + e.message)) }, 'Copy as CSV')));
    });
  }

  /* ---------- panel, menu, settings ---------- */

  let panelBody = null;
  function drawPanel() {
    if (!panelBody) return;
    panelBody.textContent = '';
    const pageId = V.current(), list_ = scalesOf(pageId);
    if (!pageId || !SP.store.get('page:' + pageId)) { panelBody.append('No page open.'); return; }
    if (!list_.length) panelBody.append(h('p', null, 'No scale on this page. Dimensions show paper size only.'));
    list_.forEach((s) => panelBody.append(h('div', { class: 'mscale', 'data-scale': s.id },
      h('div', null, h('strong', null, s.label || 'calibrated'), ' ', s.rect ? 'detail region' : 'whole page'),
      h('div', null, h('span', { class: s.checked ? 'mbadge ok' : 'mbadge' }, s.nts && !s.perPt ? 'NTS' : s.checked ? 'checked' : 'unchecked'), ' ' + s.source),
      h('div', { class: 'mrow' },
        h('button', { type: 'button', 'data-m': 'check', onclick: () => calibrate(pageId, s) }, s.checked ? 'Check again' : 'Check'),
        h('button', { type: 'button', 'data-m': 'remove', onclick: () => M.removeScale(pageId, s.id) }, 'Remove')))));
    panelBody.append(h('div', { class: 'mrow' },
      h('button', { type: 'button', 'data-m': 'read', onclick: () => readDialog() }, 'Read from page…'),
      h('button', { type: 'button', 'data-m': 'region', onclick: () => pickRegion() }, 'Detail region…'),
      h('button', { type: 'button', 'data-m': 'calibrate', onclick: () => calibrate(pageId) }, 'Calibrate'),
      h('button', { type: 'button', 'data-m': 'list', onclick: listDialog }, 'List…')));
  }
  UI.panel({ id: 'scale', side: 'right', title: 'Scale', icon: '⚖', mount(body) { panelBody = body; drawPanel(); } });

  const open = () => !!V.current();
  const cmd = (id, label, run) => UI.command({ id, label, menu: 'Measure', run, enabled: open });
  cmd('measure.read', 'Read scale from page…', () => readDialog());
  cmd('measure.region', 'Scale for a detail region…', () => pickRegion());
  cmd('measure.calibrate', 'Calibrate with two points', () => calibrate(V.current()));
  const use = (tool, key, mode) => () => { opts[key] = mode; UI.use(tool); };
  cmd('measure.linear', 'Linear dimension', use('dimension', 'dimMode', 'linear'));
  cmd('measure.chain', 'Chain dimension', use('dimension', 'dimMode', 'chain'));
  cmd('measure.angle', 'Angle dimension', use('dimension', 'dimMode', 'angle'));
  cmd('measure.radius', 'Radius dimension', use('dimension', 'dimMode', 'radius'));
  cmd('measure.length', 'Measure length', use('measure', 'measureMode', 'length'));
  cmd('measure.path', 'Measure polyline length', use('measure', 'measureMode', 'path'));
  cmd('measure.area', 'Measure area and perimeter', use('measure', 'measureMode', 'area'));
  cmd('measure.list', 'List measurements…', listDialog);

  UI.setting({ title: 'Measuring', mount(part) {
    const snapBox = h('input', { type: 'checkbox', id: 'm-linesnap' });
    snapBox.checked = lineSnap;
    snapBox.addEventListener('change', () => { lineSnap = snapBox.checked; SP.pref('measure.linework', lineSnap); });
    const prec = h('select', { id: 'm-precision' }, [2, 4, 8, 16, 32].map((d) => h('option', { value: d }, '1/' + d + '"')));
    prec.value = settings().precision;
    prec.addEventListener('change', () => SP.store.tx((t) => t.put('meta:measure', Object.assign({}, settings(), { precision: +prec.value }))));
    part.append(h('label', null, snapBox, ' Snap to the linework of the PDF (hold Alt to snap to nothing)'), h('br'), h('label', null, 'Imperial lengths to the nearest ', prec, ' (saved with the document)'));
  } });

  SP.on('tool', (t) => {
    if (!ours(t)) return;
    SP.selection.set([]);
    drawRegions();
    if (t !== regionTool) { if (t.id !== 'calibrate') cal = null; hint(t); }
    const page = SP.store.get('page:' + V.current());
    if (page && lineSnap) loadLinework(page);
  });
  SP.on('change', (c) => {
    const scales = c.keys.some((k) => k.startsWith('page:') || k === 'meta:measure');
    if (!scales) return;
    V.refresh(); drawRegions(); drawPanel();
    const t = V.tool();
    if (ours(t) && t !== regionTool) hint(t);
  });
  SP.on('page', drawPanel);
  SP.on('zoom', drawRegions);
  SP.on('opened', () => { linework.clear(); pending.clear(); resetDraft(); drawPanel(); });
})();
