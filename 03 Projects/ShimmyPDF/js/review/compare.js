/* ShimmyPDF review/compare: the open file against another PDF. Positioned text and rendered pixels are compared,
   and each difference becomes a "change" cloud (added, removed or changed) with a proposed tier.
   Also holds the text and table readers that summary.js uses (SP.review.text, SP.review.tables). */
(function () {
  'use strict';
  const UI = SP.ui, h = UI.h, V = SP.viewer, G = SP.geom;
  const R = SP.review = SP.review || {};
  const style = document.createElement('style');
  style.textContent = `
    .dialog.rv-wide { width: min(1200px, 96vw); }
    .rv-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 8px; }
    .rv-row input[type=radio], .rv-row input[type=checkbox], .rv-bar input[type=checkbox] { min-height: 0; vertical-align: middle; margin: 0 2px 0 0; }
    .rv-limits { border: 1px solid var(--rule); background: var(--paper); padding: 6px 10px; margin: 8px 0; font-size: 12px; }
    .rv-limits ul { margin: 4px 0; padding-left: 18px; }
    .rv-match { max-height: 30vh; overflow: auto; }
    .rv-scroll { overflow: auto; max-height: 58vh; border: 1px solid var(--soft); background: #cfcbc0; }
    .rv-scroll canvas { display: block; width: 100%; background: #fff; margin: 0 auto; }
    .rv-two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
    .rv-two .rv-scroll canvas { cursor: crosshair; margin: 0; }
    @media (max-width: 700px) { .rv-two { grid-template-columns: minmax(0, 1fr); } }
  `;
  document.head.append(style);
  const CSS_LIMITS = [
    'Line changes finer than about 1 point, very light grey lines, and changes of colour only.',
    'Linework hidden under lettering that also changed.',
    'Text drawn as outlines or inside a scan is compared as pixels only, so its wording is not read.',
    'A revision cloud or tag in the drawing area may be read as new linework (critical).',
    'Pages with no match are not compared. Tiers are proposals: change any of them in the list.',
  ];

  const rotationOf = (pdfPage, page) => (((pdfPage.rotate + ((page && page.rotate) || 0)) % 360) + 360) % 360;
  const viewportOf = (pdfPage, page, scale) => pdfPage.getViewport({ scale: scale || 1, rotation: rotationOf(pdfPage, page) });

  /* Text as lines in page points (top left origin): { str, x, y (baseline), size, angle, box:{x,y,w,h}, marked:[mcid ids] }.
     Pieces on one baseline with less than a space between them are joined; table cells stay apart. */
  async function textLines(pdfPage, page) {
    const vp = viewportOf(pdfPage, page), content = await pdfPage.getTextContent({ includeMarkedContent: true });
    const items = [], stack = [];
    content.items.forEach((it) => {
      if (it.type === 'beginMarkedContentProps' || it.type === 'beginMarkedContent') { stack.push(it.id || null); return; }
      if (it.type === 'endMarkedContent') { stack.pop(); return; }
      if (!it.str || !it.str.trim()) return;
      const t = pdfjsLib.Util.transform(vp.transform, it.transform);
      const len = Math.hypot(t[0], t[1]) || 1, size = Math.hypot(t[2], t[3]) || Math.abs(it.height) || 8;
      items.push({ str: it.str, x: t[4], y: t[5], w: it.width, size, ux: t[0] / len, uy: t[1] / len, marked: stack.filter(Boolean) });
    });
    const lines = [];
    items.forEach((it) => {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.size - it.size) < 0.5 && Math.abs(last.ux - it.ux) < 0.02 && Math.abs(last.uy - it.uy) < 0.02) {
        const dx = it.x - last.x, dy = it.y - last.y, along = dx * last.ux + dy * last.uy, off = Math.abs(dy * last.ux - dx * last.uy), gap = along - last.w;
        if (off < it.size * 0.3 && gap > -it.size * 0.5 && gap < it.size * 0.7) {
          last.str += (gap > it.size * 0.15 && !/\s$/.test(last.str) ? ' ' : '') + it.str;
          last.w = along + it.w; last.marked = last.marked.concat(it.marked); return;
        }
      }
      lines.push(Object.assign({}, it));
    });
    return lines.map((l) => {
      const up = [l.uy, -l.ux], p = (a, b) => [l.x + l.ux * a + up[0] * b, l.y + l.uy * a + up[1] * b];
      return { str: l.str.replace(/\s+/g, ' ').trim(), x: l.x, y: l.y, size: l.size, angle: Math.round(Math.atan2(l.uy, l.ux) * 180 / Math.PI), box: G.bbox([p(0, -l.size * 0.22), p(l.w, -l.size * 0.22), p(l.w, l.size * 0.8), p(0, l.size * 0.8)]), marked: [...new Set(l.marked)] };
    });
  }
  /* Tables: two or more rows, one under the other, each with two or more short cells whose left edges line up.
     Returns [{ rows:[[line]], box, lines:Set }]. */
  function tables(lines) {
    const flat = lines.filter((l) => l.angle === 0).sort((a, b) => a.y - b.y || a.x - b.x), rows = [];
    flat.forEach((l) => {
      const row = rows[rows.length - 1];
      if (row && Math.abs(row.y - l.y) < l.size * 0.4) row.cells.push(l); else rows.push({ y: l.y, cells: [l] });
    });
    rows.forEach((r) => r.cells.sort((a, b) => a.x - b.x));
    const out = [];
    let run = [];
    const aligned = (a, b) => a.cells.filter((c) => b.cells.some((d) => Math.abs(c.x - d.x) < Math.max(6, c.size * 0.8))).length;
    // Two columns of running text also share baselines, so with only two cells they must be very short.
    const short = (r) => r.cells.reduce((s, c) => s + c.str.length, 0) / r.cells.length <= (r.cells.length > 2 ? 36 : 18);
    const end = () => {
      if (run.length >= 2) {
        const all = run.flatMap((r) => r.cells);
        out.push({ rows: run.map((r) => r.cells), lines: new Set(all), box: union(all.map((c) => c.box)) });
      }
      run = [];
    };
    rows.filter((r) => r.cells.length >= 2 && short(r)).forEach((r) => {
      const prev = run[run.length - 1];
      if (prev && (r.y - prev.y > Math.max(prev.cells[0].size * 3.2, 30) || aligned(r, prev) < 2)) end();
      run.push(r);
    });
    end();
    return out;
  }
  const union = (boxes) => G.bbox(boxes.flatMap((b) => [[b.x, b.y], [b.x + b.w, b.y + b.h]]));
  const grow = (b, d) => ({ x: b.x - d, y: b.y - d, w: b.w + 2 * d, h: b.h + 2 * d });
  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const inside = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  R.text = textLines; R.tables = tables; R.viewportOf = viewportOf; R.union = union;

  /* ---------- tiers ---------- */
  const DATE = /^\(?\s*(\d{1,4}[\/.\-]\d{1,2}([\/.\-]\d{2,4})?|\d{1,2}\s+(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\.?\s+\d{2,4}|(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\.?\s+\d{1,2},?\s+\d{4})\s*\)?$/i;
  const ADMIN = /^(ISSUED?\b|ISSUE DATE|DATE\b|REV(ISION)?S?\b|DRAWN\b|CHECKED\b|APPROVED\b|PRINTED\b|PLOT(TED)?\b|PROJECT (NO|NUMBER)|SHEET (NO|NUMBER)?\b|COPYRIGHT|©|Δ)/i;
  const DIMENSION = /\d+\s*'(\s*-?\s*\d)?|\d\s*"|\d+\s*(mm|cm|m|ft|in)\b|\d+\/\d+/i;
  // The corner and side strips where drawing sheets keep the title block.
  const titleZone = (box, w, ht) => { const cx = box.x + box.w / 2, cy = box.y + box.h / 2; return (cx > w * 0.7 && cy > ht * 0.88) || cx > w * 0.92 || cy > ht * 0.95; };
  function textTier(c, ctx) {
    const strs = [c.before, c.after].filter(Boolean), s = strs.join(' ');
    if (strs.every((x) => DATE.test(x)) || strs.some((x) => ADMIN.test(x))) return ['minor', 'issue date or revision'];
    if (titleZone(c.box, ctx.w, ctx.h)) return ['minor', 'title block'];
    if (c.moved) return ['minor', 'moved text'];
    if (c.inTable) return ['critical', 'schedule cell'];
    if (strs.some((x) => /^NOTES?\b/i.test(x))) return ['critical', 'note wording'];
    if (DIMENSION.test(s)) return ['critical', 'dimension'];
    if (strs.some((x) => x.split(/\s+/).length >= 4)) return ['critical', 'note or specification wording'];
    if (/\d/.test(s)) return ['critical', 'number'];
    return ['minor', 'label'];
  }

  /* ---------- text differences ---------- */
  function textDiff(a, b) {   // a: old lines, b: new lines, both in the open page's points
    const left = new Set(a), right = new Set(b), out = [], same = [];
    const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    const pair = (test, score, fn) => {
      const all = [];
      left.forEach((p) => right.forEach((q) => { if (test(p, q)) all.push([score(p, q), p, q]); }));
      all.sort((x, y) => x[0] - y[0]).forEach(([, p, q]) => { if (left.has(p) && right.has(q)) { left.delete(p); right.delete(q); fn(p, q); } });
    };
    pair((p, q) => p.str === q.str && near(p, q) <= Math.max(3, p.size * 0.5), near, (p, q) => same.push([p, q]));
    // Same place, other words: the start, the middle or the end of the line stayed put.
    const mid = (l) => [l.box.x + l.box.w / 2, l.box.y + l.box.h / 2];
    const shift = (p, q) => Math.min(near(p, q), G.dist(mid(p), mid(q)));
    pair((p, q) => p.str !== q.str && (shift(p, q) <= Math.max(6, p.size) || (Math.abs(p.y - q.y) < p.size * 0.4 && overlaps(p.box, q.box))), shift,
      (p, q) => out.push({ source: 'text', kind: 'changed', before: p.str, after: q.str, box: union([p.box, q.box]), lines: [p, q] }));
    pair((p, q) => p.str === q.str, near, (p, q) => out.push({ source: 'text', kind: 'changed', moved: true, before: p.str, after: q.str, box: union([p.box, q.box]), boxes: [p.box, q.box], lines: [p, q] }));
    left.forEach((p) => out.push({ source: 'text', kind: 'removed', before: p.str, after: '', box: p.box, lines: [p] }));
    right.forEach((q) => out.push({ source: 'text', kind: 'added', before: '', after: q.str, box: q.box, lines: [q] }));
    return { changes: out, same };
  }

  /* ---------- pixels ---------- */
  const scaleFor = (w, ht) => Math.min(2, Math.sqrt(6e6 / (w * ht)));
  async function render(pdfPage, page, scale) {
    const vp = viewportOf(pdfPage, page, scale), c = document.createElement('canvas');
    c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    await pdfPage.render({ canvasContext: ctx, viewport: vp, annotationMode: pdfjsLib.AnnotationMode.DISABLE }).promise;
    return c;
  }
  const free = (c) => { if (c) { c.width = 0; c.height = 0; } };
  // Ink mask of a canvas drawn into a W x H frame through the matrix T (frame points from canvas points).
  function inkMask(src, T, scale, W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(T[0], T[1], T[2], T[3], T[4] * scale, T[5] * scale);
    ctx.drawImage(src, 0, 0);
    const data = ctx.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
    for (let i = 0, j = 0; i < m.length; i++, j += 4) m[i] = data[j] * 0.3 + data[j + 1] * 0.59 + data[j + 2] * 0.11 < 232 ? 1 : 0;
    free(c);
    return m;
  }
  function dilate(m, W, H, r) {
    const a = new Uint8Array(W * H), b = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) { let last = -1e9; const o = y * W; for (let x = 0; x < W; x++) { if (m[o + x]) last = x; if (x - last <= r) a[o + x] = 1; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (m[o + x]) last = x; if (last - x <= r) a[o + x] = 1; } }
    for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (a[y * W + x]) last = y; if (y - last <= r) b[y * W + x] = 1; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (a[y * W + x]) last = y; if (last - y <= r) b[y * W + x] = 1; } }
    return b;
  }
  // Groups of marked pixels closer than gap: [{ box (pixels), n }].
  function clusters(mask, W, H, gap) {
    const fat = dilate(mask, W, H, gap), seen = new Uint8Array(W * H), stack = new Int32Array(W * H), out = [];
    for (let i = 0; i < fat.length; i++) {
      if (!fat[i] || seen[i]) continue;
      let top = 0, n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
      stack[top++] = i; seen[i] = 1;
      while (top) {
        const p = stack[--top], x = p % W, y = (p - x) / W;
        if (mask[p]) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy, q = yy * W + xx;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H && fat[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; }
        }
      }
      if (n) out.push({ n, x0, y0, x1: x1 + 1, y1: y1 + 1 });
    }
    return out;
  }
  function lineworkDiff(oldMask, newMask, W, H, scale, skip) {
    const r = Math.max(1, Math.round(scale)), fatOld = dilate(oldMask, W, H, r), fatNew = dilate(newMask, W, H, r);
    const added = new Uint8Array(W * H), removed = new Uint8Array(W * H);
    for (let i = 0; i < added.length; i++) { if (newMask[i] && !fatOld[i]) added[i] = 1; if (oldMask[i] && !fatNew[i]) removed[i] = 1; }
    skip.forEach((b) => {
      const x0 = Math.max(0, Math.floor((b.x - 2) * scale)), x1 = Math.min(W, Math.ceil((b.x + b.w + 2) * scale));
      for (let y = Math.max(0, Math.floor((b.y - 2) * scale)); y < Math.min(H, Math.ceil((b.y + b.h + 2) * scale)); y++) { added.fill(0, y * W + x0, y * W + x1); removed.fill(0, y * W + x0, y * W + x1); }
    });
    const gap = Math.max(2, Math.round(3 * scale));
    const boxes = (mask, kind) => clusters(mask, W, H, gap).filter((c) => c.n >= 4 * scale * scale && Math.max(c.x1 - c.x0, c.y1 - c.y0) >= 2.5 * scale)
      .map((c) => ({ source: 'linework', kind, n: c.n, box: { x: c.x0 / scale, y: c.y0 / scale, w: (c.x1 - c.x0) / scale, h: (c.y1 - c.y0) / scale } }));
    const plus = boxes(added, 'added'), minus = boxes(removed, 'removed');
    // Added and removed ink in the same place is one change.
    for (let i = plus.length - 1; i >= 0; i--) {
      const p = plus[i];
      const j = minus.findIndex((m) => { const u = union([p.box, m.box]); return overlaps(grow(p.box, 2), m.box) && u.w * u.h < 1.8 * Math.max(p.box.w * p.box.h, m.box.w * m.box.h, 100); });
      if (j >= 0) { const m = minus.splice(j, 1)[0]; plus.splice(i, 1); minus.push({ source: 'linework', kind: 'changed', box: union([p.box, m.box]) }); }
    }
    return plus.concat(minus);
  }

  /* ---------- lining up ---------- */
  const IDENTITY = [1, 0, 0, 1, 0, 0];
  // The move, turn and scale that takes p1 to q1 and p2 to q2.
  function similarity(p1, p2, q1, q2) {
    const px = p2[0] - p1[0], py = p2[1] - p1[1], qx = q2[0] - q1[0], qy = q2[1] - q1[1], d = px * px + py * py;
    if (d < 1e-6) return null;
    const a = (px * qx + py * qy) / d, b = (px * qy - py * qx) / d;
    return [a, b, -b, a, q1[0] - a * p1[0] + b * p1[1], q1[1] - b * p1[0] - a * p1[1]];
  }
  // From words that appear once on each sheet: the transform (other -> open) most of them agree with.
  function fromText(open, other) {
    const once = (lines) => { const n = new Map(); lines.forEach((l) => n.set(l.str, n.has(l.str) ? null : l)); return n; };
    const a = once(open), b = once(other), pairs = [];
    b.forEach((q, s) => { const p = a.get(s); if (p && q && s.length > 1) pairs.push([[q.x, q.y], [p.x, p.y]]); });
    if (!pairs.length) return null;
    const some = pairs.slice().sort((x, y) => x[0][0] + x[0][1] - y[0][0] - y[0][1]).filter((_, i, all) => i % Math.ceil(all.length / 24) === 0);
    const candidates = [IDENTITY];
    some.forEach(([q, p], i) => {
      candidates.push(G.move(p[0] - q[0], p[1] - q[1]));
      some.slice(i + 1).forEach(([q2, p2]) => { if (G.dist(q, q2) > 40) { const T = similarity(q, q2, p, p2); if (T && Math.hypot(T[0], T[1]) > 0.2 && Math.hypot(T[0], T[1]) < 5) candidates.push(T); } });
    });
    let best = null, count = 0;
    candidates.forEach((T) => { const n = pairs.filter(([q, p]) => G.dist(G.apply(T, q), p) < 2.5).length; if (n > count) { count = n; best = T; } });
    return count >= Math.min(2, pairs.length) ? best : null;
  }
  // How much of the other sheet's ink falls on ink of the open sheet, and the best small shift.
  function refine(openMask, otherMask, W, H, reach) {
    const fat = dilate(openMask, W, H, 1), pts = [];
    let total = 0;
    for (let i = 0; i < otherMask.length; i++) total += otherMask[i];
    const step = Math.max(1, Math.floor(total / 2500));
    for (let i = 0, n = 0; i < otherMask.length; i++) if (otherMask[i] && n++ % step === 0) pts.push([i % W, (i / W) | 0]);
    const hit = (dx, dy) => { let n = 0; for (const [x, y] of pts) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) n += openMask[yy * W + xx] + fat[yy * W + xx]; } return n; };
    let best = [0, 0], score = hit(0, 0);
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) { const s = hit(dx, dy); if (s > score * 1.002) { score = s; best = [dx, dy]; } }
    return { dx: best[0], dy: best[1], score: pts.length ? score / (2 * pts.length) : 1 };
  }
  // Ink profiles across and down give a shift when the sheet has no usable words (a scan).
  function fromProfiles(a, b, W, H) {
    const profile = (m) => { const x = new Float64Array(W), y = new Float64Array(H); for (let i = 0; i < m.length; i++) if (m[i]) { x[i % W]++; y[(i / W) | 0]++; } return [x, y]; };
    const best = (p, q) => { let at = 0, top = -1; const reach = Math.floor(p.length / 4); for (let d = -reach; d <= reach; d++) { let s = 0; for (let i = Math.max(0, d); i < p.length && i - d < q.length; i++) s += p[i] * q[i - d]; if (s > top || (s === top && Math.abs(d) < Math.abs(at))) { top = s; at = d; } } return at; };
    const [ax, ay] = profile(a), [bx, by] = profile(b);
    return [best(ax, bx), best(ay, by)];
  }

  /* One pair of pages. open = { pdfPage, page }, other = { pdfPage } (either may be null: an empty sheet).
     opts: { otherIs:'new'|'old', T (other -> open, from two points) }. Returns { changes, aligned, how }. */
  async function diffPage(open, other, opts) {
    const w = open.page.w, ht = open.page.h, scale = scaleFor(w, ht), W = Math.ceil(w * scale), H = Math.ceil(ht * scale);
    const openText = open.pdfPage ? await textLines(open.pdfPage, open.page) : [];
    const rawOther = other.pdfPage ? await textLines(other.pdfPage, null) : [];
    let openCanvas = null, otherCanvas = null;
    try {
      openCanvas = open.pdfPage ? await render(open.pdfPage, open.page, scale) : null;
      otherCanvas = other.pdfPage ? await render(other.pdfPage, null, scale) : null;
      const openMask = openCanvas ? inkMask(openCanvas, IDENTITY, scale, W, H) : new Uint8Array(W * H);
      const maskOf = (T) => (otherCanvas ? inkMask(otherCanvas, T, scale, W, H) : new Uint8Array(W * H));
      let T = opts.T || null, how = 'two points';
      if (!T) { T = fromText(openText, rawOther); how = 'matching words'; }
      let otherMask = maskOf(T || IDENTITY);
      if (!T) {
        how = 'page corner';
        T = IDENTITY;
        const [dx, dy] = fromProfiles(openMask, otherMask, W, H);
        if (dx || dy) {
          const moved = G.move(dx / scale, dy / scale), mask = maskOf(moved);
          if (refine(openMask, mask, W, H, 1).score > refine(openMask, otherMask, W, H, 1).score + 0.02) { T = moved; otherMask = mask; how = 'ink pattern'; }
        }
      }
      const fit = refine(openMask, otherMask, W, H, Math.round((opts.T ? 6 : 2) * scale));
      if (fit.dx || fit.dy) { T = T.slice(); T[4] += fit.dx / scale; T[5] += fit.dy / scale; otherMask = maskOf(T); }
      const k = Math.hypot(T[0], T[1]), turn = Math.round(Math.atan2(T[1], T[0]) * 180 / Math.PI);
      const otherText = rawOther.map((l) => {
        const b = l.box, p = G.apply(T, [l.x, l.y]);
        return Object.assign({}, l, { x: p[0], y: p[1], size: l.size * k, angle: l.angle + turn, box: G.bbox(G.rectPts([b.x, b.y], [b.x + b.w, b.y + b.h]).map((q) => G.apply(T, q))) });
      });
      const newer = opts.otherIs !== 'old';
      const oldText = newer ? openText : otherText, newText = newer ? otherText : openText;
      const diff = textDiff(oldText, newText);
      const tabled = new Set([oldText, newText].flatMap((lines) => tables(lines).flatMap((t) => [...t.lines])));
      diff.changes.forEach((c) => { c.inTable = c.lines.some((l) => tabled.has(l)); });
      const skip = diff.changes.flatMap((c) => c.boxes || [c.box]);
      const lines = lineworkDiff(newer ? openMask : otherMask, newer ? otherMask : openMask, W, H, scale, skip);
      const ctx = { w, h: ht };
      lines.forEach((c) => {
        const big = Math.max(c.box.w, c.box.h);
        const [tier, why] = titleZone(c.box, w, ht) ? ['minor', 'title block'] : big < 8 ? ['minor', 'small mark'] : ['critical', 'linework'];
        // A small new shape around a one or two character tag is a revision mark.
        const tag = big < 34 && diff.changes.find((t) => t.kind === 'added' && /^[0-9A-Z]{1,2}$/.test(t.after) && overlaps(c.box, t.box));
        if (tag) { tag.mark = true; c.tier = 'minor'; c.why = 'revision mark'; } else { c.tier = tier; c.why = why; }
        // Differences that sit wholly inside words that did not change are most likely the font being drawn differently.
        if (c.tier === 'critical' && diff.same.some(([p]) => inside(c.box, grow(p.box, 1)))) { c.tier = 'minor'; c.why = 'lettering drawn differently'; }
      });
      diff.changes.forEach((c) => { [c.tier, c.why] = c.mark ? ['minor', 'revision mark'] : textTier(c, ctx); delete c.lines; delete c.boxes; });
      return { changes: diff.changes.concat(lines).sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x), aligned: fit.score > 0.5 || !!opts.T, score: fit.score, how, T };
    } finally { free(openCanvas); free(otherCanvas); }
  }

  /* ---------- the change markup ---------- */
  const LOOK = { added: { stroke: '#1565c0', mark: '+ ADDED', dash: null }, removed: { stroke: '#c62828', mark: '− REMOVED', dash: [5, 3] }, changed: { stroke: '#8e4bb0', mark: '± CHANGED', dash: null } };
  const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  function cloud(pts) {
    let area = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const side = area >= 0 ? 1 : -1, n = (v) => Math.round(v * 100) / 100;
    let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], len = G.dist(a, b), count = Math.max(1, Math.round(len / 9));
      if (!len) return;
      const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = uy * side, ny = -ux * side, s = len / count, out = s * 0.55;
      for (let j = 0; j < count; j++) {
        const p = [a[0] + ux * s * j, a[1] + uy * s * j], q = [p[0] + ux * s, p[1] + uy * s];
        d += ' C' + [p[0] + nx * out, p[1] + ny * out, q[0] + nx * out, q[1] + ny * out, q[0], q[1]].map(n).join(' ');
      }
    });
    return d + ' Z';
  }
  SP.types.register('change', {
    label: 'Change',
    style: { stroke: null, width: null },
    prims(m, s) {
      const data = m.data || {}, look = LOOK[data.kind] || LOOK.changed, critical = m.tier === 'critical';
      const stroke = s.stroke || look.stroke, width = s.width || (critical ? 2 : 0.9), d = cloud(m.pts), b = G.bbox(m.pts);
      const what = data.before && data.after && data.before !== data.after ? `${clip(data.before, 22)} → ${clip(data.after, 22)}` : clip(data.after || data.before || data.why || '', 40);
      const label = `${critical ? '! ' : ''}${look.mark}${what ? '  ' + what : ''}`;
      const ty = b.y > 16 ? b.y - 7 : b.y + b.h + 13, tw = label.length * 7 * (critical ? 0.6 : 0.55);
      return [
        { k: 'path', d: G.line(G.rectPts([b.x - 1, ty - 7], [b.x + tw, ty + 2]), true), stroke: 'none', width: 0, fill: '#ffffff', opacity: 0.85 },
        { k: 'path', d, stroke: 'transparent', width: 9, fill: 'none' },
        { k: 'path', d, stroke, width, dash: s.dash || look.dash, fill: s.fill || 'none', opacity: s.opacity },
        { k: 'text', x: b.x, y: ty, text: label, size: 7, color: stroke, anchor: 'start', bold: critical },
      ];
    },
  });
  function toMarkup(c, pageId, run, z) {
    const b = grow(c.box, 5);
    const word = { added: 'Added', removed: 'Removed', changed: c.moved ? 'Moved' : 'Changed' }[c.kind];
    const text = c.source === 'text'
      ? (c.moved ? `Moved: ${c.after}` : c.kind === 'changed' ? `Changed: ${c.before} → ${c.after}` : `${word}: ${c.after || c.before}`) + ` (${c.why})`
      : `${word} ${c.why}`;
    return SP.store.newMarkup('change', pageId, G.rectPts([b.x, b.y], [b.x + b.w, b.y + b.h]), { id: SP.uid('m') + z, text, tier: c.tier, z, data: { kind: c.kind, before: c.before || '', after: c.after || '', why: c.why, source: c.source, run } });
  }

  /* ---------- a whole run ---------- */
  let other = null;   // { name, pdf, otherIs, match: Map(open page id -> other page index or -1), T: Map(open page id -> matrix) }
  async function load(bytes, name, otherIs) {
    const pdf = await pdfjsLib.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
    if (other && other.pdf) other.pdf.destroy();
    other = { name, pdf, otherIs: otherIs || 'new', T: new Map(), match: new Map(SP.store.pages().map((p, i) => [p.id, i < pdf.numPages ? i : -1])) };
    return other;
  }
  const pageNumber = (id) => SP.store.pages().findIndex((p) => p.id === id) + 1;
  async function sides(page) {
    const i = other.match.get(page.id);
    return [{ page, pdfPage: await V.pdfPage(page) }, { pdfPage: i >= 0 ? await other.pdf.getPage(i + 1) : null }];
  }
  // Compares every matched pair and adds all the clouds as one undo step.
  async function run(progress, stopped) {
    const pairs = SP.store.pages().filter((p) => other.match.get(p.id) >= 0), id = SP.uid('cmp'), marks = [], report = [], doc = SP.doc && SP.doc.id;
    for (let i = 0; i < pairs.length; i++) {
      if (stopped && stopped()) return null;
      if (progress) progress(`Comparing page ${i + 1} of ${pairs.length}…`);
      const [a, b] = await sides(pairs[i]);
      const res = await diffPage(a, b, { otherIs: other.otherIs, T: other.T.get(pairs[i].id) });
      report.push({ page: pageNumber(pairs[i].id), other: other.match.get(pairs[i].id) + 1, aligned: res.aligned, how: res.how, count: res.changes.length, critical: res.changes.filter((c) => c.tier === 'critical').length });
      // A pair that would not line up gets no clouds: they would all be wrong.
      if (res.aligned) res.changes.forEach((c) => marks.push(toMarkup(c, pairs[i].id, id, marks.length + 1)));
      if (a.pdfPage) a.pdfPage.cleanup();
      if (b.pdfPage) b.pdfPage.cleanup();
      await new Promise((r) => setTimeout(r, 0));
    }
    if ((SP.doc && SP.doc.id) !== doc || (stopped && stopped())) return null;
    if (marks.length) SP.store.tx((t) => marks.forEach((m) => t.put('mk:' + m.id, m)));
    const used = new Set(other.match.values());
    const unmatched = [...Array(other.pdf.numPages).keys()].filter((i) => !used.has(i)).map((i) => i + 1);
    return { marks, report, unmatched, noMatch: SP.store.pages().filter((p) => !(other.match.get(p.id) >= 0)).map((p) => pageNumber(p.id)), run: id };
  }

  // Overlay: the old sheet in red, the new one in blue, what is on both in ink.
  async function overlayCanvas(page) {
    const [a, b] = await sides(page);
    const scale = scaleFor(page.w, page.h), W = Math.ceil(page.w * scale), H = Math.ceil(page.h * scale);
    let T = other.T.get(page.id);
    if (!T) T = (await diffPage(a, b, { otherIs: other.otherIs })).T;
    const ca = a.pdfPage ? await render(a.pdfPage, page, scale) : null, cb = b.pdfPage ? await render(b.pdfPage, null, scale) : null;
    const ma = ca ? inkMask(ca, IDENTITY, scale, W, H) : new Uint8Array(W * H), mb = cb ? inkMask(cb, T, scale, W, H) : new Uint8Array(W * H);
    free(ca); free(cb);
    const oldM = other.otherIs === 'old' ? mb : ma, newM = other.otherIs === 'old' ? ma : mb;
    const fo = dilate(oldM, W, H, 1), fn = dilate(newM, W, H, 1);
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const ctx = out.getContext('2d'), img = ctx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const c = (oldM[i] && fn[i]) || (newM[i] && fo[i]) ? [60, 60, 60] : oldM[i] ? [214, 40, 40] : newM[i] ? [20, 100, 210] : [255, 255, 255];
      img.data.set([c[0], c[1], c[2], 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  /* ---------- dialogs ---------- */
  const wide = (body) => body.parentNode.classList.add('rv-wide');
  function zoomBar(canvases) {
    let z = 1;
    const apply = () => canvases.forEach((c) => { const box = c.parentNode.clientWidth - 2; c.style.width = Math.max(100, box * z) + 'px'; });
    return { apply, bar: [h('button', { type: 'button', onclick: () => { z /= 1.5; apply(); } }, 'Zoom −'), h('button', { type: 'button', onclick: () => { z = 1; apply(); } }, 'Fit'), h('button', { type: 'button', onclick: () => { z *= 1.5; apply(); } }, 'Zoom +')] };
  }
  function overlayDialog(startId) {
    UI.dialog('Overlay: old and new', (body) => {
      wide(body);
      const holder = h('div', { class: 'rv-scroll' }), canvas = document.createElement('canvas');
      holder.append(canvas);
      const zoom = zoomBar([canvas]), note = h('span', { class: 'rv-status' }, 'Drawing…');
      const pick = h('select', { id: 'rv-overlay-page', 'aria-label': 'Page' }, SP.store.pages().filter((p) => other.match.get(p.id) >= 0).map((p) => h('option', { value: p.id }, `page ${pageNumber(p.id)} with ${other.name} page ${other.match.get(p.id) + 1}`)));
      if (startId && other.match.get(startId) >= 0) pick.value = startId;
      const show = async () => {
        const page = SP.store.get('page:' + pick.value);
        if (!page) { note.textContent = 'No matched pages.'; return; }
        note.textContent = 'Drawing…';
        try { const c = await overlayCanvas(page); canvas.width = c.width; canvas.height = c.height; canvas.getContext('2d').drawImage(c, 0, 0); free(c); zoom.apply(); note.textContent = 'Red: only in the old file. Blue: only in the new file. Dark: in both.'; }
        catch (e) { SP.err(e); note.textContent = 'Could not draw the overlay.'; }
      };
      pick.addEventListener('change', show);
      body.append(h('div', { class: 'rv-row' }, pick, zoom.bar), h('div', { class: 'rv-row' }, note), holder);
      show();
    });
  }
  // Two points on each sheet, for pages the automatic line-up cannot do.
  function alignDialog(page, done) {
    UI.dialog('Line up by two points', (body, close) => {
      wide(body);
      const mine = document.createElement('canvas'), theirs = document.createElement('canvas'), picks = [[], []];
      const note = h('p', { class: 'rv-status' });
      const use = h('button', { type: 'button', id: 'rv-align-use', disabled: true }, 'Use these points');
      const scales = [1, 1], images = [null, null];
      const paint = (side) => {
        const c = [mine, theirs][side], ctx = c.getContext('2d');
        ctx.drawImage(images[side], 0, 0);
        picks[side].forEach((p, i) => {
          const x = p[0] * scales[side], y = p[1] * scales[side], r = 8 * c.width / Math.max(c.clientWidth, 1);
          ctx.strokeStyle = i ? '#1565c0' : '#c62828'; ctx.lineWidth = r / 4;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.moveTo(x - r * 1.6, y); ctx.lineTo(x + r * 1.6, y); ctx.moveTo(x, y - r * 1.6); ctx.lineTo(x, y + r * 1.6); ctx.stroke();
        });
      };
      const say = () => {
        note.textContent = `Click point 1 then point 2 on each sheet, the same two places, far apart. This sheet: ${picks[0].length}/2. ${other.name}: ${picks[1].length}/2.`;
        use.disabled = picks[0].length !== 2 || picks[1].length !== 2;
      };
      [mine, theirs].forEach((c, side) => c.addEventListener('click', (e) => {
        const box = c.getBoundingClientRect();
        if (picks[side].length === 2) picks[side].length = 0;
        picks[side].push([(e.clientX - box.left) * c.width / box.width / scales[side], (e.clientY - box.top) * c.height / box.height / scales[side]]);
        paint(side); say();
      }));
      const zoom = zoomBar([mine, theirs]);
      use.addEventListener('click', () => {
        const T = similarity(picks[1][0], picks[1][1], picks[0][0], picks[0][1]);
        if (!T) { note.textContent = 'The two points are in the same place. Pick two that are far apart.'; return; }
        other.T.set(page.id, T); close(); done();
      });
      body.append(note, h('div', { class: 'rv-row' }, zoom.bar, use),
        h('div', { class: 'rv-two' }, h('div', null, h('strong', null, 'This sheet'), h('div', { class: 'rv-scroll', 'data-side': 'open' }, mine)), h('div', null, h('strong', null, other.name), h('div', { class: 'rv-scroll', 'data-side': 'other' }, theirs))));
      say();
      (async () => {
        const [a, b] = await sides(page);
        for (const [side, c, s] of [[0, mine, a], [1, theirs, b]]) {
          const vp = viewportOf(s.pdfPage, s.page || null, 1);
          scales[side] = scaleFor(vp.width, vp.height);
          images[side] = await render(s.pdfPage, s.page || null, scales[side]);
          c.width = images[side].width; c.height = images[side].height; paint(side);
        }
        zoom.apply();
      })().catch(SP.err);
    });
  }
  function dialog() {
    if (!SP.doc) { UI.toast('Open a PDF first.'); return; }
    UI.dialog('Compare with another PDF', (body, close) => {
      wide(body);
      let stopped = false, busy = false;
      const file = h('input', { type: 'file', id: 'rv-file', accept: 'application/pdf,.pdf' });
      const radio = (value, text) => h('label', null, h('input', { type: 'radio', name: 'rv-which', value, checked: (other ? other.otherIs : 'new') === value, onchange: () => { if (other) other.otherIs = value; } }), ' ' + text);
      const match = h('div', { class: 'rv-match' }), result = h('div', { class: 'rv-result', role: 'status' });
      const go = h('button', { type: 'button', id: 'rv-go', disabled: true }, 'Compare and cloud');
      const over = h('button', { type: 'button', id: 'rv-overlay', disabled: true, onclick: () => overlayDialog(V.current()) }, 'Overlay view');
      const drawMatch = () => {
        match.textContent = '';
        go.disabled = over.disabled = !other;
        if (!other) return;
        const rows = SP.store.pages().map((p) => {
          const pick = h('select', { 'data-match': p.id, 'aria-label': `Match for page ${pageNumber(p.id)}`, onchange: (e) => { other.match.set(p.id, Number(e.target.value)); other.T.delete(p.id); drawMatch(); } },
            h('option', { value: -1 }, 'no match (skip)'), [...Array(other.pdf.numPages).keys()].map((i) => h('option', { value: i }, 'page ' + (i + 1))));
          pick.value = String(other.match.get(p.id));
          return h('tr', null, h('td', null, `page ${pageNumber(p.id)}${p.label ? ' · ' + p.label : ''}`), h('td', null, pick),
            h('td', null, h('button', { type: 'button', 'data-align': p.id, disabled: !(other.match.get(p.id) >= 0), onclick: () => alignDialog(p, drawMatch) }, other.T.has(p.id) ? 'Points set ✓ (redo)' : 'Line up by two points…')));
        });
        match.append(h('table', null, h('thead', null, h('tr', null, h('th', null, 'This file'), h('th', null, other.name), h('th', null, 'Line-up (automatic unless set)'))), h('tbody', null, rows)));
      };
      file.addEventListener('change', async () => {
        const f = file.files[0];
        if (!f) return;
        result.textContent = 'Reading…';
        // Nothing may run on the last file while the new one is read.
        go.disabled = over.disabled = true; match.textContent = '';
        try { await load(new Uint8Array(await f.arrayBuffer()), f.name, body.querySelector('input[name=rv-which]:checked').value); result.textContent = `${f.name}: ${other.pdf.numPages} pages. Check the page matching below.`; drawMatch(); }
        catch (e) { SP.err(e); result.textContent = 'That file could not be read as a PDF.'; drawMatch(); }
      });
      go.addEventListener('click', async () => {
        if (busy) return;
        busy = true; go.disabled = file.disabled = true;
        try {
          const res = await run((t) => { result.textContent = t; }, () => stopped || !body.isConnected);
          if (res) {
            const failed = res.report.filter((r) => !r.aligned);
            result.textContent = '';
            result.append(h('p', null, h('strong', null, `${res.marks.length} changes clouded, ${res.marks.filter((m) => m.tier === 'critical').length} critical.`), ' One Undo removes them all. They are listed in the Markups panel.'),
              res.report.length ? h('table', null, h('tbody', null, res.report.map((r) => h('tr', null, h('td', null, `page ${r.page} / ${r.other}`), h('td', null, r.aligned ? `lined up by ${r.how}` : 'could NOT line up: use two points'), h('td', null, r.aligned ? `${r.count} changes, ${r.critical} critical` : 'not clouded'))))) : '',
              res.unmatched.length ? h('p', null, `Not compared, only in ${other.name}: page ${res.unmatched.join(', ')}.`) : '',
              res.noMatch.length ? h('p', null, `Not compared, only in this file: page ${res.noMatch.join(', ')}.`) : '');
            if (!failed.length && !res.unmatched.length && !res.noMatch.length && res.marks.length) UI.toast(`${res.marks.length} changes clouded.`);
          }
        } catch (e) { SP.err(e); result.textContent = 'The compare stopped: ' + (e.message || e); }
        busy = false; go.disabled = file.disabled = false;
      });
      body.append(
        h('div', { class: 'rv-row' }, h('label', null, 'Other PDF ', file)),
        h('div', { class: 'rv-row' }, h('span', null, `Open now: ${SP.doc.name}. The other file is`), radio('new', 'the revision (newer)'), radio('old', 'the older one')),
        match, h('div', { class: 'rv-row' }, go, over, h('button', { type: 'button', onclick: () => { stopped = true; close(); } }, 'Close')), result,
        h('div', { class: 'rv-limits' }, h('strong', null, 'Check the sheets yourself too. This compare can miss:'), h('ul', null, CSS_LIMITS.map((t) => h('li', null, t)))));
      drawMatch();
    });
  }
  UI.command({ id: 'review.compare', label: 'Compare with another PDF…', menu: 'Review', run: dialog });
  SP.on('opened', () => { if (other) { other.pdf.destroy(); other = null; } });
  R.compare = { load, run, diffPage, dialog, overlayCanvas, similarity, textTier, limits: CSS_LIMITS, state: () => other };
})();
