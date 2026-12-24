/* Drawing on Vellum: kept pictures of drawings, so that what does not change is not painted again. A drawing is kept
   at the smallest of a few widths that looks sharp, or, close up, exactly as it shows on the screen. A line added on top
   is painted onto the picture there is. The choices are pure (tests/test_board.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const STEPS = [320, 800, 1600],
    LEVEL = ['card', 'preview', 'preview'],
    MB = 1024 * 1024,
    BUDGET = 96 * MB,
    LIVE = 5,
    TIME = 9;
  // The step for a sheet so many device pixels wide; -1: paint it as it shows.
  const stepFor = (wide) => STEPS.findIndex((n) => n >= wide * 0.85);
  // Has only the top of the list grown? The number of new items, or -1.
  function grown(was, now) {
    if (now.length <= was.length) return -1;
    for (let i = 0; i < was.length; i++) if (was[i] !== now[i]) return -1;
    return now.slice(was.length).some((it) => it.back || it.kind === 'picture') ? -1 : now.length - was.length;
  }
  const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
  V.sizes = { STEPS, BUDGET, stepFor, grown, same };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = V;
    return;
  }

  // body: board/body.js. images: for what was not read yet when a picture was made.
  V.createSizes = function (body, images) {
    const kept = new Map(); // sheet id -> { steps: [entry, entry, entry], live: entry }
    let clock = 0,
      until = 0,
      later = false,
      made = 0;
    const of = (s) => {
      let k = kept.get(s.id);
      if (!k) kept.set(s.id, (k = { steps: [], live: null }));
      return k;
    };
    const canvas = (old, w, h) => {
      const c = old || document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };
    const fresh = (e, now) => !!e && e.items === now.items && same(e.deps, now.deps) && ![...e.missing].some((key) => images.ready(key));

    // Brings a kept picture up to date. draw(ctx, o) paints all of it; o are the painter's settings.
    function update(e, s, now, o, w, h, place) {
      const add = e && e.w === w && e.h === h && same(e.deps, now.deps) && !e.missing.size ? grown(e.items, now.items) : -1;
      if (add > 0) {
        const c = e.canvas.getContext('2d');
        c.save();
        place(c);
        c.beginPath();
        c.rect(o.box.x, o.box.y, o.box.w, o.box.h);
        c.clip();
        c.globalAlpha = V.paper.inkAlpha(s);
        for (const it of now.items.slice(-add)) V.paint.item(c, it, Object.assign({ win: s.window, px: s.window.w / o.box.w, images }, o));
        c.restore();
        return Object.assign(e, { items: now.items });
      }
      const cv = canvas(e && e.canvas, w, h),
        c = cv.getContext('2d'),
        missing = new Set();
      c.save();
      place(c);
      c.imageSmoothingQuality = 'high';
      body.paint(c, s, Object.assign({ missing, images }, o));
      c.restore();
      made++;
      return { canvas: cv, w, h, items: now.items, deps: now.deps, missing, seen: clock };
    }
    function step(s, i, now) {
      const k = of(s),
        w = STEPS[i],
        h = Math.max(1, Math.round((w * s.h) / s.w));
      return (k.steps[i] = update(k.steps[i], s, now, { box: { x: 0, y: 0, w, h: (w * s.h) / s.w }, dpr: 1, level: LEVEL[i] }, w, h, () => {}));
    }
    const nearest = (k, i) => [i, i + 1, i - 1, i + 2, i - 2].map((n) => k.steps[n]).find(Boolean) || null;
    function put(ctx, e, box) {
      e.seen = clock;
      ctx.drawImage(e.canvas, box.x, box.y, box.w, box.h);
    }

    // Far off: one of the steps. now: it must be right in this painting, however long it takes.
    function stepped(ctx, s, f, i, now, must) {
      const k = of(s);
      let e = k.steps[i];
      if (!fresh(e, now)) {
        if (must || performance.now() < until) e = step(s, i, now);
        else {
          later = true;
          e = nearest(k, i);
        }
      }
      if (e) put(ctx, e, f.body);
      else {
        ctx.save();
        ctx.globalAlpha = V.paper.paperAlpha(s);
        ctx.fillStyle = '#fffdf6';
        ctx.fillRect(f.body.x, f.body.y, f.body.w, f.body.h);
        ctx.restore();
      }
    }
    // Close up: what shows of it, in device pixels.
    function part(f, size, dpr) {
      const x0 = Math.max(0, f.body.x),
        y0 = Math.max(0, f.body.y),
        x1 = Math.min(size.w, f.body.x + f.body.w),
        y1 = Math.min(size.h, f.body.y + f.body.h);
      const px = Math.floor(x0 * dpr),
        py = Math.floor(y0 * dpr);
      return { x: px, y: py, w: Math.max(1, Math.ceil(x1 * dpr) - px), h: Math.max(1, Math.ceil(y1 * dpr) - py) };
    }
    function closeUp(ctx, s, f, now, o) {
      const k = of(s),
        r = part(f, o.size, o.dpr),
        at = [r.x - f.body.x * o.dpr, r.y - f.body.y * o.dpr],
        zoom = f.body.w,
        e = k.live;
      const there = e && e.zoom === zoom && e.w === r.w && e.h === r.h && Math.abs(e.at[0] - at[0]) < 0.01 && Math.abs(e.at[1] - at[1]) < 0.01;
      const win = s.window,
        per = win.w / f.body.w,
        sight = { u0: win.u0 + (at[0] / o.dpr) * per, v0: win.v0 + (at[1] / o.dpr) * per, w: (r.w / o.dpr) * per, h: (r.h / o.dpr) * per };
      const how = { box: f.body, dpr: o.dpr, level: f.body.w < 260 ? 'card' : 'live', sight, hide: o.hide };
      if (!there && o.moving) {
        if (V.paint.weight(now.items) < 5000 && !s.model) {
          body.paint(ctx, s, how);
          return;
        }
        const under = k.steps[2] || k.steps[1] || k.steps[0];
        if (under || !e) {
          if (under) put(ctx, under, f.body);
          else stepped(ctx, s, f, 1, now, true);
        }
        if (e && same(e.deps, now.deps)) {
          const q = f.body.w / e.zoom;
          ctx.drawImage(e.canvas, f.body.x + (e.at[0] / o.dpr) * q, f.body.y + (e.at[1] / o.dpr) * q, (e.w / o.dpr) * q, (e.h / o.dpr) * q);
          e.seen = clock;
        }
        return;
      }
      if (!there || !fresh(e, now))
        k.live = Object.assign(
          update(there ? e : e && { canvas: e.canvas, deps: [], items: [], missing: new Set() }, s, now, how, r.w, r.h, (c) =>
            c.setTransform(o.dpr, 0, 0, o.dpr, -r.x, -r.y),
          ),
          { zoom, at },
        );
      k.live.seen = clock;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(k.live.canvas, r.x, r.y);
      ctx.restore();
    }

    function trim(list) {
      const ids = new Set(list.map((s) => s.id)),
        all = [];
      for (const [id, k] of kept) {
        if (!ids.has(id)) {
          kept.delete(id);
          continue;
        }
        k.steps.forEach((e, i) => {
          if (e) all.push({ k, i, e });
        });
      }
      const lives = [...kept.values()].filter((k) => k.live).sort((a, b) => a.live.seen - b.live.seen);
      lives.forEach((k, i) => {
        if (k.live.seen < clock - 30 || (k.live.seen < clock && lives.length - i > LIVE)) k.live = null;
      });
      let held = all.reduce((n, q) => n + q.e.w * q.e.h * 4, 0);
      for (const q of all.sort((a, b) => a.e.seen - b.e.seen)) {
        if (held <= BUDGET || q.e.seen >= clock) break;
        held -= q.e.w * q.e.h * 4;
        delete q.k.steps[q.i];
      }
    }
    return {
      begin() {
        clock++;
        later = false;
        until = performance.now() + TIME;
        return clock;
      },
      // o: { size, dpr, moving, now: the sheet in use, hide: ids not to show, hideKey }
      draw(ctx, s, f, o) {
        const now = { items: body.itemsOf(s), deps: body.depends(s).concat(o.hideKey || '') },
          i = o.inUse ? -1 : stepFor(f.body.w * o.dpr);
        if (i >= 0) stepped(ctx, s, f, i, now, false);
        else closeUp(ctx, s, f, now, o);
      },
      end(list) {
        trim(list);
        return later;
      }, // true: some are still to be made
      // A picture of a sheet for a list, or to keep.
      picture(s, width) {
        const out = canvas(null, Math.max(1, Math.round(width)), Math.max(1, Math.round((width * s.h) / s.w)));
        body.paint(out.getContext('2d'), s, { box: { x: 0, y: 0, w: out.width, h: out.height }, dpr: 1, level: width <= 400 ? 'card' : 'preview' });
        return out;
      },
      clear() {
        kept.clear();
      },
      stats: () => ({ made, held: [...kept.values()].reduce((n, k) => n + k.steps.concat(k.live || []).reduce((m, e) => m + (e ? e.w * e.h * 4 : 0), 0), 0) }),
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
