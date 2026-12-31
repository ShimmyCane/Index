/* Markup types, the select tool, the drawing tools and the clipboard (builder A).
   Boxes are four corners, so move, scale and rotate work through pts like every other type. */
(function () {
  'use strict';
  const G = SP.geom, V = SP.viewer, UI = SP.ui, S = SP.store, h = UI.h;
  const M = SP.markup = {};
  const DEG = Math.PI / 180;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const add = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k)];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const angleOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const BOX = new Set(['text', 'callout', 'rect', 'cloud', 'ellipse', 'highlight', 'stamp', 'signature']);
  M.isBox = (m) => BOX.has(m.type) && m.pts.length >= 4;
  const corners = (x, y, w, ht) => G.rectPts([x, y], [x + w, y + ht]);

  /* ---------- prims ---------- */
  const meter = document.createElement('canvas').getContext('2d');
  const textWidth = (s, size, bold) => { meter.font = `${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`; return meter.measureText(s).width; };
  const wrap = (text, size, width) => {
    const out = [];
    String(text).split('\n').forEach((para) => {
      let line = '';
      para.split(' ').forEach((word) => {
        const next = line ? line + ' ' + word : word;
        if (textWidth(next, size) <= width) { line = next; return; }
        if (line) out.push(line);
        line = word;
        while (line.length > 1 && textWidth(line, size) > width) {
          let n = line.length - 1;
          while (n > 1 && textWidth(line.slice(0, n), size) > width) n--;
          out.push(line.slice(0, n)); line = line.slice(n);
        }
      });
      out.push(line);
    });
    return out;
  };
  const PAD = 4;
  const textHeight = (m) => { const s = SP.types.style(m); return wrap(m.text, s.size, Math.max(8, G.dist(m.pts[0], m.pts[1]) - 2 * PAD)).length * s.size * 1.2 + 2 * PAD; };
  const solid = (c) => c && c !== 'none';
  const path = (d, s, more) => Object.assign({ k: 'path', d, stroke: solid(s.stroke) && s.width > 0 ? s.stroke : 'none', width: s.width, dash: s.dash, fill: s.fill || 'none', opacity: s.opacity }, more);
  const hit = (d) => ({ k: 'path', d, stroke: 'transparent', width: 10, fill: 'none', opacity: 0, hit: true });
  // An end of a line: tip is the end, from is where the line comes from.
  const head = (kind, tip, from, s) => {
    if (!kind || kind === 'none') return [];
    const u = unit(sub(tip, from)), n = [-u[1], u[0]], size = 5 + 2 * s.width, color = solid(s.stroke) ? s.stroke : '#1d1d1d';
    if (kind === 'arrow') { const b = add(tip, u, -size); return [{ k: 'path', d: G.line([tip, add(b, n, size * 0.38), add(b, n, -size * 0.38)], true), stroke: color, width: 0.5, fill: color, opacity: s.opacity }]; }
    if (kind === 'dot') { const r = size * 0.3; return [{ k: 'path', d: G.arc(tip[0], tip[1], r, 0, 2 * Math.PI) + ' Z', stroke: color, width: 0.5, fill: color, opacity: s.opacity }]; }
    const d = unit(add(u, n));
    return [{ k: 'path', d: G.line([add(tip, d, size * 0.6), add(tip, d, -size * 0.6)]), stroke: color, width: s.width * 1.6, fill: 'none', opacity: s.opacity }];
  };
  const linePrims = (d, m, s, a, fa, b, fb) => {
    const ends = (m.data || {}).ends || {};
    return [path(d, s, { fill: 'none' }), ...head(ends.start, a, fa, s), ...head(ends.end, b, fb, s), hit(d)];
  };
  // Lines of text inside a box of four corners, following its rotation.
  const textPrims = (m, s) => {
    const [p0, p1, , p3] = m.pts, u = unit(sub(p1, p0)), v = unit(sub(p3, p0)), a = angleOf(p0, p1) / DEG;
    const w = G.dist(p0, p1), center = s.align === 'center';
    return wrap(m.text, s.size, Math.max(8, w - 2 * PAD)).map((text, i) => {
      const at = add(add(p0, u, center ? w / 2 : PAD), v, PAD + s.size * (0.85 + i * 1.2));
      return { k: 'text', x: at[0], y: at[1], text, size: s.size, color: s.color, anchor: center ? 'middle' : 'start', rotate: a || 0, bold: !!s.bold };
    }).filter((p) => p.text);
  };
  const nearestOnBox = (pts, to) => {
    const c = [0, 1, 2, 3].map((i) => mid(pts[i], pts[(i + 1) % 4]));
    return c.sort((a, b) => G.dist(a, to) - G.dist(b, to))[0];
  };
  const noteP = (m, s) => {
    const box = m.pts.slice(0, 4), d = G.line(box, true), out = [];
    m.pts.slice(4).forEach((tip) => {
      const from = nearestOnBox(box, tip), ld = G.line([from, tip]);
      out.push(path(ld, s, { fill: 'none' }), ...head('arrow', tip, from, s), hit(ld));
    });
    out.push(path(d, s), ...textPrims(m, s), hit(d));
    return out;
  };
  SP.types.register('text', { label: 'Text note', style: { fill: '#fffdf0', width: 1 }, prims: noteP });
  SP.types.register('callout', { label: 'Text with leader', style: { fill: '#fffdf0', width: 1 }, prims: noteP });
  SP.types.register('rect', { label: 'Box', prims: (m, s) => { const d = G.line(m.pts, true); return [path(d, s), hit(d)]; } });
  const cloudPath = (pts, r) => {
    let area = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const sign = area >= 0 ? 1 : -1, n2 = (v) => Math.round(v * 100) / 100;
    let d = `M${n2(pts[0][0])} ${n2(pts[0][1])}`;
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], len = G.dist(a, b);
      if (len < 0.5) return;
      const u = unit(sub(b, a)), n = [u[1] * sign, -u[0] * sign], count = Math.max(1, Math.round(len / r)), step = len / count;
      for (let k = 0; k < count; k++) {
        const p = add(a, u, k * step), q = add(a, u, (k + 1) * step);
        d += ' C' + [...add(add(p, n, step * 0.55), u, -step * 0.08), ...add(add(q, n, step * 0.55), u, step * 0.08), ...q].map(n2).join(' ');
      }
    });
    return d + ' Z';
  };
  SP.types.register('cloud', { label: 'Cloud', prims: (m, s) => { const d = cloudPath(m.pts, (m.data || {}).arc || 14); return [path(d, s), hit(d)]; } });
  SP.types.register('line', { label: 'Line', prims: (m, s) => linePrims(G.line(m.pts), m, s, m.pts[0], m.pts[1], m.pts[m.pts.length - 1], m.pts[m.pts.length - 2]) });
  SP.types.register('polyline', { label: 'Polyline', prims: (m, s) => linePrims(G.line(m.pts), m, s, m.pts[0], m.pts[1], m.pts[m.pts.length - 1], m.pts[m.pts.length - 2]) });
  SP.types.register('polygon', { label: 'Polygon', prims: (m, s) => { const d = G.line(m.pts, true); return [path(d, s), hit(d)]; } });
  SP.types.register('arc', { label: 'Arc', prims: (m, s) => {
    const [a, b, c] = m.pts, arc = c && G.arc3(a, b, c);
    if (!arc) return linePrims(G.line(m.pts), m, s, a, b, m.pts[m.pts.length - 1], m.pts[m.pts.length - 2]);
    const dir = Math.sign(arc.a1 - arc.a0), back = (p, ang, k) => [p[0] + k * dir * Math.sin(ang), p[1] - k * dir * Math.cos(ang)];
    return linePrims(G.arc(arc.cx, arc.cy, arc.r, arc.a0, arc.a1), m, s, a, back(a, arc.a0, -10), c, back(c, arc.a1, 10));
  } });
  SP.types.register('ellipse', { label: 'Ellipse', prims: (m, s) => {
    const [p0, p1, p2, p3] = m.pts, c = mid(p0, p2), u = sub(mid(p1, p2), c), v = sub(mid(p2, p3), c), k = 0.5523;
    const P = (a, b) => [c[0] + a * u[0] + b * v[0], c[1] + a * u[1] + b * v[1]].map((x) => Math.round(x * 100) / 100).join(' ');
    const d = `M${P(1, 0)} C${P(1, k)} ${P(k, 1)} ${P(0, 1)} C${P(-k, 1)} ${P(-1, k)} ${P(-1, 0)} C${P(-1, -k)} ${P(-k, -1)} ${P(0, -1)} C${P(k, -1)} ${P(1, -k)} ${P(1, 0)} Z`;
    return [path(d, s), hit(d)];
  } });
  SP.types.register('pen', { label: 'Freehand', prims: (m, s) => { const d = G.line(m.pts); return [path(d, s, { fill: 'none' }), hit(d)]; } });
  SP.types.register('highlight', { label: 'Highlight', style: { stroke: 'none', fill: '#ffe600', opacity: 0.35 }, prims: (m, s) => [path(G.line(m.pts, true), s)] });
  SP.types.register('stamp', { label: 'Stamp', style: { width: 2, fill: 'none' }, prims: (m, s) => {
    const [p0, p1, , p3] = m.pts, w = G.dist(p0, p1), ht = G.dist(p0, p3), u = unit(sub(p1, p0)), v = unit(sub(p3, p0)), a = angleOf(p0, p1) / DEG;
    const color = solid(s.stroke) ? s.stroke : '#c02626', inset = Math.min(3, ht / 6);
    const inner = [add(add(p0, u, inset), v, inset), add(add(p1, u, -inset), v, inset), add(add(m.pts[2], u, -inset), v, -inset), add(add(p3, u, inset), v, -inset)];
    const date = (m.data || {}).date;
    const line = (text, size, y) => { const at = add(add(p0, u, w / 2), v, y); return { k: 'text', x: at[0], y: at[1], text, size, color, anchor: 'middle', rotate: a, bold: true }; };
    const size = Math.max(1, Math.min(ht * (date ? 0.42 : 0.56), (w - 4 * inset) / (textWidth(m.text || ' ', 100, true) / 100)));
    const out = [path(G.line(m.pts, true), s), path(G.line(inner, true), s, { width: s.width / 3, fill: 'none' }), line(m.text, size, date ? ht * 0.45 + size * 0.1 : ht / 2 + size * 0.36)];
    if (date) out.push(line(date, Math.min(size * 0.6, ht * 0.25), ht * 0.82));
    out.push(hit(G.line(m.pts, true)));
    return out;
  } });
  SP.types.register('count', { label: 'Count mark', style: { size: 10, width: 1.2, fill: '#ffffff' }, prims: (m, s) => {
    const [c] = m.pts, r = s.size * 0.9, d0 = m.data || {}, color = solid(s.stroke) ? s.stroke : '#c02626';
    const poly = (list) => G.line(list.map(([x, y]) => [c[0] + x * r, c[1] + y * r]), true);
    const shape = d0.shape === 'square' ? poly([[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]])
      : d0.shape === 'triangle' ? poly([[0, -1.3], [1.2, 0.8], [-1.2, 0.8]])
        : d0.shape === 'diamond' ? poly([[0, -1.25], [1.25, 0], [0, 1.25], [-1.25, 0]])
          : G.arc(c[0], c[1], r, 0, 2 * Math.PI) + ' Z';
    const out = [path(shape, s, { stroke: color })];
    if (d0.num) { const size = s.size * (d0.num > 99 ? 0.75 : 1); out.push({ k: 'text', x: c[0], y: c[1] + size * 0.36, text: String(d0.num), size, color, anchor: 'middle', bold: true }); }
    else out.push({ k: 'path', d: G.arc(c[0], c[1], r * 0.3, 0, 2 * Math.PI) + ' Z', stroke: color, width: 1, fill: color });
    return out;
  } });
  SP.types.register('signature', { label: 'Signature (not secure)', style: { stroke: '#10306b', width: 1.2 }, prims: (m, s) => {
    const [p0, p1, , p3] = m.pts, u = sub(p1, p0), v = sub(p3, p0);
    const out = ((m.data || {}).strokes || []).map((st) => path(G.line(st.map(([x, y]) => [p0[0] + u[0] * x + v[0] * y, p0[1] + u[1] * x + v[1] * y])), s, { fill: 'none' }));
    out.push({ k: 'path', d: G.line(m.pts, true), stroke: 'transparent', width: 4, fill: 'transparent', opacity: 0, hit: true });
    return out;
  } });

  /* ---------- shared helpers ---------- */
  const get = (id) => S.get('mk:' + id);
  const visible = (m) => !V.filter || V.filter(m);
  const selected = () => SP.selection.ids().map(get).filter(Boolean);
  const topZ = (pageId) => S.markups(pageId).reduce((z, m) => Math.max(z, m.z || 0), 0);
  M.newClass = '';   // style class given to new markups
  M.make = (type, page, pts, more) => {
    const m = S.newMarkup(type, page, pts, more);
    if (M.newClass && !(more && more.group)) m.style = Object.assign({ cls: M.newClass }, m.style);
    return m;
  };
  // Adds markups as one undo step, on top, and selects them.
  M.add = (list, select) => {
    const z = new Map();
    S.tx((t) => list.forEach((m) => {
      z.set(m.page, (z.has(m.page) ? z.get(m.page) : topZ(m.page)) + 1);
      m.z = z.get(m.page); t.put('mk:' + m.id, m);
    }));
    if (select !== false) SP.selection.set(list.map((m) => m.id));
    return list;
  };
  const put = (list) => { if (list.length) S.tx((t) => list.forEach((m) => t.put('mk:' + m.id, m))); };
  M.update = put;
  const withGroups = (ids) => {
    const out = new Set(ids);
    ids.forEach((id) => { const m = get(id); if (m && m.group) S.markups(m.page).forEach((o) => { if (o.group === m.group && visible(o)) out.add(o.id); }); });
    return [...out];
  };
  M.transform = (m, matrix, turn) => {
    const out = SP.types.transform(m, matrix);
    if (turn && m.pts.length === 1) out.data = Object.assign({}, m.data, { angle: (((m.data || {}).angle || 0) + turn) % 360 });
    return out;
  };

  /* ---------- geometry as numbers ---------- */
  M.geometry = (m) => {
    const p = m.pts;
    if (M.isBox(m)) {
      const c = mid(p[0], p[2]), w = G.dist(p[0], p[1]), ht = G.dist(p[0], p[3]);
      return { x: c[0] - w / 2, y: c[1] - ht / 2, w, h: ht, angle: angleOf(p[0], p[1]) / DEG };
    }
    const b = G.bbox(p);
    return Object.assign(b, { angle: p.length > 1 ? angleOf(p[0], p[1]) / DEG : (m.data || {}).angle || 0 });
  };
  M.setGeometry = (m, key, value) => {
    const g = M.geometry(m), box = M.isBox(m);
    if (key === 'x' || key === 'y') return M.transform(m, G.move(key === 'x' ? value - g.x : 0, key === 'y' ? value - g.y : 0));
    if (key === 'angle') {
      const turn = value - g.angle, c = box ? mid(m.pts[0], m.pts[2]) : [g.x + g.w / 2, g.y + g.h / 2];
      return M.transform(m, G.rotate(turn * DEG, c), turn);
    }
    const old = g[key];
    if (!(value > 0) || old < 1e-6) return m;
    const sx = key === 'w' ? value / old : 1, sy = key === 'h' ? value / old : 1;
    if (!box) return M.transform(m, G.scale(sx, sy, [g.x, g.y]));
    return scaleBox(m, sx, sy, m.pts[0], g.angle * DEG, true);
  };
  // Scale in a box's own frame about a point; leader tips stay unless all is set.
  function scaleBox(m, sx, sy, anchor, a, boxOnly) {
    const to = G.rotate(-a, anchor), sc = G.scale(sx, sy, anchor), back = G.rotate(a, anchor);
    return Object.assign({}, m, { pts: m.pts.map((p, i) => (boxOnly && i > 3 ? p : G.apply(back, G.apply(sc, G.apply(to, p))))) });
  }

  /* ---------- clipboard, order, groups ---------- */
  let clip = [], last = null, pasted = 0;
  M.lastPoint = () => last;
  const copyOf = (m, page, dx, dy, groups) => {
    const out = JSON.parse(JSON.stringify(M.transform(m, G.move(dx, dy))));
    out.id = SP.uid('m'); out.page = page; out.author = SP.nick(); out.at = new Date().toISOString(); out.status = 'open';
    if (m.group) { if (!groups.has(m.group)) groups.set(m.group, SP.uid('g')); out.group = groups.get(m.group); }
    return out;
  };
  const renumber = (list) => {
    const next = new Map();
    list.forEach((m) => {
      if (m.type !== 'count' || !m.data.num) return;
      const set = m.data.set;
      if (!next.has(set)) next.set(set, M.nextNumber(set));
      m.data.num = next.get(set); next.set(set, m.data.num + 1);
    });
    return list;
  };
  M.copy = () => {
    const list = selected();
    if (!list.length) return 0;
    clip = JSON.parse(JSON.stringify(list.sort((a, b) => (a.z || 0) - (b.z || 0)))); pasted = 0;
    UI.status(`Copied ${clip.length}`);
    return clip.length;
  };
  M.remove = () => {
    const ids = SP.selection.ids();
    if (ids.length) S.tx((t) => ids.forEach((id) => t.del('mk:' + id)));
    SP.selection.set([]);
  };
  M.cut = () => { if (M.copy()) M.remove(); };
  /* paste(): at the pointer when it is over the current page, else a step off the original.
     paste({ inPlace:true, pages:[ids] }): same place on the current page, or on each page given. */
  M.paste = (o) => {
    o = o || {};
    if (!clip.length) { UI.toast('Nothing to paste. Copy a markup first.'); return []; }
    const pages = o.pages || [V.current()].filter(Boolean);
    // Onto several pages: a page still holding the originals in that very place gets no second copy on top.
    const held = (p) => o.pages && clip.every((c) => { const now = get(c.id); return now && now.page === p && JSON.stringify(now.pts) === JSON.stringify(c.pts); });
    let dx = 0, dy = 0;
    if (!o.inPlace) {
      const b = G.bbox(clip.flatMap((m) => m.pts));
      if (last && last.page === pages[0]) { dx = last.pt[0] - b.x; dy = last.pt[1] - b.y; } else { pasted++; dx = dy = 12 * pasted; }
    }
    const list = pages.filter((p) => !held(p)).flatMap((p) => { const groups = new Map(); return clip.map((m) => copyOf(m, p, dx, dy, groups)); });
    return M.add(renumber(list));
  };
  M.duplicate = () => { const groups = new Map(), list = selected(); return list.length ? M.add(renumber(list.map((m) => copyOf(m, m.page, 12, 12, groups)))) : []; };
  M.group = () => { const list = selected(); if (list.length < 2) return; const g = SP.uid('g'); put(list.map((m) => Object.assign({}, m, { group: g }))); };
  M.ungroup = () => put(selected().filter((m) => m.group).map((m) => { const o = Object.assign({}, m); delete o.group; return o; }));
  M.order = (how) => {
    const ids = new Set(SP.selection.ids()), pages = new Set(selected().map((m) => m.page)), changed = [];
    pages.forEach((page) => {
      const list = S.markups(page), sel = list.filter((m) => ids.has(m.id)), rest = list.filter((m) => !ids.has(m.id));
      let out;
      if (how === 'front') out = rest.concat(sel);
      else if (how === 'back') out = sel.concat(rest);
      else {
        out = list.slice();
        const step = how === 'forward' ? 1 : -1;
        const idx = out.map((m, i) => i).filter((i) => ids.has(out[i].id));
        (step > 0 ? idx.reverse() : idx).forEach((i) => { const j = i + step; if (j >= 0 && j < out.length && !ids.has(out[j].id)) [out[i], out[j]] = [out[j], out[i]]; });
      }
      out.forEach((m, i) => { if (m.z !== i + 1) changed.push(Object.assign({}, m, { z: i + 1 })); });
    });
    put(changed);
  };
  M.selectAll = () => SP.selection.set(S.markups(V.current()).filter(visible).map((m) => m.id));
  M.nudge = (dx, dy) => put(selected().map((m) => M.transform(m, G.move(dx, dy))));
  M.nextNumber = (set) => S.list('mk:').reduce((n, m) => (m.type === 'count' && m.data.set === set ? Math.max(n, m.data.num || 0) : n), 0) + 1;
  M.pasteInPlaceDialog = () => {
    if (!clip.length) { UI.toast('Nothing to paste. Copy a markup first.'); return; }
    UI.dialog('Paste in place on pages', (body, close) => {
      const pages = S.pages();
      const boxes = pages.map((p, i) => h('input', { type: 'checkbox', 'data-page': p.id, checked: p.id === V.current() }));
      const range = h('input', { id: 'pipRange', placeholder: 'e.g. 2-5, 8' });
      range.addEventListener('input', () => {
        const want = new Set();
        range.value.split(',').forEach((part) => { const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (m) for (let i = +m[1]; i <= Math.min(+(m[2] || m[1]), pages.length); i++) want.add(i); });
        boxes.forEach((b, i) => { b.checked = want.has(i + 1); });
      });
      body.append(h('p', null, `${clip.length} markup(s), same position on every page ticked.`), h('label', null, 'Pages ', range),
        h('div', null, h('button', { type: 'button', onclick: () => boxes.forEach((b) => { b.checked = true; }) }, 'All'), ' ', h('button', { type: 'button', onclick: () => boxes.forEach((b) => { b.checked = false; }) }, 'None')),
        h('div', { style: 'max-height:40vh;overflow:auto;margin:8px 0' }, pages.map((p, i) => h('label', { style: 'display:block' }, boxes[i], ' ', p.label || 'Page ' + (i + 1)))),
        h('button', { type: 'button', id: 'pipGo', onclick: () => {
          const ids = boxes.filter((b) => b.checked).map((b) => b.dataset.page);
          if (!ids.length) { UI.toast('Tick at least one page.'); return; }
          close(); M.paste({ inPlace: true, pages: ids });
        } }, 'Paste'));
    });
  };

  /* ---------- text editor on the page ---------- */
  let editor = null, justClosed = false;
  M.editing = () => !!editor;
  M.closedNow = () => justClosed;
  // done(text) is called once, on blur, Escape or Ctrl+Enter.
  M.edit = (m, done) => {
    if (editor) editor.finish();
    const pageEl = V.pageEl(m.page);
    if (!pageEl) return;
    const s = SP.types.style(m), z = V.zoom(), a = angleOf(m.pts[0], m.pts[1]) / DEG;
    const area = h('textarea', { class: 'mkEdit', 'aria-label': 'Markup text', placeholder: 'Type here' });
    area.value = m.text;
    Object.assign(area.style, { left: m.pts[0][0] * z + 'px', top: m.pts[0][1] * z + 'px', width: Math.max(90, G.dist(m.pts[0], m.pts[1]) * z) + 'px', height: Math.max(34, G.dist(m.pts[0], m.pts[3]) * z) + 'px', fontSize: s.size * z + 'px', padding: PAD * z + 'px', color: s.color, transform: `rotate(${a}deg)` });
    let over = false;
    const finish = () => {
      if (over) return;
      over = true; editor = null; justClosed = true; setTimeout(() => { justClosed = false; }, 0);
      const text = area.value.replace(/\s+$/, ''); area.remove(); done(text);
    };
    area.addEventListener('blur', finish);
    area.addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); e.stopPropagation(); finish(); document.getElementById('view').focus({ preventScroll: true }); } });
    area.addEventListener('input', () => { area.style.height = Math.max(area.clientHeight, area.scrollHeight) + 'px'; });
    ['pointerdown', 'pointermove', 'pointerup', 'dblclick'].forEach((n) => area.addEventListener(n, (e) => e.stopPropagation()));
    pageEl.append(area); editor = { finish };
    area.focus({ preventScroll: true });
  };
  const fitText = (m) => {
    const need = textHeight(m), have = G.dist(m.pts[0], m.pts[3]);
    return need > have ? scaleBox(m, 1, need / Math.max(1, have), m.pts[0], angleOf(m.pts[0], m.pts[1]), true) : m;
  };
  M.editText = (id) => {
    const m = get(id);
    if (!m) return;
    M.edit(m, (text) => { const now = get(id); if (now && text !== now.text) put([fitText(Object.assign({}, now, { text }))]); });
  };

  /* ---------- tool options bar ---------- */
  const bar = h('div', { id: 'toolOpts', hidden: true, role: 'group', 'aria-label': 'Tool options' });
  const options = new Map();
  let folded = false;
  M.options = (toolId, build) => options.set(toolId, build);
  M.refreshOptions = () => {
    const t = V.tool(), build = t && options.get(t.id);
    bar.textContent = ''; bar.hidden = !build;
    if (build) {
      const fold = h('button', { type: 'button', id: 'optFold', 'aria-label': 'Fold tool options', 'aria-expanded': String(!folded), onclick: () => { folded = !folded; M.refreshOptions(); } }, folded ? '▸ ' + t.icon + ' options' : '▾');
      bar.append(fold); if (!folded) build(bar);
    }
  };

  /* ---------- drawing tools ---------- */
  const zoomed = (px) => px / V.zoom();
  const preview = (page, m) => {
    const hud = V.hud(page);
    if (!hud) return;
    hud.textContent = '';
    if (m) { const g = V.svgEl('g', { class: 'preview', 'pointer-events': 'none' }, hud); V.draw(g, SP.types.prims(m).filter((p) => !p.hit)); }
  };
  M.preview = preview;
  const draft = (type, page, pts, more) => Object.assign({ id: 'draft', type, page, pts, style: M.newClass ? { cls: M.newClass } : {}, text: '', data: {} }, more);
  const snap45 = (a, b) => { const ang = Math.round(angleOf(a, b) / (Math.PI / 4)) * Math.PI / 4, d = G.dist(a, b); return [a[0] + d * Math.cos(ang), a[1] + d * Math.sin(ang)]; };
  const square = (a, b) => { const s = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); return [a[0] + s * Math.sign(b[0] - a[0] || 1), a[1] + s * Math.sign(b[1] - a[1] || 1)]; };
  const boxFrom = (a, b) => corners(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  // Press, drag, release. make(start, end, e, tapped) returns { type, pts, more } or null.
  const dragTool = (def, make) => {
    let start = null;
    UI.tool(Object.assign({ cursor: 'crosshair',
      down(e) { if (justClosed) return; start = e; },
      move(e) {
        if (!start) return;
        const r = make(start.pt, e.pt, e, false);
        if (r) preview(start.page, draft(r.type, start.page, r.pts, r.more));
      },
      up(e) {
        if (!start) return;
        const s = start; start = null; preview(s.page, null);
        const tapped = G.dist(s.pt, e.pt) < zoomed(5), r = make(s.pt, e.pt, e, tapped);
        if (r) (r.commit || ((m) => M.add([m])))(M.make(r.type, s.page, r.pts, r.more));
      },
      cancel() { if (start) preview(start.page, null); start = null; },
      stop() { if (editor) editor.finish(); start = null; },
      key_(ev) { if (ev.key === 'Escape' && start) { this.cancel(); return true; } return false; },
    }, def));
  };
  // A text box that is written before it is stored, so creating it is one undo step.
  const writeNew = (m) => {
    M.edit(m, (text) => {
      if (text) { M.add([fitText(Object.assign(m, { text }))]); return; }
      if (m.pts.length > 4) M.add([M.make('line', m.page, [nearestOnBox(m.pts.slice(0, 4), m.pts[4]), m.pts[4]], { data: { ends: { end: 'arrow' } } })]);
    });
  };
  const toolDefs = {
    text: { id: 'text', icon: 'T', label: 'Text note', key: 't' },
    callout: { id: 'callout', icon: '↗T', label: 'Text with leader arrow (drag from the tip to the text)', key: 'a' },
  };
  UI.tool({ id: 'select', icon: '↖', label: 'Select', key: 'v' });   // behaviour added below
  dragTool(toolDefs.text, (a, b, e, tapped) => ({ type: 'text', pts: tapped ? corners(a[0], a[1], 160, 24) : corners(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(40, Math.abs(b[0] - a[0])), Math.max(20, Math.abs(b[1] - a[1]))), commit: writeNew }));
  dragTool(toolDefs.callout, (a, b, e, tapped) => {
    const to = tapped ? [a[0] + 50, a[1] - 40] : b, left = to[0] < a[0];
    return { type: 'callout', pts: [...corners(to[0] - (left ? 150 : 0), to[1] - 12, 150, 24), a], commit: writeNew };
  });
  dragTool({ id: 'rect', icon: '▭', label: 'Box', key: 'b' }, (a, b, e, tapped) => (tapped ? null : { type: 'rect', pts: boxFrom(a, e.shift ? square(a, b) : b) }));
  dragTool({ id: 'cloud', icon: '☁', label: 'Cloud', key: 'c' }, (a, b, e, tapped) => (tapped ? null : { type: 'cloud', pts: boxFrom(a, b) }));
  dragTool({ id: 'ellipse', icon: '◯', label: 'Ellipse' }, (a, b, e, tapped) => (tapped ? null : { type: 'ellipse', pts: boxFrom(a, e.shift ? square(a, b) : b) }));
  dragTool({ id: 'highlight', icon: '▮', label: 'Highlight' }, (a, b, e, tapped) => (tapped ? null : { type: 'highlight', pts: boxFrom(a, b) }));

  // Freehand pen.
  let stroke = null;
  UI.tool({ id: 'pen', icon: '✎', label: 'Freehand pen', cursor: 'crosshair',
    down(e) { stroke = { page: e.page, pts: [e.pt] }; },
    move(e) { if (stroke && G.dist(e.pt, stroke.pts[stroke.pts.length - 1]) > zoomed(1.5)) { stroke.pts.push(e.pt); preview(stroke.page, draft('pen', stroke.page, stroke.pts)); } },
    up() { const s = stroke; stroke = null; if (!s) return; preview(s.page, null); if (s.pts.length > 1) M.add([M.make('pen', s.page, s.pts)], false); },
    cancel() { if (stroke) preview(stroke.page, null); stroke = null; },
  });

  // Tools that take points one at a time. Points are added on release, so a second finger (pinch) adds nothing.
  const pointTool = (def, rule) => {
    let pts = [], page = null, pressed = null, lastUp = null;
    const reset = () => { if (page) preview(page, null); pts = []; page = null; pressed = null; };
    const finish = () => {
      const list = pts.slice(), on = page;
      reset(); M.refreshOptions();
      if (list.length >= rule.min) M.add([M.make(rule.type, on, list, rule.more ? rule.more() : undefined)]);
    };
    const show = (cursor) => {
      if (!page) return;
      const list = cursor ? [...pts, cursor] : pts;
      if (list.length > 1) preview(page, draft(rule.type === 'arc' && list.length < 3 ? 'line' : rule.type, page, list, rule.more ? rule.more() : undefined));
    };
    const tool = Object.assign({ cursor: 'crosshair',
      down(e) { if (justClosed) return; if (page && e.page !== page) finish(); pressed = e; },
      move(e) {
        if (page && e.page !== page) return;
        if (pressed && rule.drag && !pts.length && G.dist(pressed.pt, e.pt) >= zoomed(5)) { preview(pressed.page, draft(rule.type, pressed.page, [pressed.pt, e.shift ? snap45(pressed.pt, e.pt) : e.pt], rule.more && rule.more())); return; }
        if (page) show(e.shift ? snap45(pts[pts.length - 1], e.pt) : e.pt);
      },
      up(e) {
        if (!pressed) return;
        const start = pressed; pressed = null;
        if (rule.drag && !pts.length && G.dist(start.pt, e.pt) >= zoomed(5)) {
          page = start.page; pts = [start.pt, e.shift ? snap45(start.pt, e.pt) : e.pt]; finish(); return;
        }
        const pt = e.shift && pts.length ? snap45(pts[pts.length - 1], e.pt) : e.pt;
        const double = lastUp && e.event.timeStamp - lastUp.t < 400 && G.dist(lastUp.pt, pt) < zoomed(8);
        lastUp = { t: e.event.timeStamp, pt };
        if (pts.length && (double || (!rule.max && G.dist(pt, pts[pts.length - 1]) < zoomed(6)))) { finish(); return; }
        if (rule.closed && pts.length > 2 && G.dist(pt, pts[0]) < zoomed(8)) { finish(); return; }
        const first = !pts.length;
        page = start.page; pts.push(pt);
        if (rule.max && pts.length >= rule.max) { finish(); return; }
        show(); if (first) M.refreshOptions();
      },
      cancel() { pressed = null; show(); },
      stop() { if (pts.length >= rule.min && !rule.max) finish(); else reset(); },
      key_(ev) {
        if (!page) return false;
        if (ev.key === 'Escape') { reset(); M.refreshOptions(); return true; }
        if (ev.key === 'Enter') { finish(); return true; }
        if (ev.key === 'Backspace') { pts.pop(); if (!pts.length) reset(); else { preview(page, null); show(); } return true; }
        return false;
      },
    }, def);
    UI.tool(tool);
    if (!rule.max) M.options(def.id, (el) => el.append(h('span', null, 'Click each point; double-click, Enter or Finish to end.'), h('button', { type: 'button', id: 'ptFinish', onclick: finish }, 'Finish')));
    else M.options(def.id, (el) => el.append(h('span', null, rule.hint)));
  };
  pointTool({ id: 'line', icon: '╱', label: 'Line', key: 'l' }, { type: 'line', min: 2, max: 2, drag: true, hint: 'Drag, or click both ends. Shift: 45° steps.' });
  pointTool({ id: 'polyline', icon: '⋀', label: 'Polyline', key: 'p' }, { type: 'polyline', min: 2 });
  pointTool({ id: 'polygon', icon: '⬠', label: 'Polygon' }, { type: 'polygon', min: 3, closed: true });
  pointTool({ id: 'arc', icon: '◠', label: 'Arc (3 points)', key: 'r' }, { type: 'arc', min: 3, max: 3, hint: 'Click the start, a point on the arc, then the end.' });

  /* ---------- stamps ---------- */
  const STAMPS = [['APPROVED', '#1e7a34'], ['APPROVED AS NOTED', '#1e7a34'], ['REVISE AND RESUBMIT', '#b35c00'], ['REJECTED', '#c02626'], ['REVIEWED', '#1f5f8b'], ['FOR CONSTRUCTION', '#1f5f8b'], ['NOT FOR CONSTRUCTION', '#c02626'], ['PRELIMINARY', '#b35c00'], ['VOID', '#c02626']];
  const stamps = () => STAMPS.concat(SP.pref('stamps') || []);
  let stampAt = 0, stampDate = false;
  M.options('stamp', (el) => {
    const pick = h('select', { id: 'stampPick', 'aria-label': 'Stamp' }, stamps().map((s, i) => h('option', { value: i, selected: i === stampAt }, s[0])));
    pick.addEventListener('change', () => { stampAt = +pick.value; });
    const date = h('input', { type: 'checkbox', id: 'stampDate', checked: stampDate });
    date.addEventListener('change', () => { stampDate = date.checked; });
    const text = h('input', { id: 'stampNew', placeholder: 'your own stamp', maxlength: 60, size: 18 }), color = h('input', { type: 'color', value: '#1f5f8b', 'aria-label': 'Stamp colour' });
    el.append(pick, h('label', null, date, ' name and date'), text, color, h('button', { type: 'button', id: 'stampAdd', onclick: () => {
      if (!text.value.trim()) return;
      SP.pref('stamps', (SP.pref('stamps') || []).concat([[text.value.trim().toUpperCase(), color.value]]));
      stampAt = stamps().length - 1; M.refreshOptions();
    } }, 'Save stamp'));
    if (stampAt >= STAMPS.length) el.append(h('button', { type: 'button', onclick: () => { const own = SP.pref('stamps') || []; own.splice(stampAt - STAMPS.length, 1); SP.pref('stamps', own); stampAt = 0; M.refreshOptions(); } }, 'Forget it'));
  });
  dragTool({ id: 'stamp', icon: '▣', label: 'Stamp', key: 'k' }, (a, b, e, tapped) => {
    const [text, color] = stamps()[stampAt] || STAMPS[0];
    const w = textWidth(text, 16, true) + 24, ht = stampDate ? 40 : 28;
    const data = stampDate ? { date: SP.nick() + '  ' + new Date().toISOString().slice(0, 10) } : {};
    return { type: 'stamp', pts: tapped ? corners(a[0] - w / 2, a[1] - ht / 2, w, ht) : boxFrom(a, b), more: { text, style: { stroke: color }, data } };
  });

  /* ---------- counts ---------- */
  const SHAPES = ['circle', 'square', 'triangle', 'diamond'], COLORS = ['#c02626', '#1f5f8b', '#1e7a34', '#b35c00', '#6b2fa0', '#1d1d1d'];
  // Sets live in the document: meta:counts = { name: { color, shape, numbered } }.
  M.countSets = () => Object.assign({ 'Count 1': { color: COLORS[0], shape: 'circle', numbered: true } }, S.get('meta:counts') || {});
  let countSet = 'Count 1';
  const currentSet = () => { const sets = M.countSets(); if (!sets[countSet]) countSet = Object.keys(sets)[0]; return sets[countSet]; };
  const setCount = (name, def) => S.tx((t) => t.put('meta:counts', Object.assign({}, S.get('meta:counts') || {}, { [name]: def })));
  M.options('count', (el) => {
    const sets = M.countSets(), def = currentSet();
    const pick = h('select', { id: 'countSet', 'aria-label': 'Counting set' }, Object.keys(sets).map((n) => h('option', { value: n, selected: n === countSet }, n)));
    pick.addEventListener('change', () => { countSet = pick.value; M.refreshOptions(); });
    const name = h('input', { id: 'countName', placeholder: 'new set name', maxlength: 40, size: 14 });
    const shape = h('select', { id: 'countShape', 'aria-label': 'Mark shape' }, SHAPES.map((s) => h('option', { selected: s === def.shape }, s)));
    const numbered = h('input', { type: 'checkbox', id: 'countNum', checked: def.numbered });
    const color = h('input', { type: 'color', id: 'countColor', value: def.color, 'aria-label': 'Mark colour' });
    [shape, numbered, color].forEach((c) => c.addEventListener('change', () => { setCount(countSet, { color: color.value, shape: shape.value, numbered: numbered.checked }); }));
    el.append(pick, shape, color, h('label', null, numbered, ' numbered'), name, h('button', { type: 'button', id: 'countAdd', onclick: () => {
      const n = name.value.trim();
      if (!n || sets[n]) { UI.toast('Give the set a new name.'); return; }
      setCount(n, { color: COLORS[Object.keys(sets).length % COLORS.length], shape: SHAPES[Object.keys(sets).length % SHAPES.length], numbered: true });
      countSet = n; M.refreshOptions();
    } }, 'Add set'), h('strong', { id: 'countTotal' }, 'total ' + S.list('mk:').filter((m) => m.type === 'count' && m.data.set === countSet).length));
  });
  let counting = null;
  UI.tool({ id: 'count', icon: '№', label: 'Count', key: 'n', cursor: 'crosshair',
    down(e) { counting = e; },
    up(e) {
      const s = counting; counting = null;
      if (!s || G.dist(s.pt, e.pt) > zoomed(10)) return;
      const def = currentSet();
      const m = M.make('count', s.page, [s.pt], { style: { stroke: def.color }, data: { set: countSet, shape: def.shape, num: def.numbered ? M.nextNumber(countSet) : 0 } });
      M.add([m], false); M.refreshOptions();
    },
    cancel() { counting = null; },
  });
  // Totals per set and page.
  M.totals = () => {
    const out = {};
    S.list('mk:').filter((m) => m.type === 'count').forEach((m) => { const t = out[m.data.set] = out[m.data.set] || { total: 0, pages: {} }; t.total++; t.pages[m.page] = (t.pages[m.page] || 0) + 1; });
    return out;
  };

  /* ---------- signature ---------- */
  M.signaturePad = (done) => {
    UI.dialog('Signature pad', (body, close) => {
      const strokes = [];
      let now = null;
      const canvas = h('canvas', { id: 'sigPad', width: 1000, height: 360, style: 'width:100%;border:1.5px solid var(--rule);background:#fff;touch-action:none' });
      const ctx = canvas.getContext('2d');
      const at = (e) => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * 1000 / b.width, (e.clientY - b.top) * 360 / b.height]; };
      const paint = () => {
        ctx.clearRect(0, 0, 1000, 360); ctx.lineWidth = 4; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#10306b';
        strokes.forEach((s) => { ctx.beginPath(); s.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); });
      };
      canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'pen') { note.textContent = 'This pad takes a pen only. Finger and mouse are ignored.'; return; } e.preventDefault(); now = [at(e)]; strokes.push(now); });
      canvas.addEventListener('pointermove', (e) => { if (now && e.pointerType === 'pen') { now.push(at(e)); paint(); } });
      ['pointerup', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { now = null; }));
      const note = h('p', { id: 'sigNote' }, 'Sign with a pen (Apple Pencil or stylus).');
      body.append(canvas, note, h('p', null, 'Not secure: this is a drawing of a signature, not a digital signature. Anyone with the file can copy it. It is kept on this device.'),
        h('button', { type: 'button', id: 'sigClear', onclick: () => { strokes.length = 0; paint(); } }, 'Clear'), ' ',
        h('button', { type: 'button', id: 'sigSave', onclick: () => {
          const all = strokes.filter((s) => s.length > 1);
          if (!all.length) { note.textContent = 'Nothing signed yet. Use a pen.'; return; }
          const b = G.bbox(all.flat()), w = Math.max(1, b.w), ht = Math.max(1, b.h);
          SP.pref('signature', { aspect: w / ht, strokes: all.map((s) => s.map((p) => [Math.round((p[0] - b.x) / w * 10000) / 10000, Math.round((p[1] - b.y) / ht * 10000) / 10000])) });
          close(); if (done) done();
        } }, 'Keep on this device'), ' ',
        h('button', { type: 'button', id: 'sigForget', onclick: () => { SP.pref('signature', null); strokes.length = 0; paint(); note.textContent = 'Removed from this device.'; M.refreshOptions(); } }, 'Forget saved'));
    });
  };
  dragTool({ id: 'signature', icon: '✍', label: 'Signature', key: 's' }, (a, b, e, tapped) => {
    const sig = SP.pref('signature');
    if (!sig) return { type: 'signature', pts: corners(a[0], a[1], 1, 1), commit: () => M.signaturePad(() => UI.toast('Now click where the signature goes.')) };
    const w = tapped ? 140 : Math.max(20, Math.abs(b[0] - a[0])), ht = w / sig.aspect;
    const x = tapped ? a[0] - w / 2 : Math.min(a[0], b[0]), y = tapped ? a[1] - ht / 2 : Math.min(a[1], b[1]);
    return { type: 'signature', pts: corners(x, y, w, ht), more: { data: { strokes: sig.strokes } } };
  });
  M.options('signature', (el) => el.append(h('span', null, SP.pref('signature') ? 'Click to place, or drag for the width. Not secure.' : 'No signature on this device yet. Not secure.'), h('button', { type: 'button', id: 'sigOpen', onclick: () => M.signaturePad(M.refreshOptions) }, 'Signature pad…')));

  /* ---------- select tool ---------- */
  const coarse = () => window.matchMedia('(pointer: coarse)').matches;
  let act = null, lastTap = null;
  const VERTEX = new Set(['line', 'polyline', 'polygon', 'arc']);
  // The handles of one page's selection, as { id, pt, kind }.
  function handles(list) {
    const out = [], one = list.length === 1 ? list[0] : null;
    let frame = null;
    if (one && M.isBox(one)) {
      const p = one.pts;
      for (let i = 0; i < 4; i++) out.push({ id: 'c' + i, pt: p[i] }, { id: 's' + i, pt: mid(p[i], p[(i + 1) % 4]) });
      p.slice(4).forEach((t, i) => out.push({ id: 'v' + (i + 4), pt: t }));
      const up = unit(sub(p[0], p[3]));
      out.push({ id: 'rot', pt: add(mid(p[0], p[1]), up, zoomed(coarse() ? 40 : 26)), from: mid(p[0], p[1]) });
      frame = p.slice(0, 4);
    } else if (one && one.type === 'count') {
      frame = null;
    } else {
      const vertex = one && VERTEX.has(one.type);
      const b = G.bbox(list.flatMap((m) => m.pts));
      if (!(vertex && one.pts.length === 2)) {
        const pad = vertex ? zoomed(coarse() ? 18 : 10) : 0;
        const x = [b.x - pad, b.x + b.w / 2, b.x + b.w + pad], y = [b.y - pad, b.y + b.h / 2, b.y + b.h + pad];
        frame = corners(x[0], y[0], x[2] - x[0], y[2] - y[0]);
        [['nw', 0, 0], ['n', 1, 0], ['ne', 2, 0], ['e', 2, 1], ['se', 2, 2], ['s', 1, 2], ['sw', 0, 2], ['w', 0, 1]].forEach(([k, i, j]) => out.push({ id: 'b' + k, pt: [x[i], y[j]] }));
      }
      out.push({ id: 'rot', pt: [b.x + b.w / 2, b.y - zoomed(coarse() ? 52 : 34)], from: [b.x + b.w / 2, b.y] });
      if (vertex) {
        const p = one.pts, n = p.length, closed = one.type === 'polygon';
        if (one.type !== 'arc' && n > 2) for (let i = 0; i < (closed ? n : n - 1); i++) out.push({ id: 'm' + i, pt: mid(p[i], p[(i + 1) % n]) });
        p.forEach((t, i) => out.push({ id: 'v' + i, pt: t }));
      }
    }
    return { out, frame };
  }
  const selectTool = () => UI.tools().find((t) => t.id === 'select');
  function drawHandles() {
    if (V.tool() !== selectTool()) return;
    S.pages().forEach((p) => { const hud = V.hud(p.id); if (hud) hud.textContent = ''; });
    const byPage = new Map();
    selected().forEach((m) => { if (!byPage.has(m.page)) byPage.set(m.page, []); byPage.get(m.page).push(m); });
    byPage.forEach((list, page) => {
      const hud = V.hud(page);
      if (!hud) return;
      const { out, frame } = handles(list), r = zoomed(coarse() ? 8 : 4.5), grab = zoomed(coarse() ? 22 : 9), w = zoomed(1);
      if (frame) V.svgEl('path', { d: G.line(frame, true), fill: 'none', stroke: '#1f5f8b', 'stroke-width': w, 'stroke-dasharray': `${w * 4} ${w * 3}`, 'pointer-events': 'none' }, hud);
      if (!out.length) list.forEach((m) => { const c = m.pts[0]; V.svgEl('circle', { cx: c[0], cy: c[1], r: zoomed(14), fill: 'none', stroke: '#1f5f8b', 'stroke-width': w, 'pointer-events': 'none' }, hud); });
      out.forEach((q) => {
        const g = V.svgEl('g', { 'data-h': q.id, class: 'handle' }, hud);
        if (q.from) V.svgEl('path', { d: G.line([q.from, q.pt]), stroke: '#1f5f8b', 'stroke-width': w, 'pointer-events': 'none' }, g);
        V.svgEl('circle', { cx: q.pt[0], cy: q.pt[1], r: grab, fill: 'transparent', 'data-h': q.id }, g);
        const common = { fill: q.id[0] === 'v' ? '#ffe9a8' : '#ffffff', stroke: '#1f5f8b', 'stroke-width': w * 1.4, 'data-h': q.id };
        if (q.id === 'rot') V.svgEl('circle', Object.assign({ cx: q.pt[0], cy: q.pt[1], r }, common), g);
        else if (q.id[0] === 'm') V.svgEl('path', Object.assign({ d: G.line([[q.pt[0], q.pt[1] - r], [q.pt[0] + r, q.pt[1]], [q.pt[0], q.pt[1] + r], [q.pt[0] - r, q.pt[1]]], true) }, common), g);
        else V.svgEl('rect', Object.assign({ x: q.pt[0] - r, y: q.pt[1] - r, width: 2 * r, height: 2 * r }, common), g);
      });
    });
  }
  M.drawHandles = drawHandles;
  // The markups as they would be if the pointer were released now.
  function dragged(a, e) {
    const d = sub(e.pt, a.start);
    if (a.kind === 'move') {
      if (e.shift) { if (Math.abs(d[0]) > Math.abs(d[1])) d[1] = 0; else d[0] = 0; }
      return a.list.map((m) => M.transform(m, G.move(d[0], d[1])));
    }
    const one = a.list[0], id = a.handle.id, to = add(a.handle.pt, d);
    if (id === 'rot') {
      const c = a.list.length === 1 && M.isBox(one) ? mid(one.pts[0], one.pts[2]) : (() => { const b = G.bbox(a.list.flatMap((m) => m.pts)); return [b.x + b.w / 2, b.y + b.h / 2]; })();
      let turn = (angleOf(c, e.pt) - angleOf(c, a.start)) / DEG;
      if (e.shift) { const g = M.geometry(one).angle; turn = Math.round((g + turn) / 15) * 15 - g; }
      return a.list.map((m) => M.transform(m, G.rotate(turn * DEG, c), turn));
    }
    if (id[0] === 'v') { const i = +id.slice(1); return [Object.assign({}, one, { pts: one.pts.map((p, j) => (j === i ? (e.shift && one.pts.length === 2 ? snap45(one.pts[1 - i], to) : to) : p)) })]; }
    if (id[0] === 'm') { const i = +id.slice(1), k = (i + 1) % one.pts.length; return [Object.assign({}, one, { pts: one.pts.map((p, j) => (j === i || j === k ? add(p, d) : p)) })]; }
    if (id[0] === 'c' || id[0] === 's') {
      const p = one.pts, i = +id.slice(1), ang = angleOf(p[0], p[1]);
      // side i runs from corner i to i+1; the anchor is the opposite corner or side
      const anchor = id[0] === 'c' ? p[(i + 2) % 4] : p[(i + 2) % 4];
      const un = (q) => G.apply(G.rotate(-ang, anchor), q), from = sub(un(a.handle.pt), anchor), now = sub(un(to), anchor);
      const ratio = (k) => (Math.abs(from[k]) < 1e-6 ? 1 : Math.max(2 / Math.abs(from[k]), now[k] / from[k]));
      let sx = ratio(0), sy = ratio(1);
      if (id[0] === 's') { if (i % 2) sy = 1; else sx = 1; } else if (e.shift) { sx = sy = Math.max(sx, sy); }
      return [scaleBox(one, sx, sy, anchor, ang, true)];
    }
    const b = G.bbox(a.list.flatMap((m) => m.pts)), k = id.slice(1);
    const hx = k.includes('w') ? b.x : k.includes('e') ? b.x + b.w : null, hy = k.includes('n') ? b.y : k.includes('s') ? b.y + b.h : null;
    const origin = [hx === b.x ? b.x + b.w : b.x, hy === b.y ? b.y + b.h : b.y];
    const factor = (v, o, dv) => (v === null || Math.abs(v - o) < 1e-6 ? 1 : Math.max(0.02, (v + dv - o) / (v - o)));
    let sx = factor(hx, origin[0], d[0]), sy = factor(hy, origin[1], d[1]);
    if (e.shift && hx !== null && hy !== null) sx = sy = Math.max(sx, sy);
    return a.list.map((m) => M.transform(m, G.scale(sx, sy, origin)));
  }
  const ghost = (list, on) => list.forEach((m) => { const g = V.pageEl(m.page) && V.pageEl(m.page).querySelector(`g.mk[data-id="${CSS.escape(m.id)}"]`); if (g) g.style.opacity = on ? '0.2' : ''; });
  function boxSelect(a, e) {
    const x0 = Math.min(a.start[0], e.pt[0]), x1 = Math.max(a.start[0], e.pt[0]), y0 = Math.min(a.start[1], e.pt[1]), y1 = Math.max(a.start[1], e.pt[1]);
    const crossing = e.pt[0] < a.start[0];
    return S.markups(a.page).filter(visible).filter((m) => {
      const b = G.bbox(m.pts);
      return crossing ? b.x <= x1 && b.x + b.w >= x0 && b.y <= y1 && b.y + b.h >= y0 : b.x >= x0 && b.x + b.w <= x1 && b.y >= y0 && b.y + b.h <= y1;
    }).map((m) => m.id);
  }
  Object.assign(selectTool(), {
    down(e) {
      const hd = e.target.getAttribute && e.target.getAttribute('data-h');
      const onPage = () => selected().filter((m) => m.page === e.page);
      if (hd) {
        const list = onPage(), handle = handles(list).out.find((q) => q.id === hd);
        if (handle) act = { kind: 'handle', page: e.page, start: e.pt, list, handle };
        return;
      }
      if (e.id && get(e.id)) {
        const ids = e.alt ? [e.id] : withGroups([e.id]), now = SP.selection.ids(), had = now.includes(e.id);
        if (e.shift || e.ctrl) { SP.selection.set(had ? now.filter((i) => !ids.includes(i)) : now.concat(ids)); if (had) return; }
        else if (!had || e.alt) SP.selection.set(ids);
        act = { kind: 'move', page: e.page, start: e.pt, list: onPage(), id: e.id, hadOthers: had && !e.shift && !e.ctrl };
        return;
      }
      act = { kind: 'box', page: e.page, start: e.pt, add: e.shift || e.ctrl };
      if (e.pointerType === 'touch') {      // a finger drags the sheet; hold first to draw a selection box
        const view = document.getElementById('view'), a = act;
        Object.assign(a, { kind: 'wait', client: [e.event.clientX, e.event.clientY], scroll: [view.scrollLeft, view.scrollTop] });
        a.timer = setTimeout(() => { if (act === a && a.kind === 'wait') { a.kind = 'box'; UI.status('Drag to select a box'); } }, 450);
      }
    },
    move(e) {
      if (!act) return;
      if (act.kind === 'wait' || act.kind === 'pan') {
        const dx = e.event.clientX - act.client[0], dy = e.event.clientY - act.client[1], view = document.getElementById('view');
        if (act.kind === 'wait' && Math.hypot(dx, dy) < 8) return;
        act.kind = 'pan'; clearTimeout(act.timer); view.scrollLeft = act.scroll[0] - dx; view.scrollTop = act.scroll[1] - dy;
        return;
      }
      if (G.dist(act.start, e.pt) < zoomed(3) && !act.moved) return;
      act.moved = true;
      const hud = V.hud(act.page);
      if (act.kind === 'box') {
        hud.textContent = '';
        const crossing = e.pt[0] < act.start[0];
        V.svgEl('path', { class: 'marquee', d: G.line(G.rectPts(act.start, e.pt), true), fill: 'rgba(31,95,139,.08)', stroke: crossing ? '#1e7a34' : '#1f5f8b', 'stroke-width': zoomed(1), 'stroke-dasharray': crossing ? `${zoomed(5)} ${zoomed(3)}` : null }, hud);
        return;
      }
      ghost(act.list, true); hud.textContent = '';
      const g = V.svgEl('g', { class: 'preview', 'pointer-events': 'none' }, hud);
      dragged(act, e).forEach((m) => V.draw(g, SP.types.prims(m).filter((p) => !p.hit)));
    },
    up(e) {
      const a = act; act = null;
      if (!a) return;
      clearTimeout(a.timer);
      if (a.kind === 'box' && e.pointerType === 'touch') UI.status('');
      if (a.kind === 'pan') return;
      // Someone else may have changed or deleted these while the drag was going on.
      if (a.list) { ghost(a.list, false); a.list = a.list.map((m) => get(m.id)).filter(Boolean); if (a.kind === 'handle' && !a.list.length) return; }
      const now = e.event.timeStamp;
      if (a.moved) {
        lastTap = null;
        if (a.kind === 'box') { const ids = withGroups(boxSelect(a, e)); SP.selection.set(a.add ? SP.selection.ids().concat(ids) : ids); }
        else if (a.list.length) put(dragged(a, e));
        drawHandles(); return;
      }
      if (a.kind === 'box' || a.kind === 'wait') { if (!a.add) SP.selection.set([]); return; }
      if (a.kind !== 'move') return;
      // Double tap on a note or stamp edits its text. (Pointer capture stops the browser's dblclick reaching the page.)
      if (lastTap && lastTap.id === a.id && now - lastTap.t < 450) {
        lastTap = null;
        const m = get(a.id);
        if (m && (m.type === 'text' || m.type === 'callout' || m.type === 'stamp')) { SP.selection.set([a.id]); M.editText(a.id); }
      } else {
        lastTap = { id: a.id, t: now };
        if (a.hadOthers) SP.selection.set(withGroups([a.id]));
      }
    },
    cancel() { if (act) { clearTimeout(act.timer); if (act.list) ghost(act.list, false); } act = null; drawHandles(); },
    stop() { if (editor) editor.finish(); this.cancel(); },
    key_(ev) {
      if (ev.key === 'Escape' && act) { this.cancel(); return true; }
      if (ev.ctrlKey || ev.metaKey || !SP.selection.ids().length) return false;
      const step = ev.shiftKey ? 10 : 1;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
      if (d) { M.nudge(d[0], d[1]); return true; }
      return false;
    },
  });
  SP.on('select', drawHandles);
  SP.on('tool', (t) => { drawHandles(); M.refreshOptions(); if (t) document.getElementById('pages').style.cursor = t.cursor || ''; });
  SP.on('zoom', drawHandles);
  SP.on('change', (c) => { if (c.keys.some((k) => k.startsWith('mk:') || k === 'meta:classes')) drawHandles(); if (c.source !== 'local' && c.keys.includes('meta:counts')) M.refreshOptions(); else if (c.keys.includes('meta:counts')) setTimeout(M.refreshOptions, 0); });

  /* ---------- commands ---------- */
  const any = () => SP.selection.ids().length > 0;
  const cmd = (id, label, menu, key, run, enabled) => UI.command({ id, label, menu, key, run, enabled });
  cmd('edit.cut', 'Cut', 'Edit', 'mod+x', M.cut, any);
  cmd('edit.copy', 'Copy', 'Edit', 'mod+c', M.copy, any);
  cmd('edit.paste', 'Paste', 'Edit', 'mod+v', () => M.paste());
  cmd('edit.pasteInPlace', 'Paste in place', 'Edit', 'mod+shift+v', () => M.paste({ inPlace: true }));
  cmd('edit.pastePages', 'Paste in place on pages…', 'Edit', undefined, M.pasteInPlaceDialog);
  cmd('edit.duplicate', 'Duplicate', 'Edit', 'mod+d', M.duplicate, any);
  cmd('edit.delete', 'Delete', 'Edit', 'delete', M.remove, any);
  cmd('edit.backspace', 'Delete', null, 'backspace', () => { const t = V.tool(); if (t && t !== selectTool() && t.key_ && t.key_({ key: 'Backspace' })) return; M.remove(); });
  cmd('edit.selectAll', 'Select all on this page', 'Edit', 'mod+a', () => { UI.use('select'); M.selectAll(); });
  cmd('edit.group', 'Group', 'Edit', 'mod+g', M.group, () => SP.selection.ids().length > 1);
  cmd('edit.ungroup', 'Ungroup', 'Edit', 'mod+shift+g', M.ungroup, () => selected().some((m) => m.group));
  cmd('edit.front', 'Bring to front', 'Edit', 'mod+]', () => M.order('front'), any);
  cmd('edit.forward', 'Bring forward', 'Edit', undefined, () => M.order('forward'), any);
  cmd('edit.backward', 'Send backward', 'Edit', undefined, () => M.order('backward'), any);
  cmd('edit.back', 'Send to back', 'Edit', 'mod+[', () => M.order('back'), any);

  SP.on('ready', () => {
    document.getElementById('optbar').append(bar);
    // Where the pointer last was, for paste.
    const note = (ev) => { const div = ev.target.closest && ev.target.closest('.page'); if (div) last = { page: div.dataset.id, pt: V.toPage(ev, div.dataset.id) }; };
    const pages = document.getElementById('pages');
    pages.addEventListener('pointermove', note); pages.addEventListener('pointerdown', note);
    document.getElementById('view').addEventListener('pointerleave', () => { last = null; });
  });
  SP.on('page', () => { if (last && last.page !== V.current()) last = null; });

  document.head.append(h('style', null, `
    .mkEdit { position: absolute; z-index: 5; margin: 0; border: 1.5px solid var(--accent); border-radius: 0; background: #fffdf0; font-family: Helvetica, Arial, sans-serif; line-height: 1.2; resize: none; overflow: hidden; transform-origin: 0 0; outline: none; }
    #toolOpts { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; overflow-x: auto; white-space: nowrap; }
    #toolOpts > * { flex: none; }
    #toolOpts > span { order: 9; flex: 0 1 auto; min-width: 8ch; overflow: hidden; text-overflow: ellipsis; font-size: 12px; }
    #toolOpts input[type="color"] { width: 36px; padding: 0 2px; }
    #toolOpts label { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
    #toolOpts input[type="checkbox"] { min-height: 0; margin: 0; }
    .handle { cursor: pointer; }
  `));
})();
