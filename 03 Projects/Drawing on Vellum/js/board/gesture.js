/* Drawing on Vellum: the one object a tool is handed for a gesture (tools/tool.js says what is in it), and which sheet the
   gesture is on. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.createGestures = function (app) {
    const board = () => app.board;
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
    return { ground, follow, gesture };
  };
})(window);
