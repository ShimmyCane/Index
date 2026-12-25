/* Drawing on Vellum: how items are painted. The marks a pen leaves, and the primitives of core/items.js. What can be
   worked out once for an item (its path, in the sheet's inches) is kept with it, so painting again is quick. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const INK = '#2d2a26',
    TAU = Math.PI * 2;
  // w: times the usual line. grain: graphite, rough on the paper's tooth. even: no pressure. clear: one see-through band.
  const PENS = {
    h2: { name: '2H pencil', ink: '#8d979b', w: 0.6, grain: 1 },
    hb: { name: 'HB pencil', ink: '#4c5154', w: 0.95, grain: 1 },
    b2: { name: '2B pencil', ink: '#26292c', w: 1.9, grain: 1 },
    red: { name: 'Red pencil', ink: V.items.COLORS.pencil, w: 1 },
    fine: { name: 'Pen 0.25', ink: '#14171a', w: 0.5, even: 1 },
    bold: { name: 'Pen 0.70', ink: '#14171a', w: 1.55, even: 1 },
    marker: { name: 'Grey marker', ink: '#50545c', w: 8, even: 1, clear: 0.22 },
    cpen: { name: 'Colour pen', ink: '#14171a', w: 1, even: 1 },
  };
  const SHADES = { graphite: '#464a4e', brick: '#ba5c42', ochre: '#ce9840', leaf: '#68925c', sky: '#588eb6', rose: '#d07c8c' };
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const usual = (box) => clamp(box.w * 0.0036, 1.1, 4); // a drawn line, in pixels: it grows with the sheet, to a point
  const drafted = (box) => clamp(box.w * 0.0018, 0.6, 2.2);
  const weightOf = (it) => V.items.WEIGHTS[it.weight] || 1;
  const penOf = (it) => PENS[it.pen] || PENS.red;

  function tile(w, h, make) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    make(c.getContext('2d'), w, h);
    return c;
  }
  const seeded = (s) => () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  // ---------- a line drawn by hand -----------------------------------------------------------------------
  const inks = new WeakMap();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const sharp = (a, b, c) => {
    // a corner that was meant is not rounded off
    const x1 = b[0] - a[0],
      y1 = b[1] - a[1],
      x2 = c[0] - b[0],
      y2 = c[1] - b[1],
      l = Math.hypot(x1, y1) * Math.hypot(x2, y2);
    return !l || (x1 * x2 + y1 * y2) / l < 0.75;
  };
  const push = (p) => Math.round(clamp(p[2] === undefined ? 0.5 : p[2], 0, 1) * 8);
  // The piece of a line that ends at point i, from the middle of the piece before to the middle of the next.
  function piece(path, pts, i, fresh) {
    const a = pts[i - 1],
      b = pts[i],
      c = pts[i + 1],
      from = i > 1 ? mid(a, b) : a;
    if (fresh) path.moveTo(from[0], from[1]);
    if (!c) path.lineTo(b[0], b[1]);
    else if (sharp(a, b, c)) {
      const to = mid(b, c);
      path.lineTo(b[0], b[1]);
      path.lineTo(to[0], to[1]);
    } else {
      const to = mid(b, c);
      path.quadraticCurveTo(b[0], b[1], to[0], to[1]);
    }
  }
  // A line as a few paths, each of one width, in inches: [{ p: 0..8, path }]. even: one path for all of it. straight: from
  // point to point, for a line that was made of corners and not drawn by hand.
  function runs(pts, even, straight) {
    const out = [];
    let at = null;
    if (straight) {
      const path = new Path2D();
      pts.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
      return [{ p: push(pts[0]), path }];
    }
    if (pts.length === 1) {
      const path = new Path2D();
      path.moveTo(pts[0][0], pts[0][1]);
      path.lineTo(pts[0][0] + 1e-4, pts[0][1]);
      return [{ p: push(pts[0]), path }];
    }
    for (let i = 1; i < pts.length; i++) {
      const p = even ? 4 : push(pts[i]);
      if (!at || (!even && Math.abs(p - at.p) > (at.n < 3 ? 1 : 0))) {
        at = { p, path: new Path2D(), n: 0 };
        out.push(at);
        piece(at.path, pts, i, true);
      } else piece(at.path, pts, i, false);
      at.n++;
    }
    return out;
  }
  function runsOf(it, even) {
    let r = inks.get(it);
    if (!r) {
      r = runs(it.pts, even, it.straight);
      inks.set(it, r);
    }
    return r;
  }

  // Graphite takes on the tooth of the paper: a speckled tile of each colour, fixed to the sheet.
  const teeth = new Map();
  function grain(colour) {
    if (teeth.has(colour)) return teeth.get(colour);
    const made = tile(192, 192, (c, w, h) => {
      const r = seeded(77);
      c.globalAlpha = 0.8;
      c.fillStyle = colour;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        c.globalCompositeOperation = r() > 0.52 ? 'destination-out' : 'source-over';
        c.globalAlpha = 0.18 + r() * 0.3;
        c.fillRect(r() * w, r() * h, 0.8 + r() * 1.3, 0.8 + r() * 1.3);
      }
    });
    const pattern = made.getContext('2d').createPattern(made, 'repeat');
    teeth.set(colour, pattern);
    return pattern;
  }
  function inkStyle(it, o) {
    const pen = penOf(it),
      colour = V.items.colorOf(it) || pen.ink,
      k = o.box.w / o.win.w;
    const style = { pen, w: (usual(o.box) * pen.w * weightOf(it)) / k, alpha: (pen.clear || 1) * (it.built ? 0.3 : 1), colour };
    if (pen.grain && o.box.w * (o.dpr || 1) > 500 && !it.built) {
      style.colour = grain(colour);
      const s = 0.5 / k; // the tile is finer than a page pixel
      style.colour.setTransform(new DOMMatrix([s, 0, 0, s, 0, 0]));
    }
    return style;
  }
  function stroke(ctx, list, s) {
    ctx.strokeStyle = s.colour;
    ctx.lineCap = s.pen.clear ? 'butt' : 'round';
    ctx.lineJoin = 'round';
    for (const r of list) {
      ctx.lineWidth = s.w * (s.pen.even ? 1 : 0.55 + r.p / 8);
      ctx.stroke(r.path);
    }
  }
  function into(ctx, o) {
    const k = o.box.w / o.win.w;
    ctx.transform(k, 0, 0, k, o.box.x - o.win.u0 * k, o.box.y - o.win.v0 * k);
  }
  function ink(ctx, it, o) {
    if (!it.pts || !it.pts.length) return;
    const s = inkStyle(it, o);
    ctx.save();
    into(ctx, o);
    ctx.globalAlpha *= s.alpha;
    stroke(ctx, o.fresh ? runs(it.pts, s.pen.even) : runsOf(it, s.pen.even), s);
    ctx.restore();
  }
  // Only what was added to a line since `from` points of it were painted, so a long line costs no more than a short one.
  // Only for a pen that covers what is under it.
  function more(ctx, it, from, o) {
    const s = inkStyle(it, o),
      pts = it.pts;
    ctx.save();
    into(ctx, o);
    ctx.strokeStyle = s.colour;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = Math.max(1, from - 1); i < pts.length; i++) {
      const path = new Path2D();
      piece(path, pts, i, true);
      ctx.lineWidth = s.w * (s.pen.even ? 1 : 0.55 + push(pts[i]) / 8);
      ctx.stroke(path);
    }
    ctx.restore();
  }
  const canAdd = (it) => it.kind === 'ink' && !it.back && !it.built && !penOf(it).clear;

  // Shading on the back: soft, wide, and only seen through the sheet. behind: looking at the back itself.
  function back(ctx, it, o, behind) {
    const k = o.box.w / o.win.w,
      colour = SHADES[it.color] || V.items.colorOf(it) || SHADES.graphite,
      tooth = grain(colour);
    if (!it.pts || !it.pts.length) return;
    tooth.setTransform(new DOMMatrix([0.9 / k, 0, 0, 0.9 / k, 0, 0]));
    ctx.save();
    into(ctx, o);
    ctx.globalAlpha *= behind ? 0.72 : 0.34;
    ctx.strokeStyle = tooth;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1 / k, it.width || o.win.w * 0.02);
    ctx.stroke(runsOf(it, true)[0].path);
    ctx.restore();
  }

  // ---------- primitives --------------------------------------------------------------------------------
  // Neighbours painted the same way go into one path. Kept for each step of zoom, as an arrow may keep its size.
  const kept = new WeakMap(),
    stepOf = (px) => Math.pow(2, Math.round(Math.log2(px || 1) * 4) / 4);
  function made(it, px, fresh) {
    const step = stepOf(px),
      had = !fresh && kept.get(it);
    if (had && had.step === step) return had.list;
    const list = [];
    let last = null;
    for (const q of V.items.prims(it, step)) {
      if (q.k === 'text') {
        list.push({ text: q });
        last = null;
        continue;
      }
      const dot = q.k === 'dot';
      const how = `${dot ? 'dot' : ''}${q.color || ''}|${q.width || 1}|${q.dash || ''}|${q.fill || ''}|${q.stroke === false ? 0 : 1}|${q.tone === undefined ? '' : q.tone}`;
      if (!last || last.how !== how || (last.fill && !dot)) list.push((last = { how, q, path: new Path2D(), fill: q.fill || dot }));
      if (q.k === 'path') {
        q.pts.forEach((p, i) => last.path[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
        if (q.closed) last.path.closePath();
      } else if (q.k === 'arc') {
        last.path.moveTo(q.c[0] + q.r * Math.cos(q.from), q.c[1] + q.r * Math.sin(q.from));
        last.path.arc(q.c[0], q.c[1], q.r, q.from, q.to, q.to < q.from);
      } else if (q.k === 'dot') {
        last.path.moveTo(q.c[0] + (q.r || step * 2), q.c[1]);
        last.path.arc(q.c[0], q.c[1], q.r || step * 2, 0, TAU);
      }
    }
    if (!fresh) kept.set(it, { step, list });
    return list;
  }
  const colour = (q, own) => (q.color ? V.items.colorOf(q) || own : own);
  function words(ctx, q, o, own) {
    const k = o.box.w / o.win.w,
      size = (q.h / 0.72) * k,
      x = o.box.x + (q.at[0] - o.win.u0) * k,
      y = o.box.y + (q.at[1] - o.win.v0) * k;
    if (size < 1.6) return;
    ctx.save();
    ctx.translate(x, y);
    if (q.angle) ctx.rotate(q.angle);
    ctx.fillStyle = colour(q, own);
    if (size < 4) {
      // too small to read: a grey line keeps its place
      const wide = String(q.text).length * size * 0.52,
        left = q.align === 'middle' ? -wide / 2 : q.align === 'end' ? -wide : 0;
      ctx.globalAlpha *= 0.35;
      ctx.fillRect(left, -size * 0.55, wide, size * 0.4);
    } else {
      ctx.font = `${q.bold ? 700 : 500} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = q.align === 'middle' ? 'center' : q.align === 'end' ? 'right' : 'left';
      ctx.textBaseline = 'alphabetic';
      String(q.text)
        .split('\n')
        .forEach((line, i) => ctx.fillText(line, 0, i * size * 0.94));
    }
    ctx.restore();
  }
  function shapes(ctx, it, o) {
    const k = o.box.w / o.win.w,
      own = V.items.colorOf(it) || INK,
      line = (drafted(o.box) * weightOf(it)) / k;
    ctx.save();
    if (it.built) ctx.globalAlpha *= 0.3;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const d of made(it, 1 / k, o.fresh)) {
      if (d.text) {
        words(ctx, d.text, o, own);
        continue;
      }
      ctx.save();
      into(ctx, o);
      const { q } = d,
        base = ctx.globalAlpha;
      if (d.fill) {
        ctx.fillStyle = typeof q.fill === 'string' ? V.items.COLORS[q.fill] || q.fill : colour(q, own);
        if (q.tone !== undefined) ctx.globalAlpha = base * q.tone;
        ctx.fill(d.path);
        ctx.globalAlpha = base;
      }
      if (q.stroke !== false && q.k !== 'dot') {
        ctx.strokeStyle = colour(q, own);
        ctx.lineWidth = line * (q.width || 1);
        if (q.dash) {
          ctx.lineCap = 'butt';
          ctx.setLineDash(q.dash);
        }
        ctx.stroke(d.path);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  // Is any of it in sight? box of the item in inches against the window, with room for the width of its line.
  function inSight(it, win) {
    const b = V.items.box(it),
      m = win.w * 0.03;
    return !b || (b[0] < win.u0 + win.w + m && b[2] > win.u0 - m && b[1] < win.v0 + win.h + m && b[3] > win.v0 - m);
  }
  // o: { win, box, px, dpr, images, fresh: the item may still change, so nothing is kept for it }. Pictures need o.images (board/images.js); without them they are a faint frame.
  function item(ctx, it, o) {
    if (it.back) back(ctx, it, o, o.behind);
    else if (it.kind === 'ink') ink(ctx, it, o);
    else if (it.kind === 'picture') picture(ctx, it, o);
    else shapes(ctx, it, o);
  }
  function picture(ctx, it, o) {
    const k = o.box.w / o.win.w,
      x = o.box.x + (it.u - o.win.u0) * k,
      y = o.box.y + (it.v - o.win.v0) * k,
      w = it.w * k,
      h = it.h * k;
    const got = o.images && it.media ? o.images.picture(it.media, Math.max(w, h) * (o.dpr || 1)) : null;
    ctx.save();
    ctx.globalAlpha *= it.opacity === undefined ? 1 : it.opacity;
    if (got && !got.best && o.missing) o.missing.add(got.key);
    if (got && got.src) ctx.drawImage(got.src, x, y, w, h);
    else {
      ctx.fillStyle = 'rgba(90, 84, 70, .08)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(90, 84, 70, .35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
      if (got && got.state === 'missing' && w > 120) {
        ctx.fillStyle = 'rgba(45, 42, 38, .6)';
        ctx.font = '13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Not on this device', x + w / 2, y + h / 2);
      }
    }
    ctx.restore();
  }
  // How much there is to paint, in points: a guide to when a kept picture pays.
  const weight = (items) => items.reduce((n, it) => n + (it.pts ? it.pts.length : 8), 0);

  V.paint = { INK, PENS, SHADES, item, more, canAdd, back, inSight, weight, usual, drafted, tile, seeded, into };
})(window);
