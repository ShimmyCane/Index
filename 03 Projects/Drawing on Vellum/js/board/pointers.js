/* Drawing on Vellum: fingers, Pencil and mouse, made into gestures. Two fingers always slide and zoom, and put down
   what one of them had begun. The rest is for the tool in hand, or for the board itself: slide the table, carry a sheet
   by its bar, stretch it by a corner, turn a 3-D view, tap to choose, tap twice to come close. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TAP = 6,
    TWICE = 380,
    PALM = 70,
    REST = 350; // pixels, ms, how wide a palm is, how long a palm is left out after the pen

  // hands: what board.js lets a gesture do (see there). fingerDraws(): a finger draws too.
  V.createPointers = function (app, el, hands) {
    const touches = new Map(),
      ignored = new Set();
    let now = null,
      pen = null,
      penSeen = false,
      penUp = -1e9,
      last = { t: 0, id: null },
      space = false,
      kept = null;
    const at = (e) => {
      const b = el.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    };
    const board = () => app.board,
      away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const two = () => {
      const [a, b] = [...touches.values()];
      return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: away(a, b) || 1 };
    };

    // ---------- the tool in hand ----------------------------------------------------------------------------
    const eraser = (e) => e.button === 5 || (e.buttons & 32) === 32; // the other end of some pens
    function toolFor(e) {
      const t = V.commands.tool(eraser(e) ? 'erase' : app.session.get().tool);
      return t && !(hands.phone() && ['draw', 'draft', 'edit'].includes(t.group)) ? t : null;
    }
    const draws = (e) =>
      e.pointerType === 'pen' || (e.pointerType === 'mouse' && (e.button === 0 || e.button === 5)) || (e.pointerType === 'touch' && hands.fingerDraws() && !penSeen);
    // The sheet a tool works on at a place: { sheet, space }, or null if it has nothing to do there.
    // A feature may hand it another: V.feature({ onto(app, sheet, at, tool, down) => { sheet, box, win } | null }).
    function ground(tool, h, p, down) {
      const on = tool.on || 'drawing',
        s = h && h.part === 'body' ? h.sheet : null;
      if (on === 'table') return { sheet: s, space: null };
      for (const f of V.commands.features()) {
        const got = f.onto && s && f.onto(app, s, p, tool, down);
        if (got) return { sheet: got.sheet, space: got.box ? got : null };
      }
      return s && (on === 'any' || V.sheets.isDrawing(s)) ? { sheet: s, space: null } : null;
    }
    function place(g, x, y, pressure) {
      if (!g.sheet) {
        g.raw = V.camera.toTable(board().camera(), x, y).concat(pressure);
        g.px = 1 / board().camera().zoom;
        return;
      }
      const box = g.space && g.space.box,
        win = box && g.space.win,
        s = app.doc.sheet(g.sheet.id) || g.sheet;
      const p = box ? [win.u0 + ((x - box.x) * win.w) / box.w, win.v0 + ((y - box.y) * win.w) / box.w] : board().toSheet(s, x, y);
      g.sheet = s;
      g.px = box ? win.w / box.w : board().px(s);
      const fine = Math.pow(10, Math.max(0, Math.ceil(-Math.log10(g.px / 10))));
      g.raw = [Math.round(p[0] * fine) / fine, Math.round(p[1] * fine) / fine, Math.round(pressure * 100) / 100];
    }
    function follow(g, e, p) {
      const press = e.pointerType === 'pen' ? (g.press === undefined ? e.pressure || 0.3 : g.press * 0.45 + e.pressure * 0.55) : 0.5;
      g.press = press;
      g.at = p;
      g.shift = e.shiftKey;
      g.alt = e.altKey;
      g.time = e.timeStamp;
      place(g, p[0], p[1], press);
      g.p = g.raw;
    }
    function gesture(ground_, e, p) {
      const g = {
        app,
        sheet: ground_.sheet,
        space: ground_.space,
        points: [],
        moved: false,
        data: {},
        from: p,
        pen: e.pointerType === 'pen',
        touch: e.pointerType === 'touch',
      };
      follow(g, e, p);
      g.first = g.p;
      return g;
    }
    function toolDown(tool, g, e) {
      if (tool.id) app.usage.touch(tool.id);
      if (g.sheet) app.session.set({ sheet: g.sheet.id });
      if (tool.many && kept && kept.tool === tool && kept.g.sheet === g.sheet && !kept.g.done) {
        g.data = kept.g.data;
        g.again = true;
      }
      g.points.push(g.p);
      now = { kind: 'tool', id: e.pointerId, tool, g, from: g.at };
      el.classList.add('drawing');
      if (tool.down) tool.down(g);
    }
    function toolMove(e) {
      const { g, tool } = now,
        all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const q of all.length ? all : [e]) {
        const p = at(q);
        if (!g.moved && away(p, g.from) > (e.pointerType === 'mouse' ? 3 : 4)) g.moved = true;
        follow(g, q, p);
        g.points.push(g.p);
      }
      if (tool.move) tool.move(g);
    }
    function toolEnd(e, drop) {
      const { g, tool } = now;
      now = null;
      el.classList.remove('drawing');
      if (tool.id) app.usage.touch(tool.id);
      if (drop) {
        if (tool.cancel) tool.cancel(g);
        return;
      }
      if (!g.moved && tool.tap) tool.tap(g);
      else if (tool.up) tool.up(g);
      kept = tool.many && !g.done ? { tool, g } : null;
    }

    // ---------- one pointer down ----------------------------------------------------------------------------
    // What a feature takes hold of first, whatever the pointer: the handles of what is picked, a shield on the sheet.
    // V.feature({ grab(app, at, { sheet, part, touch, pen, tool }) => { sheet, tool: { down, move, up, tap, cancel }, space } | null })
    function grabbed(e, p) {
      const h = hands.hit(p),
        what = { sheet: h ? h.sheet : null, part: h ? h.part : null, touch: e.pointerType === 'touch', pen: e.pointerType === 'pen', tool: app.session.get().tool };
      for (const f of V.commands.features()) {
        const got = f.grab && f.grab(app, p, what);
        if (got) return got;
      }
      return null;
    }
    function begin(e, p) {
      const got = e.button > 0 || space ? null : grabbed(e, p);
      if (got) {
        toolDown(got.tool, gesture({ sheet: got.sheet, space: got.space || null }, e, p), e);
        return;
      }
      const slide = e.button === 1 || e.button === 2 || space,
        whole = !!app.session.get().full,
        touch = e.pointerType === 'touch';
      const corner = !slide && !whole && hands.corner(p[0], p[1], touch ? 30 : 16),
        h = corner ? null : hands.hit(p),
        base = { id: e.pointerId, from: p, h, touch };
      if (corner) {
        now = Object.assign(base, { kind: 'corner', side: corner.side, sheet: corner.sheet });
        return;
      }
      if (h && h.part !== 'body' && !slide) {
        now = Object.assign(base, { kind: 'carry', sheet: h.sheet });
        return;
      }
      const s = h && h.sheet,
        own = s && hands.live(s);
      if (own && app.session.get().mode === 'window' && hands.canWindow(s)) {
        now = Object.assign(base, { kind: 'window', sheet: s });
        hands.window.begin(s);
        return;
      }
      const tool = slide ? null : toolFor(e);
      if (own && s.kind === 'view' && !(tool && tool.on === 'any' && tool.down)) {
        const how = slide || e.shiftKey ? 'slide' : e.ctrlKey || e.metaKey ? 'zoom' : 'turn';
        now = Object.assign(base, { kind: 'orbit', how, sheet: s, last: p });
        return;
      }
      if (tool && tool.down && draws(e)) {
        const on = ground(tool, h, p, true);
        if (on) {
          toolDown(tool, gesture(on, e, p), e);
          return;
        }
      }
      now = Object.assign(base, { kind: 'slide', camera: board().camera(), tool: tool && tool.tap ? tool : null });
    }
    // The second finger. On the 3-D view in use both turn it; anywhere else they move the table.
    function pair() {
      if (now) stop(true);
      const from = two(),
        h = hands.hit(from.c),
        s = h && h.part === 'body' ? h.sheet : null,
        own = s && hands.live(s);
      if (own && s.kind === 'view') now = { kind: 'orbit2', sheet: s, last: from };
      else if (own && app.session.get().mode === 'window' && hands.canWindow(s)) {
        now = { kind: 'window2', sheet: s, from };
        hands.window.begin(s);
      } else now = { kind: 'pinch', from, camera: board().camera() };
    }
    // Ends what is going on. drop: it does not count.
    function stop(drop, e) {
      const g = now;
      if (!g) return;
      if (g.kind === 'tool') {
        toolEnd(e, drop);
        return;
      }
      now = null;
      if (g.kind === 'carry' || g.kind === 'corner') hands.carry.end(g);
      if (g.kind === 'window' || g.kind === 'window2') hands.window.end(g.sheet);
      if (g.kind === 'orbit' || g.kind === 'orbit2') hands.orbit.end(g.sheet);
      if (g.kind === 'slide' || g.kind === 'pinch') hands.settle();
      if (!drop && !g.moved && e) tapped(g, e);
    }
    function tapped(g, e) {
      const { h, tool } = g;
      if (g.kind === 'corner') return;
      if (h && h.part === 'fold') {
        hands.fold(h.sheet);
        return;
      }
      const t = performance.now(),
        id = h ? h.sheet.id : null,
        again = id !== null && last.id === id && t - last.t < TWICE;
      last = { t: again ? 0 : t, id };
      if (tool && h && h.part === 'body' && !again) {
        const on = ground(tool, h, g.from, false);
        if (on) {
          app.usage.touch(tool.id);
          const q = gesture(on, e, g.from);
          q.points.push(q.p);
          if (tool.tap(q) !== false) return;
        }
      }
      if (!h) {
        hands.choose(null);
        return;
      }
      if (again && V.commands.features().some((f) => f.twice && f.twice(app, h.sheet, g.from))) return;
      hands.choose(h.sheet);
      if (again) hands.close(h.sheet, h.part, g.from);
    }

    // ---------- the events ---------------------------------------------------------------------------------
    function down(e) {
      if (e.target !== el && e.target.tagName !== 'CANVAS') return;
      e.preventDefault();
      const focus = document.activeElement;
      if (focus && focus !== document.body && focus.blur) focus.blur();
      hands.touch();
      const p = at(e),
        touch = e.pointerType === 'touch';
      if (e.pointerType === 'pen') {
        if (pen !== null && pen !== e.pointerId) {
          ignored.add(e.pointerId);
          return;
        } // a second pen does nothing
        pen = e.pointerId;
        penSeen = true;
        for (const id of touches.keys()) ignored.add(id); // the palm that came down first
        touches.clear();
        stop(true);
      }
      if (touch && (pen !== null || (performance.now() - penUp < REST && Math.max(e.width, e.height) > PALM * 0.65) || (penSeen && Math.max(e.width, e.height) > PALM))) {
        ignored.add(e.pointerId);
        return;
      }
      try {
        el.setPointerCapture(e.pointerId);
      } catch (err) {
        /* a made-up event has nothing to capture */
      }
      if (touch) {
        touches.set(e.pointerId, p);
        if (touches.size === 2) {
          pair();
          return;
        }
        if (touches.size > 2) return;
      } else if (now) stop(true);
      begin(e, p);
    }
    const moved = (g, p) => {
      if (!g.moved && away(p, g.from) > TAP) {
        g.moved = true;
        g.from = p;
      }
      return g.moved;
    }; // from here on, so nothing jumps
    function move(e) {
      const p = at(e);
      if (ignored.has(e.pointerId)) return;
      if (touches.has(e.pointerId)) touches.set(e.pointerId, p);
      const g = now;
      if (!g) {
        if (e.pointerType !== 'touch' && !e.buttons) hover(e, p);
        return;
      }
      if (g.kind === 'pinch') {
        if (touches.size === 2) {
          hands.moving();
          board().look(V.camera.pinch(g.camera, g.from, two(), hands.limits()));
        }
        return;
      }
      if (g.kind === 'orbit2') {
        if (touches.size === 2) {
          const q = two();
          hands.orbit.two(g.sheet, g.last, q);
          g.last = q;
        }
        return;
      }
      if (g.kind === 'window2') {
        if (touches.size === 2) hands.window.two(g.sheet, g.from, two());
        return;
      }
      if (g.id !== e.pointerId) return;
      if (g.kind === 'tool') {
        toolMove(e);
        return;
      }
      if (!moved(g, p)) return;
      const dx = p[0] - g.from[0],
        dy = p[1] - g.from[1],
        z = board().camera().zoom;
      if (g.kind === 'slide') {
        hands.moving();
        board().look({ zoom: g.camera.zoom, x: g.camera.x - dx / g.camera.zoom, y: g.camera.y - dy / g.camera.zoom });
      }
      if (g.kind === 'carry') hands.carry.move(g.sheet, dx / z, dy / z);
      if (g.kind === 'corner') hands.carry.stretch(g.sheet, g.side, dx / z, dy / z);
      if (g.kind === 'window') hands.window.one(g.sheet, dx, dy);
      if (g.kind === 'orbit') {
        hands.orbit.one(g.sheet, g.how, p[0] - g.last[0], p[1] - g.last[1]);
        g.last = p;
      }
    }
    function up(e) {
      const was = touches.delete(e.pointerId),
        drop = e.type === 'pointercancel';
      if (e.pointerId === pen) {
        pen = null;
        penUp = performance.now();
      }
      if (ignored.delete(e.pointerId) || !now) return;
      if (['pinch', 'orbit2', 'window2'].includes(now.kind)) {
        if (was && touches.size < 2) {
          for (const id of touches.keys()) ignored.add(id);
          touches.clear();
          stop(true);
        }
        return;
      }
      if (now.id === e.pointerId) stop(drop, e);
    }
    // A pen or a mouse with nothing pressed.
    function hover(e, p) {
      const corner = hands.corner(p[0], p[1], 16),
        h = corner ? null : hands.hit(p),
        tool = toolFor(e);
      let cursor = 'grab';
      if (corner) cursor = corner.side[0] < 0 ? 'nesw-resize' : 'nwse-resize';
      else if (h && h.part === 'fold') cursor = 'pointer';
      else if (h && h.part === 'bar') cursor = 'move';
      else if (tool && tool.down && !space) {
        const on = ground(tool, h, p, false);
        if (on) {
          cursor = tool.cursor || 'crosshair';
          if (tool.hover) {
            const g = gesture(on, e, p);
            if (tool.many && kept && kept.tool === tool) g.data = kept.g.data;
            tool.hover(g);
          }
        }
      }
      if (el.style.cursor !== cursor) el.style.cursor = cursor;
    }
    function wheel(e) {
      e.preventDefault();
      const p = at(e),
        h = hands.hit(p),
        s = h && h.part === 'body' ? h.sheet : null,
        unit = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 300 : 1;
      let dx = e.deltaX * unit,
        dy = e.deltaY * unit;
      if (e.shiftKey && !dy) {
        dy = dx;
        dx = 0;
      } // some browsers turn the wheel sideways with Shift
      // A mouse wheel moves in whole steps, one way at a time; two fingers on a trackpad give small ones, which slide.
      const steps = e.deltaMode !== 0 || (!dx && Number.isInteger(dy) && Math.abs(dy) >= 80),
        k = Math.exp(-dy * (e.ctrlKey || e.metaKey ? 0.01 : 0.0015));
      if (s && s.kind === 'view' && hands.live(s)) {
        if (e.ctrlKey || steps) hands.orbit.zoom(s, k);
        else hands.orbit.one(s, 'slide', -dx, -dy);
        hands.orbit.later(s);
        return;
      }
      if (s && hands.canWindow(s) && (e.shiftKey || (hands.live(s) && app.session.get().mode === 'window'))) {
        hands.window.wheel(s, p, k);
        return;
      }
      hands.moving();
      if (e.ctrlKey || e.metaKey || steps) board().zoomBy(k, p);
      else {
        const c = board().camera();
        board().look({ zoom: c.zoom, x: c.x + dx / c.zoom, y: c.y + dy / c.zoom });
      }
    }

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', (e) => {
      if (now && now.id === e.pointerId && now.kind !== 'tool') up(e);
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', wheel, { passive: false });
    for (const name of ['touchstart', 'touchmove'])
      el.addEventListener(
        name,
        (e) => {
          if (e.target.tagName === 'CANVAS') e.preventDefault();
        },
        { passive: false },
      ); // no magnifier, no scrolling, on an iPad
    for (const name of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(name, (e) => e.preventDefault(), { passive: false });
    const typing = (e) => /^(input|textarea|select|button)$/i.test(e.target.tagName || '') || e.target.isContentEditable;
    root.addEventListener('keydown', (e) => {
      if (e.key === ' ' && !typing(e)) {
        space = true;
        el.style.cursor = 'grab';
        e.preventDefault();
      }
    });
    root.addEventListener('keyup', (e) => {
      if (e.key === ' ') space = false;
    });
    root.addEventListener('blur', () => {
      space = false;
    });
    app.session.on('change', ({ now: a, was: b }) => {
      if (a.tool !== b.tool) {
        kept = null;
        if (now && now.kind === 'tool') stop(true);
      }
    });
    return { busy: () => !!now, drawing: () => !!now && now.kind === 'tool', kind: () => (now ? now.kind : null), stop: () => stop(true) };
  };
})(window);
