/* Drawing on Vellum: how a 3-D view is looked at, { theta, phi, radius, pan: [x, y, z] }, and how fingers turn it. The
   scene has y up: model [x, y, z] is scene [x, z, -y]. Pure (tests/test_board.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('../core/views.js');
  const FOV = 35,
    START = { theta: -0.75, phi: 1.12 },
    clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  // The angles worth a name: [id, name, theta, phi].
  const ANGLES = [
    ['corner', 'The front corner', START.theta, START.phi],
    ['front', 'The front', 0, Math.PI / 2],
    ['side', 'The side', Math.PI / 2, Math.PI / 2],
    ['back', 'The back', Math.PI, Math.PI / 2],
    ['behind', 'The back corner', Math.PI + START.theta, START.phi],
    ['top', 'Above', 0, 0.02],
  ];
  // The middle of the parts in the scene, and how large they are.
  function middle(parts) {
    const b = V.bounds(parts);
    if (!b) return { at: [0, 8, 0], span: 30 };
    return {
      at: [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2, -(b.min[1] + b.max[1]) / 2],
      span: Math.max(...b.max.map((n, i) => n - b.min[i])),
    };
  }
  // Every field filled in. With no distance of its own, a view stands back far enough to see it all.
  function whole(camera, span) {
    const c = Object.assign({ pan: [0, 0, 0] }, START, camera);
    return { theta: c.theta, phi: clamp(c.phi, 0.02, 3), radius: clamp(c.radius || span * 2.25, 2, 40000), pan: c.pan || [0, 0, 0] };
  }
  const turn = (c, dx, dy) => Object.assign({}, c, { theta: c.theta - dx * 0.008, phi: clamp(c.phi - dy * 0.008, 0.02, 3) });
  const zoom = (c, k) => Object.assign({}, c, { radius: clamp(c.radius / k, 2, 40000) });
  // Slide by pixels of a view `high` pixels high: what is under the finger stays under it.
  function slide(c, dx, dy, high) {
    const k = (2 * c.radius * Math.tan((FOV * Math.PI) / 360)) / (high || 1),
      st = Math.sin(c.theta),
      ct = Math.cos(c.theta),
      sp = Math.sin(c.phi),
      cp = Math.cos(c.phi);
    const right = [ct, 0, -st],
      up = [-st * cp, sp, -ct * cp];
    return Object.assign({}, c, { pan: c.pan.map((n, i) => n - right[i] * dx * k + up[i] * dy * k) });
  }
  const eye = (c, at) => [
    at[0] + c.pan[0] + c.radius * Math.sin(c.phi) * Math.sin(c.theta),
    at[1] + c.pan[1] + c.radius * Math.cos(c.phi),
    at[2] + c.pan[2] + c.radius * Math.sin(c.phi) * Math.cos(c.theta),
  ];
  const kept = (c) => {
    const r = (n) => Math.round(n * 1e4) / 1e4;
    return { theta: r(c.theta), phi: r(c.phi), radius: r(c.radius), pan: c.pan.map(r) };
  };

  V.orbit = { FOV, START, ANGLES, middle, whole, turn, zoom, slide, eye, kept };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
