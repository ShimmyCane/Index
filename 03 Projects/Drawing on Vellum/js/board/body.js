/* Drawing on Vellum: what is inside the frame of one sheet, painted from the bottom up: paper, shading of the back,
   pictures, ghosts of old lines, grid and model, the lines. A print set shows its page; a 3-D view its still. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const NONE = new Set();

  // parts: { app, images, solid, red: () => proposals in red, snips: (sheet) => the sheets lifted off it }
  V.createBody = function (parts) {
    const { app, images, solid } = parts,
      stills = new Map();
    const modelOf = (s) => app.model(s.version);

    // ---------- 3-D: a picture for each view, made again only when its angle, its parts or its size step changes ---------
    const markedIn = (now) => (parts.red() ? new Set([...now.added, ...now.changed]) : NONE);
    let ids = new WeakMap(),
      count = 0; // a short name for each model
    const nameOf = (model) => {
      if (!ids.has(model)) ids.set(model, ++count);
      return ids.get(model);
    };
    function spec(s, width, camera) {
      const now = modelOf(s),
        cut = s.cut && Number.isFinite(s.cut.at) ? s.cut.at : undefined;
      return {
        parts: now.model.parts,
        marked: markedIn(now),
        red: parts.red() === 'fill',
        cut,
        key: `${nameOf(now.model)}|${parts.red()}|${cut}`,
        camera: camera || s.camera,
        w: width,
        h: (width * s.h) / s.w,
        through: (s.opacity || 1) < 0.99,
      };
    }
    function still(s, o) {
      const px = o.box.w * o.dpr,
        step = o.turning ? Math.min(px, 1400) : [320, 800].find((n) => n >= px * 0.9) || Math.min(Math.ceil(px), 2600),
        q = spec(s, step, o.turning);
      if (o.turning) return solid.render(q);
      const key = `${step}|${q.key}|${JSON.stringify(s.camera || 0)}|${s.w / s.h}|${q.through}`,
        had = stills.get(s.id);
      if (had && had.key === key) {
        had.seen = o.seen || 0;
        return had.canvas;
      }
      if (o.moving && had) return had.canvas; // while the table moves, the picture there is will do
      const live = solid.render(q);
      if (!live) return had ? had.canvas : null;
      const canvas = had ? had.canvas : document.createElement('canvas');
      canvas.width = live.width;
      canvas.height = live.height;
      canvas.getContext('2d').drawImage(live, 0, 0);
      stills.set(s.id, { key, canvas, seen: o.seen || 0 });
      return canvas;
    }
    function view(c, s, o) {
      c.save();
      c.beginPath();
      c.rect(o.box.x, o.box.y, o.box.w, o.box.h);
      c.clip();
      const alpha = c.globalAlpha;
      if (!o.bare) {
        c.globalAlpha = alpha * V.paper.paperAlpha(s);
        c.fillStyle = '#fdfbf4';
        c.fillRect(o.box.x, o.box.y, o.box.w, o.box.h);
      }
      c.globalAlpha = alpha * V.paper.inkAlpha(s);
      const got = still(s, o);
      if (got) c.drawImage(got, o.box.x, o.box.y, o.box.w, o.box.h);
      else {
        if (o.missing) o.missing.add('3d');
        if (o.box.w > 160) V.flat.hint(c, o, [solid.state() === 'none' ? '3-D is not available in this browser.' : 'Opening the 3-D view']);
      }
      if (got && !modelOf(s).model.parts.length && o.box.w > 160) V.flat.hint(c, o, ['Nothing is built yet']);
      c.restore();
    }

    // ---------- drawings ------------------------------------------------------------------------------------
    const sourceOf = (s) => (s.copyOf ? app.doc.sheet(s.copyOf) : null);
    // All that lies on it, a live copy's own first, lowest first.
    function itemsOf(s) {
      const from = sourceOf(s),
        own = app.doc.items(s.id);
      return from && from.id !== s.id ? app.doc.items(from.id).concat(own) : own;
    }
    const hooks = (name) =>
      V.commands
        .features()
        .map((f) => f.paint && f.paint[name])
        .filter(Boolean);
    function hook(name, c, ...what) {
      for (const run of hooks(name)) {
        c.save();
        try {
          run(c, ...what);
        } catch (err) {
          app.fail(err);
        }
        c.restore();
      }
    }
    function under(c, s, o) {
      // grid and model
      const trace = !!s.liesOn,
        now = s.model && !o.content ? modelOf(s) : o.content && o.content.model,
        empty = s.kind === 'blank';
      if (!trace && (s.grid || empty || V.sheets.kindOf(s).view)) V.flat.grid(c, s, o);
      if (!V.sheets.kindOf(s).view) return;
      if (now) V.flat.model(c, s, now, parts.red(), o);
      if (trace || o.level === 'card') return;
      V.flat.label(c, s, o);
      if (V.sheets.kindOf(s).view === 'top') V.flat.origin(c, o);
    }
    function drawing(c, s, o) {
      const list = o.content ? o.content.items : itemsOf(s),
        hide = o.hide || NONE,
        all = hide.size ? list.filter((it) => !hide.has(it.id)) : list;
      const near = all.length > 60 ? all.filter((it) => V.paint.inSight(it, o.sight || o.win)) : all;
      c.save();
      if (!o.bare) V.paper.lay(c, s, o.box, V.paper.paperAlpha(s));
      else {
        c.beginPath();
        c.rect(o.box.x, o.box.y, o.box.w, o.box.h);
        c.clip();
      }
      c.globalAlpha *= V.paper.inkAlpha(s);
      for (const it of near) if (it.back) V.paint.back(c, it, o, o.behind);
      for (const it of near) if (it.kind === 'picture' && !it.back) V.paint.item(c, it, o);
      V.paper.ghosts(c, s, o.box, o.win);
      under(c, s, o);
      if (!o.content) hook('under', c, s, o);
      for (const it of near) if (it.kind !== 'picture' && !it.back) V.paint.item(c, it, o);
      if (s.kind === 'blank' && !list.length && !s.copyOf && !s.liesOn && o.level !== 'card' && !o.content)
        V.flat.hint(c, o, ['Draw here', 'Then say what it is: “this is a plan”']);
      c.restore();
    }
    function prints(c, s, o) {
      c.save();
      c.beginPath();
      c.rect(o.box.x, o.box.y, o.box.w, o.box.h);
      c.clip();
      c.globalAlpha *= V.paper.paperAlpha(s);
      c.fillStyle = '#f7f5ee';
      c.fillRect(o.box.x, o.box.y, o.box.w, o.box.h);
      V.pages.paint(c, s, o, parts.snips(s));
      c.restore();
    }
    // o: { box, win, px, dpr, level: 'card' | 'preview' | 'live', images, hide, missing, bare: no paper, behind: seen from
    //      the back, sight: the part of the window that shows, content: { items, model } from elsewhere, turning: a camera }
    function paint(c, s, more) {
      const o = Object.assign({ win: s.window, dpr: 1, level: 'live', images }, more);
      o.px = o.win ? o.win.w / o.box.w : 1;
      if (o.behind) {
        c.save();
        c.translate(2 * o.box.x + o.box.w, 0);
        c.scale(-1, 1);
      } // seen from the back, left is right
      if (s.set) prints(c, s, o);
      else if (s.kind === 'view') view(c, s, o);
      else drawing(c, s, o);
      if (o.behind) c.restore();
      return o;
    }
    // Everything a kept picture of a drawing depends on, but its items: compared one by one.
    const looks = new WeakMap();
    function look(s) {
      if (!looks.has(s))
        looks.set(s, JSON.stringify([s.w, s.h, s.window, s.kind, s.paper, s.grid, s.cut, s.opacity, s.wear, s.copyOf, !!s.liesOn, s.lenses, s.link, s.version]));
      return looks.get(s);
    }
    function depends(s) {
      const from = sourceOf(s);
      return [look(s), s.model ? modelOf(s) : 0, s.model ? parts.red() : 0, from ? app.doc.items(from.id) : 0, s.lenses || s.link ? app.doc.version() : 0].concat(
        hooks('stamp').map((stamp) => stamp(s)),
      );
    }
    return {
      paint,
      itemsOf,
      depends,
      hook,
      modelOf,
      spec,
      forget(seen) {
        for (const [id, q] of stills) if (q.seen < seen) stills.delete(id);
      }, // stills that have left the screen
      clear() {
        stills.clear();
      },
    };
  };
})(window);
