/* Drawing on Vellum: what a gesture of the board does to the sheets. While a sheet is carried, stretched or slid in its
   frame only the picture on the screen changes; letting go writes it down, as one change. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // b: { list(): sheets on the table as they show, held: Map(id -> fields shown instead), stale(): paint again,
  //      camera(), size(), frame(s), room() }
  V.createHands = function (app, b) {
    const { doc, session } = app,
      S = V.sheets,
      now = (s) => b.list().find((q) => q.id === s.id) || s;
    const show = (pairs) => {
      for (const [id, f] of pairs) b.held.set(id, Object.assign({}, b.held.get(id), f));
      b.stale();
    };
    const lower = (s) => S.base(b.list(), s) || s;
    const fixed = (s) => !!(s.locked || lower(s).locked);
    // Writes down what is shown, then shows what is written.
    function keep(name, more, how) {
      const pairs = [...b.held].filter(([id]) => doc.sheet(id));
      b.held.clear();
      if (pairs.length)
        doc.change(
          name,
          (tx) => {
            for (const [id, f] of pairs) tx.patch('sheets', id, Object.assign({}, f, more ? more(tx.get('sheets', id)) : null));
          },
          how,
        );
      b.stale();
    }
    const worn = (s) => (S.isDrawing(s) ? { wear: Object.assign({}, s.wear, { moved: ((s.wear && s.wear.moved) || 0) + 1 }) } : null);

    // ---------- carrying and stretching ---------------------------------------------------------------------
    let from = null; // the sheet as it was when it was taken up
    const carry = {
      move(sheet, dx, dy) {
        if (!from) {
          const s = now(sheet);
          if (fixed(s)) return;
          from = { s, what: 'move' };
          b.lifted = new Set(S.stack(b.list(), now(s)).map((q) => q.id));
          if (!b.lifted.has(session.get().sheet)) session.set({ sheet: s.id, items: [] }); // what is taken up is in use
        }
        const { s } = from;
        show(S.together(b.list(), now(s), { x: Math.round(s.x + dx), y: Math.round(s.y + dy) }));
        show(S.raise(b.list(), now(s))); // over what it comes across
      },
      stretch(sheet, side, dx, dy) {
        if (!from) {
          const s = lower(now(sheet));
          if (fixed(s)) return;
          from = { s, what: 'stretch' };
        }
        const { s } = from,
          f = V.camera.stretch(s, side, dx, dy);
        show(S.together(b.list(), now(s), f));
        show(S.raise(b.list(), now(s))); // over what it grows across
      },
      end() {
        if (!from) return;
        const { what } = from;
        from = null;
        b.lifted = null;
        if (what === 'move') keep('Move the sheet', worn);
        else keep('Stretch the sheet');
      },
    };

    // ---------- the drawing in its frame ----------------------------------------------------------------------
    let first = null,
      timer = 0;
    const canWindow = (s) => S.isDrawing(s) && !!s.window && !fixed(s) && !lower(s).set;
    const per = (s) => first.w / b.frame(s).body.w;
    const slid = (s, window) => show(S.together(b.list(), now(s), { window, placed: true }));
    const point = (s, at) => {
      const f = b.frame(s).body,
        k = first.w / f.w;
      return [first.u0 + (at[0] - f.x) * k, first.v0 + (at[1] - f.y) * k];
    };
    const windowed = {
      begin(s) {
        first = now(s).window;
      },
      one(s, dx, dy) {
        slid(s, S.shift(first, dx * per(s), dy * per(s), 1));
      },
      two(s, a, z) {
        const k = z.d / a.d;
        slid(s, S.shift(first, ((z.c[0] - a.c[0]) * per(s)) / k, ((z.c[1] - a.c[1]) * per(s)) / k, k, point(s, a.c)));
      },
      wheel(s, at, k) {
        first = now(s).window;
        slid(s, S.shift(first, 0, 0, k, point(s, at)));
        clearTimeout(timer);
        timer = setTimeout(() => windowed.end(), 250);
      },
      end() {
        first = null;
        clearTimeout(timer);
        keep('Slide the drawing in its frame');
      },
    };

    // ---------- the 3-D view ------------------------------------------------------------------------------------
    let turning = 0;
    const cameraOf = (s) => (b.spin && b.spin.id === s.id ? b.spin.camera : V.orbit.whole(s.camera, V.orbit.middle(app.model(s.version).model.parts).span));
    const spin = (s, camera) => {
      b.spin = { id: s.id, camera };
      b.stale();
    };
    const orbit = {
      one(s, how, dx, dy) {
        const c = cameraOf(s),
          O = V.orbit;
        spin(s, how === 'slide' ? O.slide(c, dx, dy, b.frame(s).body.h) : how === 'zoom' ? O.zoom(c, Math.exp(-dy * 0.008)) : O.turn(c, dx, dy));
      },
      two(s, a, z) {
        spin(s, V.orbit.slide(V.orbit.zoom(cameraOf(s), z.d / a.d), z.c[0] - a.c[0], z.c[1] - a.c[1], b.frame(s).body.h));
      },
      zoom(s, k) {
        spin(s, V.orbit.zoom(cameraOf(s), k));
      },
      later(s) {
        clearTimeout(turning);
        turning = setTimeout(() => orbit.end(s), 250);
      },
      end(s) {
        clearTimeout(turning);
        if (!b.spin) return;
        const { camera } = b.spin;
        b.spin = null;
        if (doc.sheet(s.id)) doc.change('Turn the view', (tx) => tx.patch('sheets', s.id, { camera: V.orbit.kept(camera) }), { undo: false });
        b.stale();
      },
    };

    // ---------- taps ----------------------------------------------------------------------------------------------
    // To the top of what it touches, with its stack.
    function raise(s) {
      const up = S.raise(doc.shown(), s);
      if (up.length) doc.change('Bring to the top', (tx) => up.forEach(([id, f]) => tx.patch('sheets', id, f)), { undo: false });
    }
    function choose(s) {
      if (!s) {
        if (session.get().items.length) session.set({ items: [] });
        return;
      }
      if (!session.get().full) raise(doc.sheet(s.id) || s);
      session.set({ sheet: s.id, items: [] });
    }
    const fold = (s) => {
      app.setSheet(s.folded ? 'Unfold the sheet' : 'Fold the sheet', doc.sheet(s.id), { folded: !s.folded }, { undo: false });
      if (s.folded) choose(s);
    };
    // A second tap: unfold it, and come close.
    function close(s) {
      if (session.get().full) return;
      if (s.folded) fold(s);
      const q = doc.sheet(s.id);
      if (q) app.board.look(V.camera.fitSheets(S.stack(doc.shown(), q), b.size(), b.room()), { ease: true });
    }
    // The corner of the sheet in use under a pointer: { sheet, side }, or null.
    function corner(x, y, reach) {
      const s = b.list().find((q) => q.id === session.get().sheet);
      if (!s || fixed(s)) return null;
      const side = V.camera.corner(b.frame(s), x, y, reach);
      return side ? { sheet: s, side } : null;
    }
    return {
      carry,
      window: windowed,
      orbit,
      raise,
      choose,
      fold,
      close,
      corner,
      canWindow,
      live: (s) => (session.get().sheet === s.id || session.get().full === s.id) && !s.folded && !(s.kind === 'view' && s.locked),
      drop() {
        from = null;
        first = null;
        b.spin = null;
        b.lifted = null;
        b.held.clear();
      },
    };
  };
})(window);
