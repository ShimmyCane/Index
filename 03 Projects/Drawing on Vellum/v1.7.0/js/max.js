/* Drawing on Vellum: one sheet, or one stack of trace paper, filling the screen. This is only the arithmetic, so
   Node can test it; js/app.js does the painting. The board view is put by on the way in and handed back on the way out. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TOP = 64, BOTTOM = 74, SIDE = 4;      // screen pixels kept for the Close bar and the drawing tools
  const NEAR = 24, FAR = 0.5;                 // how much closer, or further, than "the whole sheet"
  const BUTTON = 48, FOLD = 44;               // the maximize button, and the fold control it sits beside

  // The view that shows the whole body of a sheet (not its title) as large as the screen allows.
  function fit(rect, size, bottom = BOTTOM) {      // bottom: how much the drawing tools take, when they need two rows
    const { BAR } = V.board, { w: W, h: H } = V.board.dims({ rect });
    const room = { w: size.w - SIDE * 2, h: size.h - TOP - bottom };
    const z = Math.max(Math.min(room.w / W, room.h / H), 0.05);
    return { z, x: rect.x - (size.w / z - W) / 2, y: rect.y + BAR - (TOP + (room.h - H * z) / 2) / z };
  }
  const clamp = (z, fitted) => Math.min(Math.max(z, fitted * FAR), fitted * NEAR);
  // The earlier view again. Only if the screen changed meanwhile (turned round) does the middle need keeping.
  const back = (view, was, now) => ({ z: view.z, x: view.x + (was.w - now.w) / 2 / view.z, y: view.y + (was.h - now.h) / 2 / view.z });
  // Where the ⤢ button goes: the upper right of the sheet, left of the fold control, and never off the board.
  // r is the sheet on screen (see screenRect). Null when the sheet is too small for it, or is not on the screen.
  function spot(r, size) {
    if (r.folded || r.w < 160 || r.x >= size.w || r.y >= size.h || r.x + r.w <= 0 || r.y + r.bar + r.h <= 0) return null;
    const keep = (n, most) => Math.min(Math.max(n, 4), most - BUTTON - 4);
    return [keep(r.x + r.w - FOLD - BUTTON - 2, size.w), keep(r.y + r.bar - BUTTON, size.h)];
  }

  V.max = { TOP, BOTTOM, NEAR, FAR, BUTTON, FOLD, fit, clamp, back, spot };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
