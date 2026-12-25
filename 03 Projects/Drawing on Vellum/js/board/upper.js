/* Drawing on Vellum: the upper canvas: the line being drawn, and the marks of the tool in hand. New points of a line are
   added to it at once, without waiting for the next frame and without painting the rest again. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // b: { doc, session, canvas, ctx, dpr(), wake(), stale(): the sheets too, idle(): nothing waits to be painted,
  //      frame(s), windowOf(s), images, helpers, fail }
  V.createUpper = function (b) {
    const { ctx } = b,
      marks = new Map();
    let draft = null,
      dirty = true; // draft: { list, sheet, hide, box, win, done: what of a line is on the screen }
    function place() {
      const s = draft && b.doc.sheet(draft.sheet);
      if (!s) return null;
      const box = draft.box || b.frame(s).body,
        win = draft.win || b.windowOf(s);
      return { s, o: { box, win, px: win.w / box.w, dpr: b.dpr(), images: b.images, fresh: true } };
    }
    function clipped(q, run) {
      const { box } = q.o,
        d = b.dpr();
      ctx.save();
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.beginPath();
      if (draft.box) ctx.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2, 0, 0, 7);
      else ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      ctx.globalAlpha = V.paper.inkAlpha(q.s);
      run();
      ctx.restore();
    }
    // How far a single line has been painted.
    function lineOf(d) {
      const it = d.list.length === 1 && d.list[0];
      if (!it || !V.paint.canAdd(it) || !it.pts.length) return null;
      return { n: it.pts.length, first: it.pts[0], last: it.pts[it.pts.length - 1], pen: it.pen, color: it.color, weight: it.weight };
    }
    const goesOn = (a, it) =>
      !!a && it.pts.length >= a.n && it.pts[0] === a.first && it.pts[a.n - 1] === a.last && ['pen', 'color', 'weight'].every((k) => it[k] === a[k]);
    function paint() {
      const q = place(),
        d = b.dpr();
      dirty = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, b.canvas.width, b.canvas.height);
      if (q) {
        clipped(q, () => {
          for (const it of draft.list) V.paint.item(ctx, it, q.o);
        });
        draft.done = lineOf(draft);
      }
      for (const fn of marks.values()) {
        ctx.save();
        ctx.setTransform(d, 0, 0, d, 0, 0);
        try {
          fn(ctx, b.helpers);
        } catch (err) {
          b.fail(err);
        }
        ctx.restore();
      }
    }
    const hidden = (d) => (d && d.hide ? `${d.sheet}|${[...d.hide].join()}` : '');
    function show(items, o) {
      const was = draft,
        hide = o && o.hide && o.hide.length ? new Set(o.hide) : null,
        id = items || hide ? (o && o.sheet && (o.sheet.id || o.sheet)) || b.session.get().sheet : null;
      draft = id ? { list: items || [], sheet: id, hide, box: o && o.box, win: o && o.win, done: null } : null;
      if (hidden(was) !== hidden(draft)) {
        dirty = true;
        b.stale();
        return;
      }
      const line = draft && lineOf(draft);
      if (line && was && was.sheet === id && goesOn(was.done, draft.list[0]) && !dirty && !marks.size && b.idle()) {
        const q = place();
        if (line.n > was.done.n) clipped(q, () => V.paint.more(ctx, draft.list[0], was.done.n, q.o));
        draft.done = line;
        return;
      }
      again();
    }
    function again() {
      dirty = true;
      b.wake();
    }
    return {
      paint,
      show,
      again,
      dirty: () => dirty,
      mark(fn, name) {
        if (fn) marks.set(name || 'tool', fn);
        else marks.delete(name || 'tool');
        again();
      },
      // The items left out of a sheet while the draft stands in for them.
      hide: (s) => (draft && draft.sheet === s.id ? draft.hide : null),
      drop() {
        draft = null;
        marks.clear();
        again();
      },
    };
  };
})(window);
