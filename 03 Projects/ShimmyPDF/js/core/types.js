/* A markup type says how a markup looks, as primitives that both the screen and the PDF writer draw:
     { k:'path', d, stroke, width, dash:[on,off], fill, opacity }      d uses M L C Z only
     { k:'text', x, y, text, size, color, anchor:'start'|'middle'|'end', rotate (degrees), bold }   y is the baseline
     { k:'image', x, y, w, h, href (data URL), opacity }
   A markup is { id, type, page, pts:[[x,y]...], style, text, author, at, status, group, tier, z, data }.
   Everything that positions a markup is in pts, so move, scale, rotate, stretch and paste work for every type. */
(function () {
  'use strict';
  const registry = {};
  const DEFAULTS = { stroke: '#c02626', width: 1.5, fill: 'none', dash: null, opacity: 1, size: 11, color: '#1d1d1d' };
  SP.types = {
    register(name, def) { registry[name] = Object.assign({ label: name, name }, def); },
    get: (name) => registry[name] || null,
    all: () => Object.values(registry),
    // Named style classes (the CSS-like part) live in meta:classes; the markup's own style wins over its class.
    style(m) { const classes = SP.store.get('meta:classes') || {}; return Object.assign({}, DEFAULTS, (registry[m.type] || {}).style, classes[(m.style || {}).cls], m.style); },
    prims(m) {
      const t = registry[m.type], s = SP.types.style(m);
      if (!t) return [{ k: 'path', d: SP.geom.line(m.pts, true), stroke: '#888888', width: 1, dash: [3, 3], fill: 'none' }];
      return t.prims(m, s);
    },
    bbox: (m) => SP.geom.bbox(m.pts),
    transform: (m, matrix) => Object.assign({}, m, { pts: m.pts.map((p) => SP.geom.apply(matrix, p)) }),
  };
})();
