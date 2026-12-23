/* Drawing on Vellum: sheets as things with two sides and a thickness. Flip a sheet over to shade its back (js/marks.js
   keeps the shading; the lines are never touched), or lift a stack so its layers stand apart and can be told from each
   other. This file reads the page through `geo`, the few functions app.js hands over. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const $ = (s) => document.querySelector(s);
  const FLIP = 420, RISE = 420, ANGLE = -0.62, SQUASH = 0.5, START = 0.85;
  const still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => !!(still && still.matches);
  const soft = (t) => t * t * (3 - 2 * t);

  // geo: { inUse, sheet(id), stack(s), canFlip(s), loaded(list), size, boardTop, title(s), paintBody, screenRect, toInches, touch, draw, uid, toast }
  V.createLayers = function (geo) {
    let flipped = null, colour = 'graphite', mark = null, raised = null, last = 0;      // flipped: { id, t, want }; raised: { id, t, want }
    const shades = $('#shades'), by = $('#liftBy');
    shades.replaceChildren(...Object.entries(V.marks.COLOURS).map(([id, [name, rgb]]) => {
      const b = document.createElement('button');
      Object.assign(b, { type: 'button', title: name });
      b.dataset.shade = id; b.setAttribute('aria-label', name); b.style.setProperty('--shade', rgb);
      b.addEventListener('click', () => { colour = id; bars(); });
      return b;
    }));
    const wake = () => { last = performance.now(); geo.draw(); };
    const base = (s) => geo.stack(s)[0].id;

    // ---------- turning over ---------------------------------------------------------
    function flip(s, on) {
      if (!s) return;
      const now = !!(flipped && flipped.id === s.id && flipped.want), to = on === undefined ? !now : on;
      if (to === now) return;
      if (to && !geo.canFlip(s)) { geo.toast('Choose a drawing to flip over.'); return; }
      if (to && !geo.loaded([s])) return;
      if (to && raised) raised = null;
      flipped = { id: s.id, t: flipped && flipped.id === s.id ? flipped.t : to ? 0 : 1, want: to ? 1 : 0 };
      wake();
    }
    const backUp = (s) => !!(s && flipped && flipped.id === s.id && flipped.want);      // the back is towards you: strokes shade it
    // How the sheet is seen at this moment: { back, sx }, sx being how wide it looks while it turns. Null: as usual.
    function turnOf(s) {
      if (!flipped || flipped.id !== s.id) return null;
      const a = soft(flipped.t);
      return { back: a >= 0.5, sx: Math.max(0.02, Math.abs(Math.cos(a * Math.PI))) };
    }

    // ---------- shading the back ----------------------------------------------------------
    const pointOf = (s, x, y) => { const r = geo.screenRect(s); return { r, p: V.marks.mirror(s.win, geo.toInches(s, r, x, y)) }; };
    function rub(s, x, y) { const { r, p } = pointOf(s, x, y); if (V.marks.rubBack(s, p, 16 * s.win.w / r.body.w)) { geo.touch(s); geo.draw(); } }
    function down(s, x, y, rubbing) {
      mark = { s, rubbing };
      if (rubbing) { rub(s, x, y); return; }
      const { r, p } = pointOf(s, x, y), per = s.win.w / r.body.w, w = Math.min(Math.max(24 * per, s.win.w * 0.008), s.win.w * 0.09);      // about a fingertip wide on the screen
      mark.ink = { id: geo.uid('bk'), c: colour, w: Math.round(w * 1000) / 1000, pts: [p, [p[0] + per, p[1]]] };
      V.marks.shade(s, mark.ink); geo.draw();
    }
    function move(x, y) {
      const { s, rubbing, ink } = mark;
      if (rubbing) { rub(s, x, y); return; }
      ink.pts.push(pointOf(s, x, y).p); geo.draw();
    }
    function up(drop) {
      if (!mark) return;
      const { s, rubbing, ink } = mark;
      mark = null;
      if (rubbing) return;
      if (drop) s.rect = Object.assign({}, s.rect, { back: V.marks.back(s).filter((b) => b.id !== ink.id) }); else V.marks.shade(s, V.marks.settled(ink, s.win));
      geo.touch(s); geo.draw();
    }
    function undo(s) {
      const b = V.marks.back(s);
      if (b.length) { s.rect = Object.assign({}, s.rect, { back: b.slice(0, -1) }); geo.touch(s); geo.draw(); }
    }

    // ---------- lifting a stack ---------------------------------------------------------------
    function lift(s) {
      if (!s) return;
      if (raised && raised.want) { flat(); return; }
      if (geo.stack(s).length < 2) { geo.toast('There is only one sheet here. Lay another over it first.'); return; }
      flipped = null;
      raised = { id: base(s), t: raised ? raised.t : 0, want: START };
      by.value = String(START * 100);
      wake();
    }
    function flat() { if (raised) { raised.want = 0; if (calm()) raised = null; wake(); } }
    // Where every layer is, as a drawing of the stack seen from a corner. box: the sheet's body on the screen.
    function plan(all, box) {
      const t = soft(raised.t), a = ANGLE * t, q = 1 - SQUASH * t, cos = Math.cos(a), sin = Math.sin(a), n = all.length;
      const wide = box.w * cos + box.h * Math.abs(sin), full = (box.w * Math.abs(sin) + box.h * cos) * q, each = Math.min(0.62, 1.8 / n), view = geo.size(), room = Math.max(160, view.h - 230);      // clear of the bars above and below
      const k = 1 - t + t * Math.min(1, box.w / wide, view.w * 0.96 / wide, room / (full * (1 + each * (n - 1)))), tall = full * k, gap = t * tall * each;
      const cx0 = box.x + box.w / 2, cy0 = box.y + box.h / 2, half = (tall + gap * (n - 1)) / 2, keep = (now, lo, hi) => now + t * ((lo > hi ? (lo + hi) / 2 : Math.min(Math.max(now, lo), hi)) - now);
      const cx = cx0, cy = cy0, mx = keep(cx0, wide * k / 2 + 6, view.w - wide * k / 2 - 6), my = keep(cy0, 110 + half, view.h - 110 - half);      // brought into sight
      const at = (i) => my + ((n - 1) / 2 - i) * gap;
      return {
        gap, k, q, a,
        enter: (c, i) => { c.translate(mx, at(i)); c.scale(k, k * q); c.rotate(a); c.translate(-cx, -cy); },
        out: (i, x, y) => { const dx = x - cx, dy = y - cy; return [mx + (dx * cos - dy * sin) * k, at(i) + (dx * sin + dy * cos) * k * q]; },
        into: (i, x, y) => { const u = (x - mx) / k, v = (y - at(i)) / (k * q); return [cx + u * cos + v * sin, cy - u * sin + v * cos]; },
      };
    }
    const boxOf = (all) => geo.screenRect(all[0]).body;
    function paint(c) {
      const all = stackUp();
      if (!all) return;
      const box = boxOf(all), P = plan(all, box), corners = [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]], on = geo.inUse(), t = raised.t;
      all.forEach((s, i) => {
        for (let j = 3; j > 0; j--) {                // its shadow on what lies below
          c.save(); P.enter(c, Math.max(0, i - 1)); c.fillStyle = `rgba(25,22,14,${i ? 0.055 : 0.1})`;
          const o = j * 7 * t + 3; c.fillRect(box.x - o + 10 * t, box.y - o + 14 * t, box.w + 2 * o, box.h + 2 * o); c.restore();
        }
        if (i) { c.strokeStyle = 'rgba(60,45,25,.55)'; c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); for (const [x, y] of corners) { const a = P.out(i - 1, x, y), b = P.out(i, x, y); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } c.stroke(); c.setLineDash([]); }
        c.save(); P.enter(c, i); geo.paintBody(c, s, box, 'live');
        if (s.kind !== 'view') V.look.rim(c, s, box, on && on.id === s.id ? '#e0962e' : 'rgba(60,50,30,.7)', on && on.id === s.id ? 4 : 1.2, geo.revision()); else { c.strokeStyle = '#2d2a26'; c.lineWidth = 1.2; c.strokeRect(box.x, box.y, box.w, box.h); }
        c.restore();
      });
      if (t < 0.35) return;
      const tf = Math.max(0.6, (box.w / all[0].win.w) / V.designK * P.k);      // the names grow and shrink with the sheets as they are zoomed and lifted
      c.save(); c.globalAlpha = Math.min(1, (t - 0.35) * 4); c.font = `600 ${14 * tf}px system-ui, sans-serif`; c.textBaseline = 'middle';
      all.forEach((s, i) => {                        // names at the left corner of each
        const [x, y] = P.out(i, box.x, box.y), says = geo.title(s), w = c.measureText(says).width + 18 * tf, left = Math.max(6, x - 10 * tf);
        c.fillStyle = on && on.id === s.id ? '#ffe3a8' : '#fffdf7'; c.strokeStyle = '#2d2a26'; c.lineWidth = Math.max(0.6, 1.5 * tf); c.beginPath(); c.roundRect(left, y - 38 * tf, w, 26 * tf, 8 * tf); c.fill(); c.stroke(); c.fillStyle = '#2d2a26'; c.fillText(says, left + 9 * tf, y - 25 * tf);
      });
      c.restore(); c.textBaseline = 'alphabetic';
    }
    const stackUp = () => { const b = raised && geo.sheet(raised.id); const all = b ? geo.stack(b) : []; return all.length > 1 ? all : null; };
    const inStack = (s) => { const all = stackUp(); return !!all && all.includes(s); };
    // The layer under a finger, the top one first.
    function layerAt(x, y) {
      const all = stackUp();
      if (!all) return null;
      const box = boxOf(all), P = plan(all, box);
      for (let i = all.length - 1; i >= 0; i--) { const [a, b] = P.into(i, x, y); if (a >= box.x && a <= box.x + box.w && b >= box.y && b <= box.y + box.h) return all[i]; }
      return null;
    }

    // ---------- each time the board is painted ----------------------------------------------------
    function step() {
      const now = performance.now(), dt = Math.min(60, now - last), on = geo.inUse();
      last = now;
      if (flipped) {
        const s = geo.sheet(flipped.id);
        if (!s || !on || on.id !== flipped.id || s.rect.folded || s.partial || !geo.canFlip(s)) { up(); flipped = null; } else if (flipped.t !== flipped.want) {
          flipped.t = calm() ? flipped.want : flipped.want ? Math.min(1, flipped.t + dt / FLIP) : Math.max(0, flipped.t - dt / FLIP);
          if (flipped.t !== flipped.want) geo.draw(); else if (!flipped.want) flipped = null;
        }
      }
      if (raised) {
        const all = stackUp();
        if (!all || all[0].rect.folded || !on || !all.includes(on)) raised = null; else if (raised.t !== raised.want) {
          const d = dt / RISE;
          raised.t = calm() || Math.abs(raised.want - raised.t) <= d ? raised.want : raised.t + Math.sign(raised.want - raised.t) * d;
          if (raised.t !== raised.want) geo.draw(); else if (!raised.want) raised = null;
        }
      }
      bars();
    }
    function bars() {
      $('#flipBar').hidden = !(flipped && flipped.want);
      $('#liftBar').hidden = !(raised && raised.want);
      for (const b of shades.children) { const now = String(b.dataset.shade === colour); if (b.getAttribute('aria-pressed') !== now) b.setAttribute('aria-pressed', now); }
    }
    $('#flipDone').addEventListener('click', () => { if (flipped) flip(geo.sheet(flipped.id), false); });
    $('#liftDone').addEventListener('click', flat);
    by.addEventListener('input', () => { if (raised) { raised.want = raised.t = Math.max(0.02, by.value / 100); wake(); } });

    return {
      flip, backUp, turnOf, down, move, up, undo, shading: () => !!mark, colour: (id) => { if (id) { colour = id; bars(); } return colour; },
      lift, flat, raised: () => !!raised, inStack, layerAt, paint, step,
      busy: () => !!((flipped && flipped.t !== flipped.want) || (raised && raised.t !== raised.want)),
      any: () => !!(flipped || raised), reset() { up(); flipped = raised = null; bars(); },
    };
  };
})(window);
