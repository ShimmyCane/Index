/* Drawing on Vellum: the lower canvas: the table and every sheet on it, lowest first. It is painted only when something
   on it has changed, and mostly from kept pictures (sizes.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // b: { app, ctx, body, sizes, images, size(), dpr(), camera(), list(), hold: hands' state, upper, pref, phone, calm(),
  //      moving(), again() }
  V.createLower = function (b) {
    const { app, ctx: c, body, sizes, images, hold } = b,
      S = V.sheets;
    let table = null,
      paintMs = 0;
    const covers = (a, z) => a.x <= z.x && a.y <= z.y && a.x + a.w >= z.x + z.w && a.y + a.h >= z.y + z.h;
    function nameOf(s) {
      if (s.set) return V.pages.title(s);
      const at = s.kind === 'view' && s.version !== undefined ? `, version ${s.version}${s.pinned ? ', pinned' : ''}` : '';
      return (s.name || (s.number ? '' : S.kindOf(s).name)) + at;
    }
    function inside(s, f, o) {
      const on = s.id === o.use,
        dpr = b.dpr(),
        turning = hold.spin && hold.spin.id === s.id ? hold.spin.camera : null,
        hide = b.upper.hide(s);
      const how = { box: f.body, win: s.window, dpr, moving: o.slow, seen: o.clock, turning, images, size: b.size() };
      if (s.set || s.kind === 'view') body.paint(c, s, how);
      else sizes.draw(c, s, f, Object.assign(how, { inUse: on || o.full, hide, hideKey: hide ? [...hide].join() : '' }));
      if (!o.hooks || f.w <= 90) return;
      const wide = f.w * dpr,
        win = s.window || { u0: 0, v0: 0, w: s.w, h: s.h };
      c.save();
      c.beginPath();
      c.rect(f.body.x, f.body.y, f.body.w, f.body.h);
      c.clip();
      c.globalAlpha = V.paper.inkAlpha(s);
      body.hook('over', c, s, {
        app,
        box: f.body,
        win,
        px: win.w / f.body.w,
        dpr,
        level: wide < 360 ? 'card' : on || o.full || wide > 1600 ? 'live' : 'preview',
        images,
        moving: o.slow,
      });
      c.restore();
    }
    function one(q, o) {
      const { s, f, covered } = q,
        stack = o.full ? [] : S.stack(o.all, s),
        chosen = stack.find((t) => t.id === o.use),
        top = stack[stack.length - 1],
        z = b.camera().zoom;
      const up = !!(hold.lifted && hold.lifted.has(s.id));
      if (stack[0] === s) {
        const many = Math.max(stack.length - 1, s.set ? s.set.pages.length - 1 : 0);
        V.bars.shadow(c, f, z, up);
        if (many && !f.folded && f.w > 60) V.bars.pile(c, f, z, many);
      }
      if (!f.folded && !covered) inside(s, f, o);
      if (o.full) {
        V.bars.edge(c, f, false);
        return;
      }
      if (top !== s) return; // one bar for a stack, with the name of the sheet in use
      const named = chosen || (stack[0].set ? stack[0] : top);
      V.bars.bar(c, named, f, { on: !!chosen, z, name: nameOf(named), note: stack.length > 1 ? `${stack.length} sheets` : '' });
      V.bars.edge(c, f, !!chosen);
      if (chosen && !b.phone() && !chosen.locked && !stack[0].locked && !up) V.bars.corners(c, f);
    }
    function paint() {
      const began = performance.now(),
        size = b.size(),
        dpr = b.dpr(),
        camera = b.camera(),
        all = b.list(),
        { full, sheet: use } = app.session.get(),
        slow = b.moving();
      images.tick();
      const clock = sizes.begin(),
        edges = V.table.edges(all);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalAlpha = 1;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = slow ? 'medium' : 'high';
      let more = false;
      if (!table) table = edges;
      else more = V.table.ease(table, edges, b.calm() ? 1 : 0.22);
      V.table.paint(c, b.pref('table', 'sage'), table, camera, size, !!full);
      const seen = all.map((s) => ({ s, f: V.camera.frame(camera, s, dpr, !!full) })).filter((q) => V.camera.seen(q.f, size));
      const solid = seen.map((q, i) => ({ f: q.f, i, on: !q.f.folded && V.paper.paperAlpha(q.s) >= 0.99 })).filter((q) => q.on);
      const o = { all, full: !!full, slow, use, clock, hooks: V.commands.features().some((f) => f.paint && f.paint.over) };
      seen.forEach((q, i) => {
        q.covered = solid.some((t) => t.i > i && covers(t.f, q.f));
        one(q, o);
      });
      body.hook('table', c, { app, dpr, size, camera, full: !!full, images });
      if (sizes.end(all) || more) b.again();
      body.forget(clock - 60);
      paintMs = performance.now() - began;
    }
    return {
      paint,
      reset() {
        table = null;
      },
      edges: () => V.table.edges(b.list()),
      ms: () => paintMs,
    };
  };
})(window);
