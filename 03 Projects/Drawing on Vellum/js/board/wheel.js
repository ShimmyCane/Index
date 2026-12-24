/* Drawing on Vellum: the mouse wheel and two fingers on a trackpad. A wheel zooms about the pointer, two fingers slide,
   Ctrl or a pinch zooms. Over the 3-D view in use they turn to the model; with Shift, to the drawing in its frame. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // at(event) -> [x, y] on the board. Gives the listener.
  V.createWheel = function (app, hands, at) {
    const board = () => app.board;
    return function wheel(e) {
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
    };
  };
})(window);
