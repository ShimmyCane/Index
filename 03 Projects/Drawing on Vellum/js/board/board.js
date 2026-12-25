/* Drawing on Vellum: the table on the screen, app.board. Two canvases: the lower one holds the table and the sheets and
   is painted only when they change (lower.js); the upper one holds the line being drawn and a tool's marks (upper.js).

   camera() look(camera, { ease }) fit(sheets | null) fitTable() zoomBy(k, at) full(sheet | null)
   frame(sheet) toSheet(sheet, x, y) toScreen(sheet, u, v) px(sheet) hit(x, y) el
   draft(items | null, { sheet, hide: [ids], box, win })   shown while a tool works. box and win: elsewhere than its own frame
   mark(fn | null, name)   fn(ctx, { app, toScreen, px, frame, camera, size }) paints over everything, in CSS pixels
   paintItem(ctx, item, { win, box })   paintSheet(ctx, sheet, box, { win, content: { items, model }, bare, behind, level })
   picture(sheet, width) -> canvas   redraw()   raise(sheet)   choose(sheet)   images   stats()

   A feature may paint: under(ctx, sheet, how) and over(ctx, sheet, how), below and above a sheet's lines, and
   table(ctx, how), last, over all the sheets. how: { box, win, px, dpr, level: 'card' | 'preview' | 'live' }.
   stamp(sheet) gives a value that changes when a sheet it paints on must be painted again. redraw() then looks.
   It may also take part in gestures: grab, onto and twice (pointers.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const EASE = 260,
    STILL = 140;

  V.createBoard = function (app) {
    const { doc, session } = app,
      S = V.sheets,
      C = V.camera,
      el = document.querySelector('#board');
    const layer = (name, o) => {
      const c = document.createElement('canvas');
      c.className = name;
      c.setAttribute('aria-hidden', 'true');
      el.append(c);
      return { c, ctx: c.getContext('2d', o) };
    };
    const low = layer('sheets', { alpha: false }),
      top = layer('ink', { desynchronized: true });
    const quiet = root.matchMedia('(prefers-reduced-motion: reduce)'),
      calm = () => quiet.matches;
    let camera = { x: -40, y: -40, zoom: 0.8 },
      size = { w: 0, h: 0 },
      dpr = 1,
      queued = 0,
      dirty = true;
    let movingUntil = 0,
      stillTimer = 0,
      ease = null,
      before = null,
      cached = null,
      keepTimer = 0;
    const held = new Map(); // fields shown in place of a sheet's own, while it is moved
    const pref = (key, other) => (app.ui && app.ui.pref ? app.ui.pref(key, other) : other);
    const room = () => Object.assign({ left: 0, top: 0, right: 0, bottom: 0 }, app.ui && app.ui.room ? app.ui.room() : null);
    const phone = () => (app.ui && app.ui.phone ? app.ui.phone() : root.innerWidth < 600);

    // ---------- when to paint -------------------------------------------------------------------------------
    function wake() {
      if (!queued) queued = root.requestAnimationFrame(tick);
    }
    function stale() {
      cached = null;
      dirty = true;
      wake();
    }
    function moving() {
      movingUntil = performance.now() + STILL;
      clearTimeout(stillTimer);
      stillTimer = setTimeout(settle, STILL + 10);
    }
    function settle() {
      movingUntil = 0;
      clearTimeout(stillTimer);
      stale();
      clearTimeout(keepTimer);
      keepTimer = setTimeout(remember, 500);
    }
    function tick() {
      queued = 0;
      step();
      const sheets = dirty;
      if (dirty) {
        dirty = false;
        lower.paint();
      }
      if (sheets || upper.dirty()) upper.paint(); // after the sheets, so a line that was finished never blinks
    }

    // ---------- the camera ------------------------------------------------------------------------------------
    const fullSheet = () => {
      const id = session.get().full;
      return id ? doc.sheet(id) : null;
    };
    const limits = () => {
      const s = fullSheet();
      return s ? C.limitsIn(C.fitBody(s, size, room())) : { least: C.LEAST, most: C.MOST };
    };
    function look(to, o) {
      if (o && o.ease && !calm() && size.w) {
        ease = { from: camera, to, t: performance.now() };
        moving();
        wake();
        return;
      }
      ease = null;
      camera = { x: to.x, y: to.y, zoom: to.zoom };
      moving();
      stale();
    }
    function step() {
      if (!ease) return;
      const t = Math.min(1, (performance.now() - ease.t) / EASE);
      camera = t < 1 ? C.between(ease.from, ease.to, 1 - Math.pow(1 - t, 3)) : ease.to;
      if (t >= 1) {
        ease = null;
        settle();
      } else {
        moving();
        stale();
      }
    }
    function fit(list, o) {
      const s = fullSheet(),
        these = list && list.length ? list : doc.shown();
      if (s) look(C.fitBody(s, size, room()), o);
      else if (these.length) look(C.fitSheets(these, size, room()), o);
    }
    const middle = () => {
      const r = room();
      return [(r.left + size.w - r.right) / 2, (r.top + size.h - r.bottom) / 2];
    };
    const zoomBy = (k, at, o) => look(C.zoomBy(ease ? ease.to : camera, k, at || middle(), limits()), o);
    const whereKey = () => `camera:${(doc.project() || {}).id}`;
    function remember() {
      if (!session.get().full && doc.project() && app.data && app.data.prefs) app.data.prefs.set(whereKey(), camera);
    }

    // ---------- where things are --------------------------------------------------------------------------------
    const seenAs = (s) => (held.size && held.has(s.id) ? Object.freeze(Object.assign({}, s, held.get(s.id))) : s);
    // The sheets on the table as they show now, lowest first; in full screen only the one stack.
    function list() {
      const { full } = session.get();
      if (cached && cached.version === doc.version() && cached.full === full) return cached.list;
      const all = S.byHeight(doc.shown().map(seenAs)),
        s = full && all.find((q) => q.id === full);
      cached = { version: doc.version(), full, list: s ? S.stack(all, s) : all };
      return cached.list;
    }
    const whole = () => !!session.get().full,
      frame = (s) => C.frame(camera, seenAs(s), dpr, whole());
    const windowOf = (s) => seenAs(s).window || { u0: 0, v0: 0, w: s.w, h: s.h };
    function toSheet(s, x, y) {
      const f = frame(s).body,
        w = windowOf(s),
        k = w.w / f.w;
      return [w.u0 + (x - f.x) * k, w.v0 + (y - f.y) * k];
    }
    function toScreen(s, u, v) {
      const f = frame(s).body,
        w = windowOf(s),
        k = f.w / w.w;
      return [f.x + (u - w.u0) * k, f.y + (v - w.v0) * k];
    }
    const px = (s) => windowOf(s).w / frame(s).body.w;
    const hit = (x, y) => C.hit(list(), Array.isArray(x) ? x : [x, y], camera, dpr, whole());

    // ---------- the parts ------------------------------------------------------------------------------------------
    const hold = { list, held, stale, camera: () => camera, size: () => size, frame, room, lifted: null, spin: null };
    const images = V.createImages({ get: (id) => app.data.media.get(id), changed: () => stale() });
    const solid = V.createSolid({
      changed: () => {
        body.clear();
        stale();
      },
      failed: app.fail,
    });
    const snips = (s) => doc.shown().filter((t) => t.snip && t.snip.from === s.id);
    const body = V.createBody({ app, images, solid, red: () => (pref('proposals', false) ? 'fill' : session.get().panel === 'ai' ? 'edge' : ''), snips }),
      sizes = V.createSizes(body, images);
    const helpers = { app, toScreen, px, frame, camera: () => camera, size: () => size };
    const upper = V.createUpper({
      doc,
      session,
      canvas: top.c,
      ctx: top.ctx,
      dpr: () => dpr,
      wake,
      stale,
      idle: () => !dirty,
      frame,
      windowOf,
      images,
      helpers,
      fail: app.fail,
    });
    const lower = V.createLower({
      app,
      ctx: low.ctx,
      body,
      sizes,
      images,
      hold,
      upper,
      pref,
      phone,
      calm,
      size: () => size,
      dpr: () => dpr,
      camera: () => camera,
      list,
      moving: () => performance.now() < movingUntil,
      again: () => {
        dirty = true;
        wake();
      },
    });
    const hands = V.createHands(app, hold);
    const pointers = V.createPointers(
      app,
      el,
      Object.assign({}, hands, {
        hit,
        limits,
        moving,
        settle,
        phone,
        fingerDraws: () => !!pref('finger', false),
        touch: () => {
          ease = null;
        },
      }),
    );
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight,
        d = Math.min(root.devicePixelRatio || 1, 2.5);
      if (!w || !h || (w === size.w && h === size.h && d === dpr)) return;
      if (size.w) camera = { zoom: camera.zoom, x: camera.x + (size.w - w) / 2 / camera.zoom, y: camera.y + (size.h - h) / 2 / camera.zoom }; // the middle stays
      size = { w, h };
      dpr = d;
      for (const { c } of [low, top]) {
        c.width = Math.round(w * d);
        c.height = Math.round(h * d);
      }
      if (fullSheet()) camera = C.fitBody(fullSheet(), size, room());
      dirty = true;
      cached = null;
      tick(); // at once: a resized canvas is empty
    }
    new ResizeObserver(resize).observe(el);
    resize();

    // ---------- what changes elsewhere --------------------------------------------------------------------------------
    doc.on('open', () => {
      hands.drop();
      images.clear();
      sizes.clear();
      body.clear();
      lower.reset();
      upper.drop();
      before = null;
      ease = null;
      cached = null;
      session.set({ sheet: null, items: [], full: null, mode: null });
      const kept = app.data && app.data.prefs ? app.data.prefs.get(whereKey()) : null,
        here = kept && kept.zoom > 0 && Number.isFinite(kept.x + kept.y);
      if (here && doc.shown().some((s) => C.seen(C.frame(kept, s, dpr), size))) camera = { x: kept.x, y: kept.y, zoom: kept.zoom };
      else fit(null);
      stale();
    });
    doc.on('change', () => {
      const { full, sheet } = session.get(),
        there = (id) => doc.shown().some((s) => s.id === id);
      stale();
      if (full && !there(full)) session.set({ full: null });
      if (sheet && !there(sheet)) session.set({ sheet: null });
    });
    session.on('change', ({ now, was }) => {
      if (now.full && !was.full) before = { camera, size };
      if (now.full !== was.full) {
        if (now.full && fullSheet()) {
          if (now.sheet !== now.full && !was.full) session.set({ sheet: now.full });
          root.requestAnimationFrame(() => fit(null));
        } // once the bars have moved
        else if (before) {
          look(before.size.w === size.w && before.size.h === size.h ? before.camera : C.fitSheets(doc.shown(), size, room()));
          before = null;
        }
      }
      el.dataset.mode = now.mode || '';
      if (now.sheet !== was.sheet || now.full !== was.full || (now.panel === 'ai') !== (was.panel === 'ai')) stale();
      else upper.again();
    });

    return {
      el,
      camera: () => camera,
      look,
      fit,
      zoomBy,
      frame,
      toSheet,
      toScreen,
      px,
      hit,
      images,
      raise: hands.raise,
      choose: hands.choose,
      fitTable: (o) => look(C.fit(lower.edges(), size, room(), 4), o),
      full: (s) => session.set({ full: s ? s.id : null }),
      draft: upper.show,
      mark: upper.mark,
      redraw: () => {
        stale();
        upper.again();
      },
      paintItem: (ctx, it, o) => V.paint.item(ctx, it, Object.assign({ dpr, images }, o)),
      paintSheet: (ctx, s, box, o) => {
        body.paint(ctx, s, Object.assign({ box, dpr }, o));
      },
      picture: (s, width) => sizes.picture(s, width),
      busy: () => pointers.busy() || !!ease,
      drawing: () => pointers.drawing(),
      drop: () => pointers.stop(), // what is being drawn, given up
      stats: () => Object.assign({ paintMs: lower.ms(), images: images.held(), waiting: images.waiting() }, sizes.stats()),
    };
  };
})(window);
