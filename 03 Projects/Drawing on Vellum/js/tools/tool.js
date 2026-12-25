/* Drawing on Vellum: what the board hands to a tool. One gesture is one object from the first touch to the last.

   A tool may have: down(g), move(g), up(g), cancel(g), tap(g), hover(g), key(app, event), start(app), stop(app),
   options(app), and: on ('drawing', 'any' or 'table'; default 'drawing'), snap (true: g.p is snapped), group, keys,
   many (true: several touches make one shape, as a polyline does; the tool ends it itself).

   g.app, g.sheet    the page, and the sheet the gesture began on (null on the table)
   g.p               [u, v, pressure] now, in the sheet's inches, snapped if the tool asks for it
   g.raw             the same, not snapped
   g.first           g.p at the start
   g.at, g.from      [x, y] on the screen, now and at the start
   g.px              inches on one screen pixel
   g.pen             true for a Pencil or stylus; g.shift, g.alt, g.time (ms)
   g.points          every [u, v, pressure] so far, with the ones between two frames (coalesced)
   g.moved           true once it has gone further than a tap may
   g.data            the tool's own scratch                                                                          */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.gesture = (app, sheet, o) => Object.assign({ app, sheet, points: [], moved: false, data: {} }, o);
})(typeof window !== 'undefined' ? window : globalThis);
