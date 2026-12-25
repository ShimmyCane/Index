/* Drawing on Vellum: the erasing shield, a thin steel plate laid on the drawing. It has openings; while it is down,
   the eraser rubs out only what shows through them. Drag the metal to move it, ↻ turns it, ◢ sizes it, ✕ takes it
   off. It is a tool lying on the paper, not part of the drawing, so it is not saved. The shapes are pure
   (tests/test_shield.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // The plate in its own units, 100 across and centred on 0,0. The openings: a long slot, a square, a round one, an
  // upright slot and a short one.
  const W = 100, H = 62, HANDLE = 24;
  const HOLES = [{ x: -40, y: -23, w: 70, h: 8 }, { x: -40, y: -6, w: 17, h: 17 }, { cx: -6, cy: 6, r: 9 }, { x: 11, y: -7, w: 7, h: 30 }, { x: 26, y: 5, w: 16, h: 8 }];
  // Where it lies on a sheet: kept as shares of the sheet's width, so it stays put on the paper.
  const place = (lie, win) => ({ u: win.u0 + lie.fx * win.w, v: win.v0 + lie.fy * win.w, s: lie.fw * win.w / W, a: lie.a });
  const local = (at, p) => { const dx = p[0] - at.u, dy = p[1] - at.v, c = Math.cos(at.a), n = Math.sin(at.a); return [(dx * c + dy * n) / at.s, (dy * c - dx * n) / at.s]; };
  const out = (at, q) => { const c = Math.cos(at.a), n = Math.sin(at.a); return [at.u + (q[0] * c - q[1] * n) * at.s, at.v + (q[0] * n + q[1] * c) * at.s]; };
  const inHole = (at, p) => { const [x, y] = local(at, p); return HOLES.some((h) => (h.r ? Math.hypot(x - h.cx, y - h.cy) <= h.r : x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)); };
  const onPlate = (at, p) => { const [x, y] = local(at, p); return Math.abs(x) <= W / 2 && Math.abs(y) <= H / 2; };

  // geo: { sheet(id), inUse(), usable(s), screenRect(s), toInches(s, r, x, y), same(a, b) (one stack), at(x, y) (the sheet
  //        on top there), erasing() (the eraser is in hand), size() (the board's), toast(t), changed(), draw() }
  V.createShield = function (geo) {
    let lie = null, act = null, told = false;
    const sheet = () => { const s = lie && geo.sheet(lie.sheet); return s && geo.usable(s) ? s : null; };
    const view = (s) => { const r = geo.screenRect(s).body, k = r.w / s.win.w; return { k, P: (p) => [r.x + (p[0] - s.win.u0) * k, r.y + (p[1] - s.win.v0) * k], I: (x, y) => [s.win.u0 + (x - r.x) / k, s.win.v0 + (y - r.y) / k] }; };
    // The handles, on the screen.
    function handles(s) {
      const { P } = view(s), at = place(lie, s.win), top = P(out(at, [0, -H / 2])), mid = P([at.u, at.v]), d = Math.hypot(top[0] - mid[0], top[1] - mid[1]) || 1;
      return { turn: [top[0] + (top[0] - mid[0]) / d * 30, top[1] + (top[1] - mid[1]) / d * 30], top, size: P(out(at, [W / 2, H / 2])), off: P(out(at, [W / 2, -H / 2])), mid };
    }
    function remove() { if (!lie) return; lie = act = null; geo.changed(); geo.draw(); }
    // Picked from the chest: it goes down on the sheet in use, in the middle of what can be seen of it; picked again, it goes.
    function toggle() {
      const s = geo.inUse();
      if (lie && s && sheet() && geo.same(sheet(), s)) { remove(); geo.toast('The shield is put away.'); return; }
      if (!s || !geo.usable(s)) { geo.toast('Open a drawing first: the shield lies on a sheet.'); return; }
      const r = geo.screenRect(s).body, b = geo.size(), x = (Math.max(r.x, 0) + Math.min(r.x + r.w, b.w)) / 2, y = (Math.max(r.y, 0) + Math.min(r.y + r.h, b.h)) / 2;
      const p = geo.toInches(s, geo.screenRect(s), x, y), k = r.w / s.win.w, wide = Math.min(420, Math.max(220, Math.min(r.w, b.w) * 0.55));
      lie = { sheet: s.id, fx: (p[0] - s.win.u0) / s.win.w, fy: (p[1] - s.win.v0) / s.win.w, fw: wide / k / s.win.w, a: 0 };
      told = false;
      geo.changed();
      geo.toast('Drag the metal to move it, ↻ to turn it. Then Erase: only what shows through the openings goes. ✕ takes it off.');
      geo.draw();
    }
    // Returns true when the touch is the shield's own; through an opening it is the tool's.
    function down(e, x, y) {
      const s = sheet();
      if (!s) return false;
      const h = handles(s), on = (q) => Math.hypot(x - q[0], y - q[1]) <= HANDLE;
      if (on(h.off)) { remove(); return true; }
      const kind = on(h.turn) ? 'turn' : on(h.size) ? 'size' : '';
      const p = view(s).I(x, y), at = place(lie, s.win), top = geo.at(x, y);
      if (!kind && (!onPlate(at, p) || inHole(at, p) || (top && !geo.same(s, top)))) return false;
      if (!kind && e.pointerType === 'pen' && geo.erasing()) return false;      // the Pencil rubs right across the plate; a finger or mouse moves it
      act = { kind: kind || 'move', id: e.pointerId, p, x, y, was: Object.assign({}, lie) };
      return true;
    }
    function move(e, x, y) {
      const s = sheet();
      if (!act || e.pointerId !== act.id) return false;
      if (!s) { act = null; return true; }
      const { P, I } = view(s), was = act.was, at = place(was, s.win), mid = P([at.u, at.v]);
      if (act.kind === 'move') { const q = I(x, y); lie.fx = was.fx + (q[0] - act.p[0]) / s.win.w; lie.fy = was.fy + (q[1] - act.p[1]) / s.win.w; }
      else if (act.kind === 'turn') {
        const turned = was.a + Math.atan2(y - mid[1], x - mid[0]) - Math.atan2(act.y - mid[1], act.x - mid[0]), square = Math.round(turned / (Math.PI / 4)) * Math.PI / 4;
        lie.a = Math.abs(turned - square) < 0.07 ? square : turned;          // it settles at the square angles
      } else lie.fw = Math.min(3, Math.max(0.03, was.fw * Math.hypot(x - mid[0], y - mid[1]) / (Math.hypot(act.x - mid[0], act.y - mid[1]) || 1)));
      geo.draw();
      return true;
    }
    function up(e) { if (!act || (e && e.pointerId !== act.id)) return false; act = null; geo.draw(); return true; }
    // For the eraser on sheet s: null when no shield lies on that drawing; else what it lets through near p.
    function mask(s) {
      const on = sheet();
      if (!on || !geo.same(on, s)) return null;
      const at = place(lie, on.win);
      return { through: (q) => inHole(at, q), step: at.s * 2 };
    }
    // Rubbed with nothing to show for it: say why, once each time it is put down.
    function missed() { if (!told) { told = true; geo.toast('The shield is down: the eraser works only through its openings. ✕ takes it off.'); } }

    function paint(c) {
      const s = sheet();
      if (!s || s.rect.folded) return;
      const { k } = view(s), at = place(lie, s.win), h = handles(s), unit = at.s * k;
      c.save();
      c.translate(h.mid[0], h.mid[1]);
      c.rotate(at.a);
      c.scale(unit, unit);
      const shape = () => {
        c.beginPath();
        c.roundRect(-W / 2, -H / 2, W, H, 6);
        for (const q of HOLES) { if (q.r) { c.moveTo(q.cx + q.r, q.cy); c.arc(q.cx, q.cy, q.r, 0, 7); } else c.roundRect(q.x, q.y, q.w, q.h, 1.5); }
      };
      const g = c.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2);
      ['#e9eef0', '#b9c2c6', '#d5dcdf', '#9ea8ad'].forEach((col, i) => g.addColorStop(i / 3, col));
      shape();
      c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 7; c.shadowOffsetY = 3;
      c.globalAlpha = 0.93; c.fillStyle = g; c.fill('evenodd');
      c.shadowColor = 'transparent'; c.globalAlpha = 1;
      shape();
      c.strokeStyle = '#4f595e'; c.lineWidth = 1.4 / unit; c.stroke();
      c.restore();
      c.save();
      c.strokeStyle = '#2d2a26'; c.lineWidth = 2; c.font = '700 15px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.beginPath(); c.moveTo(h.top[0], h.top[1]); c.lineTo(h.turn[0], h.turn[1]); c.stroke();
      const knob = (q, text, round) => { c.fillStyle = '#fffdf7'; c.beginPath(); if (round) c.arc(q[0], q[1], 13, 0, 7); else c.roundRect(q[0] - 12, q[1] - 12, 24, 24, 4); c.fill(); c.stroke(); c.fillStyle = '#2d2a26'; c.fillText(text, q[0], q[1] + 1); };
      knob(h.turn, '↻', true); knob(h.size, '◢', false); knob(h.off, '✕', true);
      c.restore();
    }
    return { toggle, remove, down, move, up, mask, missed, paint, isDown: () => !!sheet(), lying: () => (sheet() ? Object.assign({}, lie) : null), handles: () => (sheet() ? handles(sheet()) : null), dragging: () => !!act };
  };
  V.shield = { W, H, HOLES, place, local, out, inHole, onPlate };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
