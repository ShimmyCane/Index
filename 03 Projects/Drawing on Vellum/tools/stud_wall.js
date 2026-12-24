// A straight wood stud wall as operations for the model: bottom plate, double top plate, studs on centre, and at each
// opening king studs, jacks, a header, a sill and cripples. Prints { reply, operations } as tools/cmu_wall.js does.
// Usage: node tools/stud_wall.js --id st-n --length 16' --height 9' [--depth 5.5] [--oc 16"] [--header 7.25]
//        [--along x|y] [--at 0,0] [--opening from_left,width,head,sill ...]      (width and head are the rough opening)
// Studs and plates are 1 1/2 in thick. It draws a layout; header and stud sizes are not designed or checked.
'use strict';
const V = require('../js/core/model.js');
require('../js/core/views.js');

const T = 1.5;

function wall(o) {
  const { id, length, height, depth = 5.5, oc = 16, header = 7.25, along = 'x', at = [0, 0], openings = [] } = o;
  const list = openings.slice().sort((a, b) => a.from - b.from), top = height - 2 * T;
  list.forEach((p, i) => {
    if (p.from < 2 * T || p.from + p.width > length - 2 * T) throw new Error(`opening ${i + 1} leaves no room for king and jack studs`);
    if (p.head + header > top || p.sill >= p.head) throw new Error(`opening ${i + 1} does not fit under the top plates`);
    if (i && p.from - 2 * T < list[i - 1].from + list[i - 1].width + 2 * T) throw new Error(`openings ${i} and ${i + 1} are too close`);
  });
  const ops = [];
  const box = (name, u0, u1, z0, z1, color) => {
    if (u1 - u0 < 0.01 || z1 - z0 < 0.01) return;
    const u = at[along === 'x' ? 0 : 1] - length / 2 + (u0 + u1) / 2;
    ops.push({ op: 'add', id: `${id}-${ops.length + 1}`, name, shape: 'box', color: color || 'wood',
      center: along === 'x' ? [u, at[1], (z0 + z1) / 2] : [at[0], u, (z0 + z1) / 2],
      size: along === 'x' ? [u1 - u0, depth, z1 - z0] : [depth, u1 - u0, z1 - z0] });
  };
  // The bottom plate is left out across a doorway.
  let u = 0;
  for (const p of list.filter((q) => q.sill <= 0)) { box('bottom plate', u, p.from, 0, T, 'darkwood'); u = p.from + p.width; }
  box('bottom plate', u, length, 0, T, 'darkwood');
  box('top plate', 0, length, top, top + T);
  box('second top plate', 0, length, top + T, height);
  // Layout from the left end: stud centres at oc, 2 oc ..., with one at each end.
  const layout = [0];
  for (let c = oc; c - T / 2 < length - T; c += oc) layout.push(c - T / 2);
  layout.push(length - T);
  const inKing = (x) => list.some((p) => x + T > p.from - 2 * T && x < p.from + p.width + 2 * T);
  const inHole = (x) => list.find((p) => x >= p.from && x + T <= p.from + p.width);
  for (const x of layout) if (!inKing(x)) box('stud', x, x + T, T, top);
  for (const p of list) {
    const end = p.from + p.width;
    for (const x of [p.from - 2 * T, end + T]) box('king stud', x, x + T, T, top);
    for (const x of [p.from - T, end]) box('jack stud', x, x + T, T, p.head);
    box('header', p.from - T, end + T, p.head, p.head + header, 'darkwood');
    if (p.sill > 0) box('rough sill', p.from, end, p.sill - T, p.sill);
  }
  for (const x of layout) {
    const p = inHole(x);
    if (!p) continue;
    box('cripple over', x, x + T, p.head + header, top);
    if (p.sill > 0) box('cripple under', x, x + T, T, p.sill - T);
  }
  return { ops };
}

module.exports = { wall };

if (require.main === module) {
  const args = process.argv.slice(2), got = { openings: [] };
  const length = (t) => { const n = V.units.parse(t); if (n === null) throw new Error(`"${t}" is not a length`); return n; };
  const inches = (t) => Number(t.replace(/"$/, ''));
  try {
    for (let i = 0; i < args.length; i += 2) {
      const key = args[i].replace(/^--/, ''), value = args[i + 1];
      if (value === undefined) throw new Error(`--${key} needs a value`);
      if (key === 'opening') { const [from, width, head, sill = '0'] = value.split(','); got.openings.push({ from: length(from), width: length(width), head: length(head), sill: length(sill) }); }
      else if (key === 'length' || key === 'height') got[key] = length(value);
      else if (key === 'depth' || key === 'header' || key === 'oc') got[key] = inches(value);
      else if (key === 'at') got.at = value.split(',').map(length);
      else if (key === 'id' || key === 'along') got[key] = value;
      else throw new Error(`unknown option --${key}`);
    }
    if (!got.id || !got.length || !got.height) throw new Error('need --id, --length and --height');
    const made = wall(got);
    console.log(JSON.stringify({ reply: `${got.id}: ${made.ops.length} pieces.`, operations: made.ops }, null, 1));
  } catch (e) { console.error(e.message); process.exit(2); }
}
