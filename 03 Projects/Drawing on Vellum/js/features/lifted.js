/* Drawing on Vellum: a stack with its sheets lifted apart, to see what is in it, go to one, and change the order by
   dragging one up or down. V.lifted.open(app, { ids: lowest first, name, box, reorder(ids) }). Where each layer lies is
   worked out in core/stacks.js. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), S = V.sheets, TIME = 420;
  let now = null;                                    // { app, el, canvas, layers, t0, drag, o, frame }

  // Each sheet as a picture of its own, all in one window, so that they line up.
  function picture(app, s, box, win, dpr) {
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    c.width = Math.round(box.w * dpr); c.height = Math.round(box.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    app.board.paintSheet(ctx, Object.assign({}, s, { opacity: undefined }), { x: 0, y: 0, w: box.w, h: box.h },
      { win: s.kind === 'view' || s.set ? s.window : win, level: 'live' });
    return c;
  }
  function place() {
    const { app, layers, box, drag } = now, t = now.still ? 1 : Math.min(1, (performance.now() - now.t0) / TIME);
    return { t, m: V.stacks.lifted({ n: layers.length, t, box, view: { w: app.board.el.clientWidth, h: app.board.el.clientHeight - 60 },
      drag: drag && { i: drag.i, dy: drag.dy } }) };
  }
  function paint() {
    if (!now) return;
    const { canvas, layers, box, dpr, drag } = now, c = canvas.getContext('2d'), { t, m } = place();
    now.m = m; now.frame = 0;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = `rgba(223, 233, 224, ${0.94 * t})`; c.fillRect(0, 0, canvas.width, canvas.height);
    layers.forEach((q, i) => {
      c.save();
      c.translate(m.mx, m.at(i)); c.scale(m.k, m.k * m.q); c.rotate(m.a); c.translate(-m.cx, -m.cy);
      c.globalAlpha = i ? 0.86 : 1; c.shadowColor = `rgba(45, 42, 38, ${0.3 * t})`; c.shadowBlur = 14 * dpr; c.shadowOffsetY = 6 * dpr;
      c.drawImage(q.canvas, box.x, box.y, box.w, box.h);
      c.shadowColor = 'transparent'; c.globalAlpha = 1; c.lineWidth = drag && drag.i === i ? 4 : 1.5; c.strokeStyle = drag && drag.i === i ? '#2456c7' : '#2d2a26';
      c.strokeRect(box.x, box.y, box.w, box.h);
      c.restore();
      const [x, y] = m.out(i, box.x, box.y + box.h);
      q.button.style.transform = `translate(${Math.max(8, x - 20)}px, ${y - 22}px)`; q.button.style.opacity = t;
    });
    if (t < 1) again();
  }
  const again = () => { if (now && !now.frame) now.frame = root.requestAnimationFrame(paint); };
  const hit = (x, y) => { for (let i = now.layers.length - 1; i >= 0; i--) { const { box, m } = now, [u, v] = m.into(i, x, y);
    if (u >= box.x && u <= box.x + box.w && v >= box.y && v <= box.y + box.h) return i; } return -1; };
  // Where the dragged one now lies among the others, lowest first.
  function orderNow() {
    const { layers, m, drag } = now, all = layers.map((q, i) => ({ q, y: m.at(i) + (i === drag.i ? -Math.sign(drag.dy) * 0.5 : 0) }));
    return all.sort((a, b) => b.y - a.y).map((k) => k.q);
  }
  function hands(el) {
    const at = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.tray') || !now.m || now.drag) return;
      const button = e.target.closest('button'), [x, y] = at(e), i = button ? now.layers.findIndex((q) => q.button === button) : hit(x, y);
      if (i < 0) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      now.drag = { i, y, dy: 0, id: e.pointerId };
    });
    el.addEventListener('pointermove', (e) => { const d = now && now.drag; if (d && d.id === e.pointerId && !now.app.ui.phone()) { d.dy = at(e)[1] - d.y; again(); } });
    const end = (e) => {
      const d = now && now.drag;
      if (!d || d.id !== e.pointerId) return;
      if (e.type === 'pointerup' && Math.abs(d.dy) < 6) { now.drag = null; choose(d.i); return; }
      const list = e.type === 'pointerup' ? orderNow() : now.layers, moved = list.some((q, i) => q !== now.layers[i]);
      now.drag = null; now.layers = list;
      if (moved) now.o.reorder(list.map((q) => q.id));
      again();
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
    el.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  }
  function choose(i) { const { o, layers } = now, { id } = layers[i]; close(); o.go(id); }
  function close() {
    if (!now) return;
    root.cancelAnimationFrame(now.frame);
    now.el.remove(); now = null;
  }
  function open(app, o) {
    close();
    const list = o.ids.map((id) => app.doc.sheet(id)).filter((s) => s && !s.deleted), drawn = list.filter((s) => s.window && s.kind !== 'view' && !s.set), h = app.ui.el,
      { box } = o;
    if (!list.length) return;
    const same = drawn.every((s) => S.kindOf(s).view === S.kindOf(drawn[0]).view), all = drawn.length ? S.cover(drawn.map((s) => s.window), box.w / box.h) : null,
      dpr = Math.min(root.devicePixelRatio || 1, 2);
    const canvas = h('canvas', { 'aria-hidden': 'true' }), el = h('section', { class: 'lifted', tabindex: '-1', 'aria-label': `${o.name}, lifted apart` }, canvas);
    now = { app, el, canvas, box, dpr, o, t0: performance.now(), still: root.matchMedia('(prefers-reduced-motion: reduce)').matches, drag: null, frame: 0,
      layers: list.map((s) => ({ id: s.id,
      canvas: picture(app, s, box, same && all ? all : S.shape(s.window || { u0: 0, v0: 0, w: s.w, h: s.h }, box.w / box.h), dpr),
      button: h('button', { class: 'layer', 'data-sheet': s.id, click: (e) => { if (!e.detail) choose(now.layers.findIndex((q) => q.id === s.id)); } },
        h('b', null, s.number || ''), ` ${s.name || (s.number ? '' : S.kindOf(s).name)}`) })) };
    canvas.width = Math.round(app.board.el.clientWidth * dpr); canvas.height = Math.round(app.board.el.clientHeight * dpr);
    el.append(...now.layers.map((q) => q.button).reverse(),
      h('div', { class: 'tray' }, h('b', null, o.name), h('span', null, app.ui.phone() ? 'Tap one to go to it.' : 'Tap one to go to it. Drag one up or down to change the order.'),
      h('button', { class: 'btn main', click: close }, 'Done')));
    hands(el);
    app.board.el.append(el); el.focus({ preventScroll: true });
    paint();
  }
  V.lifted = { open, close, showing: () => (now ? now.layers.map((q) => q.id) : null) };
  V.feature({ id: 'lifted', start(app) { root.addEventListener('resize', close); app.doc.on('open', close);
    app.doc.on('change', (e) => { if (now && e.source !== 'local') close(); }); } });
})(window);
