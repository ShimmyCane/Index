/* Drawing on Vellum: what a sheet is made of and how it has aged. Vellum, Mylar or trace: a tone, a little tooth, and
   with use a few creases, darker handled edges and small nicks (the same ones each time, from the sheet's own id).
   outline() and age() are pure (tests/test_board.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const PAPERS = {
    vellum: { name: 'Vellum', fill: [255, 253, 246], old: [241, 226, 190], tooth: 0.5, tear: 1, crease: 1, edge: 'rgba(96, 82, 56, .55)' },
    mylar: { name: 'Mylar', fill: [246, 250, 250], old: [228, 236, 234], tooth: 0, tear: 0.3, crease: 0, edge: 'rgba(70, 90, 100, .55)' },
    trace: { name: 'Trace', fill: [254, 246, 212], old: [243, 218, 150], tooth: 0.4, tear: 1.2, crease: 1.3, edge: 'rgba(128, 100, 40, .5)' },
  };
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi),
    mix = (a, b, t) => a + (b - a) * t;
  const of = (s) => PAPERS[s.paper] || PAPERS.vellum;
  const seedOf = (id) => {
    let h = 2166136261;
    for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return (h % 1000003) + 1;
  };
  const seeded = (s) => () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  // 0 when new, towards 0.9 with rubbing out and moving. In steps, so a kept picture is not made again for each touch.
  const age = (s) => {
    const w = s.wear || {};
    return Math.round(0.9 * (1 - Math.exp(-((w.rubbed || 0) * 0.02 + (w.moved || 0) * 0.015))) * 12) / 12;
  };
  // How strongly the paper and the ink show on a sheet that is seen through.
  const paperAlpha = (s) => (s.opacity === undefined ? 1 : clamp(s.opacity, 0.05, 1));
  const inkAlpha = (s) => (s.opacity === undefined || s.opacity >= 0.99 ? 1 : Math.min(1, paperAlpha(s) * 2 + 0.3));

  // The edge of a sheet w by h, clockwise from its upper left: straight, but for nicks that come with age. Never outside.
  function outline(w, h, old, seed) {
    const r = seeded(seed),
      pts = [[0, 0]],
      sides = [
        [w, 0, 0, 1, h],
        [w, h, -1, 0, w],
        [0, h, 0, -1, h],
      ];
    for (const [x, y, dx, dy, len] of sides) {
      pts.push([x, y]);
      const nicks = [];
      for (let i = 0; i < 4; i++) {
        const at = 0.08 + r() * 0.84,
          need = 0.2 + r() * 0.9,
          deep = 4 + r() * 14;
        if (old > need) nicks.push([at * len, deep * clamp((old - need) * 2, 0.3, 1)]);
      }
      nicks.sort((a, b) => a[0] - b[0]);
      for (const [d, deep] of nicks) {
        const at = (along, inwards) => [clamp(x + dx * along - dy * inwards, 0, w), clamp(y + dy * along + dx * inwards, 0, h)];
        pts.push(at(d - deep * 0.35, 0), at(d + deep * 0.1, deep), at(d + deep * 0.3, 0));
      }
    }
    return pts;
  }

  V.paper = { PAPERS, of, age, outline, seedOf, paperAlpha, inkAlpha };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = V;
    return;
  }

  const { tile } = V.paint;
  let fibres = null;
  const tooth = () =>
    fibres ||
    (fibres = ((made) => made.getContext('2d').createPattern(made, 'repeat'))(
      tile(360, 360, (c, w, h) => {
        const r = seeded(3);
        for (let i = 0; i < 900; i++) {
          c.strokeStyle = `rgba(${r() > 0.5 ? '120, 100, 60' : '255, 255, 250'}, ${0.04 + r() * 0.1})`;
          c.lineWidth = 0.4 + r() * 0.8;
          const x = r() * w,
            y = r() * h,
            a = r() * 7,
            l = 4 + r() * 14;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.6) * l * 1.6, y + Math.sin(a + 0.6) * l * 1.6);
          c.stroke();
        }
        for (let i = 0; i < 5000; i++) {
          c.fillStyle = `rgba(90, 75, 45, ${r() * 0.06})`;
          c.fillRect(r() * w, r() * h, 1, 1);
        }
      }),
    ));
  const edges = new Map();
  function edgeOf(s, old) {
    const key = `${s.w}|${s.h}|${old * of(s).tear}|${old ? s.id : ''}`;
    if (!edges.has(key)) {
      const path = new Path2D();
      outline(s.w, s.h, old * of(s).tear, seedOf(s.id)).forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
      path.closePath();
      if (edges.size > 200) edges.clear();
      edges.set(key, path);
    }
    return edges.get(key);
  }
  function creases(c, s, old, P) {
    const r = seeded(seedOf(s.id) + 50);
    for (let i = 0; i < Math.round(old * 6 * P.crease); i++) {
      const x = r() * s.w,
        y = r() * s.h,
        a = r() * 3.1,
        l = 40 + r() * s.w * 0.4;
      for (const [off, col] of [
        [0, 'rgba(95, 72, 35, .10)'],
        [1.3, 'rgba(255, 255, 248, .55)'],
      ]) {
        c.strokeStyle = col;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l + off);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l + off);
        c.stroke();
      }
    }
  }
  // Lays the paper of a sheet in a box and keeps what is painted next inside its edge (until the caller restores).
  function lay(c, s, box, alpha) {
    const P = of(s),
      old = age(s),
      kx = box.w / s.w,
      ky = box.h / s.h,
      keep = c.globalAlpha;
    const tone = P.fill.map((n, i) => Math.round(mix(n, P.old[i], old * 0.8)));
    c.translate(box.x, box.y);
    c.scale(kx, ky);
    const edge = edgeOf(s, old);
    c.clip(edge);
    c.globalAlpha = keep * alpha;
    c.fillStyle = `rgb(${tone.join(',')})`;
    c.fillRect(0, 0, s.w, s.h);
    if (P.tooth && box.w > 150) {
      c.globalAlpha = keep * alpha * P.tooth;
      c.fillStyle = tooth();
      c.fillRect(0, 0, s.w, s.h);
    }
    if (s.paper === 'mylar' && box.w > 150) {
      const g = c.createLinearGradient(0, 0, s.w, s.h);
      for (const [n, q] of [
        [0, 'rgba(255, 255, 255, .7)'],
        [0.35, 'rgba(255, 255, 255, 0)'],
        [0.52, 'rgba(255, 255, 255, .5)'],
        [0.66, 'rgba(255, 255, 255, 0)'],
        [1, 'rgba(120, 150, 165, .12)'],
      ])
        g.addColorStop(n, q);
      c.fillStyle = g;
      c.fillRect(0, 0, s.w, s.h);
    }
    if (old > 0.15 && P.crease && box.w > 200) {
      c.globalAlpha = keep * alpha;
      creases(c, s, old, P);
    }
    c.globalAlpha = keep;
    c.scale(1 / kx, 1 / ky);
    c.translate(-box.x, -box.y);
  }
  // A line round the edge of the paper.
  function rim(c, s, box, colour, width) {
    const k = box.w / s.w;
    c.save();
    c.translate(box.x, box.y);
    c.scale(k, box.h / s.h);
    c.strokeStyle = colour;
    c.lineWidth = width / k;
    c.lineJoin = 'round';
    c.stroke(edgeOf(s, age(s)));
    c.restore();
  }
  // The marks of lines that were rubbed out: the paper a little lighter, and the trace of the lead.
  function ghosts(c, s, box, win) {
    const g = s.wear && s.wear.ghosts;
    if (!g || !g.length) return;
    c.save();
    V.paint.into(c, { box, win });
    c.lineCap = c.lineJoin = 'round';
    const k = box.w / win.w;
    for (const [colour, wide] of [
      ['rgba(255, 254, 246, .4)', Math.max(4, box.w * 0.016)],
      ['rgba(96, 80, 66, .13)', Math.max(1, box.w * 0.0034)],
    ]) {
      c.strokeStyle = colour;
      c.lineWidth = wide / k;
      for (const pts of g) {
        c.beginPath();
        pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
        c.stroke();
      }
    }
    c.restore();
  }
  Object.assign(V.paper, { lay, rim, ghosts });
})(typeof window !== 'undefined' ? window : globalThis);
