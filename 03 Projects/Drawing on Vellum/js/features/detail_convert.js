/* Drawing on Vellum: a detail from the sketch library as items of our own, at its true size. In the library, places are in
   real inches and the size of words is in inches on paper, so words grow with the scale the detail was drawn for.
   Pure (tests/test_keys.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TEXT = 3 / 32;
  const KEYED = {
    wood: 'wood1',
    wood2: 'wood1',
    insulation: 'loose',
    screen: 'grout',
    'brick-classic': 'brickface',
    'stone-classic': 'stone',
    'concrete-classic': 'concrete',
    'steel-classic': 'steelcut',
  };
  const ok = (n) => typeof n === 'number' && Number.isFinite(n),
    pt = (p) => Array.isArray(p) && ok(p[0]) && ok(p[1]);
  const points = (l) => (Array.isArray(l) ? l.filter(pt) : []),
    two = (p) => [p[0], p[1]];

  // Real inches for one inch on paper: 3" = 1'-0" is 4. 1 when the scale is not one.
  function factorOf(scale) {
    if (ok(scale)) return scale > 0 ? scale : 1;
    const m = /^([\d\s/.]+?)\s*"\s*=\s*1\s*'/.exec(String(scale || '').trim());
    if (!m) return 1;
    const n = m[1]
      .trim()
      .split(/\s+/)
      .reduce((sum, t) => {
        const f = /^(\d+)\/(\d+)$/.exec(t);
        return sum + (f ? f[1] / f[2] : Number(t));
      }, 0);
    return ok(n) && n > 0 ? 12 / n : 1;
  }
  function colour(it) {
    const k = it.c !== undefined && it.c !== null ? it.c : it.pen;
    if (/^#[0-9a-f]{6}$/i.test(k || '')) return k.toLowerCase();
    return k === 'yellow' ? '#a87f00' : V.items.COLORS[k] ? k : 'black';
  }
  const weight = (it) => (/^w[1-4]$/.test(it.weight || '') ? it.weight : 'w2');

  const FROM = {
    stroke: (it) => (points(it.pts).length ? [{ kind: 'ink', pts: points(it.pts).map((p) => [p[0], p[1], ok(p[2]) ? p[2] : 0.5]) }] : []),
    line(it) {
      const p = points(it.pts).map(two);
      return p.length === 2 ? [{ kind: 'line', a: p[0], b: p[1] }] : p.length > 2 ? [{ kind: 'poly', pts: p, closed: !!it.closed || undefined }] : [];
    },
    rect: (it) =>
      ok(it.x) && ok(it.y) && it.w && it.h ? [{ kind: 'rect', at: [Math.min(it.x, it.x + it.w), Math.min(it.y, it.y + it.h)], w: Math.abs(it.w), h: Math.abs(it.h) }] : [],
    note(it, f) {
      if (!pt(it.at) || !it.text) return [];
      const all = Array.isArray(it.leaders) ? it.leaders : pt(it.tip) ? [{ tip: it.tip }] : [],
        width = it.width > 0 ? it.width : 2 * f;
      const leads = all.filter((l) => l && pt(l.tip)).map((l) => [two(l.tip)].concat(points(l.bends).map(two)));
      const right = leads.length && leads.every((l) => l[0][0] >= it.at[0] + width / 2),
        align = { center: 'middle', right: 'end', left: 'start' }[it.justify] || (right ? 'end' : 'start');
      const own = { kind: 'text', at: two(it.at), text: String(it.text), h: (it.size > 0 ? it.size : TEXT) * f, width, align, leader: leads[0] };
      return [own].concat(leads.slice(1).map((l) => ({ kind: 'poly', pts: l.concat([two(it.at)]) }))); // a second arrow is a line of its own
    },
    dim(it, f) {
      if (!pt(it.p1) || !pt(it.p2) || !pt(it.at) || (it.mode === 'angular' && !pt(it.vertex))) return [];
      const mode = ['ortho', 'angular'].includes(it.mode) ? it.mode : 'aligned';
      return [
        {
          kind: 'dim',
          mode,
          orient: it.orient,
          a: two(it.p1),
          b: two(it.p2),
          at: two(it.at),
          vertex: it.vertex && two(it.vertex),
          h: (it.size > 0 ? it.size : TEXT) * f,
          text: it.text || undefined,
        },
      ];
    },
    hatch(it, f) {
      const pts = points(it.pts).map(two),
        key = it.pattern || it.hatch || it.material,
        pattern = KEYED[key] || key,
        h = TEXT * f;
      if (pts.length < 3 || !pattern || pattern === 'none') return [];
      return [{ kind: 'hatch', pts, pattern, spacing: (V.hatches && V.hatches.spacingFor(pattern, h, pts)) || undefined, bare: it.outline ? undefined : true }];
    },
  };
  // row: { items, scale }. Gives { items, left, factor }: ready but for id, sheet and z; left: how many could not be brought.
  function convert(row) {
    let list = row && row.items;
    if (typeof list === 'string') {
      try {
        list = JSON.parse(list);
      } catch (e) {
        list = [];
      }
    } // not readable: nothing in it
    const f = factorOf(row && row.scale),
      items = [];
    let left = 0;
    for (const it of Array.isArray(list) ? list : []) {
      const made = it && FROM[it.kind] ? FROM[it.kind](it, f) : [];
      if (!made.length) left++;
      for (const m of made) items.push(Object.fromEntries(Object.entries(Object.assign({ color: colour(it), weight: weight(it) }, m)).filter(([, v]) => v !== undefined)));
    }
    return { items, left, factor: f };
  }
  V.details = { convert, factorOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
