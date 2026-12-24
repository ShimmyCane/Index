/* Learning the colours: sample labelled pictures, group the samples, and score a reading. No files, no page. */
'use strict';
const M = require('../js/model.js');

// A few pixels from the middle of each candy, and from everywhere that is not candy. Colours only, no positions.
function sample(data, w, h, answer) {
  const out = { other: [] }, k = M.gains(data);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const take = (list, x, y) => { const p = (Math.round(y) * w + Math.round(x)) * 4; for (let j = 0; j < 3; j++) list.push(Math.min(255, Math.round(data[p + j] * k[j]))); };
  const r = answer.d * w / 2;
  for (const [colour, cx, cy] of answer.candies) {
    const list = out[colour] = out[colour] || [];
    for (let n = 0; n < 80; n++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.7;
      take(list, Math.min(w - 1, Math.max(0, cx * w + d * Math.cos(a))), Math.min(h - 1, Math.max(0, cy * w + d * Math.sin(a))));
    }
  }
  for (let n = 0, got = 0; n < 6000 && got < 800; n++) {
    const x = rnd() * (w - 1), y = rnd() * (h - 1);
    if (answer.candies.every(([, cx, cy]) => Math.hypot(x - cx * w, y - cy * w) > r * 1.3)) { take(out.other, x, y); got++; }
  }
  return out;
}

function kmeans(points, k) {
  k = Math.min(k, points.length);
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const mean = list => [0, 1, 2].map(j => list.reduce((s, p) => s + p[j], 0) / list.length);
  const centres = [mean(points)];
  while (centres.length < k) {      // start far apart, the same way every run
    let far = points[0], best = -1;
    for (const p of points) { const d = Math.min(...centres.map(c => d2(p, c))); if (d > best) { best = d; far = p; } }
    centres.push(far);
  }
  let groups = [];
  for (let round = 0; round < 12; round++) {
    groups = centres.map(() => []);
    for (const p of points) { let n = 0; for (let i = 1; i < centres.length; i++) if (d2(p, centres[i]) < d2(p, centres[n])) n = i; groups[n].push(p); }
    groups.forEach((g, i) => { if (g.length) centres[i] = mean(g); });
  }
  return groups.filter(g => g.length > points.length * 0.01).map(g => {
    const m = mean(g);
    return { w: g.length / points.length, mean: m, vary: [0, 1, 2].map(j => Math.max(j === 2 ? 0.012 : 0.004, g.reduce((s, p) => s + (p[j] - m[j]) ** 2, 0) / g.length)) };
  });
}

// sets: the sample() results of many pictures.
function fit(sets) {
  const all = {};
  for (const set of sets) for (const id of Object.keys(set)) {
    const list = all[id] = all[id] || [];
    for (let i = 0; i < set[id].length; i += 3) list.push(M.features(set[id][i], set[id][i + 1], set[id][i + 2]));
  }
  const round = v => Math.round(v * 10000) / 10000;
  return { classes: Object.keys(all).sort().filter(id => all[id].length).map(id => ({
    id, clusters: kmeans(all[id], id === 'other' ? 10 : 3).map(c => ({ w: round(c.w), mean: c.mean.map(round), vary: c.vary.map(round) }))
  })) };
}

// How a reading compares with the right answer.
function score(found, answer) {
  const left = found.slice(), out = { right: 0, wrong: [], missed: [], extra: 0 };
  for (const [colour, x, y] of answer.candies) {
    let best = -1, near = answer.d * 0.7;
    left.forEach((c, i) => { const d = Math.hypot(c.x - x, c.y - y); if (d < near) { near = d; best = i; } });
    if (best < 0) out.missed.push(colour);
    else { const c = left.splice(best, 1)[0]; if (c.colour === colour) out.right++; else out.wrong.push(colour + ' read as ' + c.colour); }
  }
  out.extra = left.length;
  return out;
}

module.exports = { sample, fit, score };
