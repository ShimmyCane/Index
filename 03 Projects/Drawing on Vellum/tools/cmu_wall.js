// A straight CMU wall as operations for the model: a box for each stretch of wall, split round openings, with lintels.
// Prints { reply, operations } to paste into the page (2 · Paste the reply) or to check with tools/check_ops.js.
// Usage: node tools/cmu_wall.js --id cmu-n --length 40' --height 12' [--width 8] [--along x|y] [--at 0,0]
//        [--opening from_left,width,head,sill ...]     lengths like 4'-8" or 56" (a bare number is feet; --width is inches)
// Nominal 8 x 16 in modules: a length that is not a multiple of 8 in (half a block), or a height or head that is not
// a whole course, is reported. It lays out sizes; it designs nothing structural.
'use strict';
const V = require('../js/core/model.js');
require('../js/core/views.js');

const COURSE = 8, HALF = 8, LINTEL = 8, BEARING = 8;

function wall(o) {
  const { id, length, height, width = 8, along = 'x', at = [0, 0], openings = [] } = o;
  const notes = [];
  const check = (what, n, step) => { if (Math.abs(n / step - Math.round(n / step)) > 1e-6) notes.push(`${what} ${V.formatLength(n)} is off the ${step} in module`); };
  check('length', length, HALF); check('height', height, COURSE);
  const list = openings.slice().sort((a, b) => a.from - b.from);
  list.forEach((p, i) => {
    if (p.from < 0 || p.from + p.width > length || p.head > height || p.sill < 0 || p.sill >= p.head) throw new Error(`opening ${i + 1} does not fit in the wall`);
    if (i && p.from < list[i - 1].from + list[i - 1].width) throw new Error(`openings ${i} and ${i + 1} overlap`);
    check(`opening ${i + 1} start`, p.from, HALF); check(`opening ${i + 1} width`, p.width, HALF);
    check(`opening ${i + 1} head`, p.head, COURSE); check(`opening ${i + 1} sill`, p.sill, COURSE);
  });
  const ops = [];
  // u runs along the wall from its left end; the wall is centred on "at".
  const box = (name, u0, u1, z0, z1, color) => {
    if (u1 - u0 < 0.01 || z1 - z0 < 0.01) return;
    const u = at[along === 'x' ? 0 : 1] - length / 2 + (u0 + u1) / 2;
    ops.push({ op: 'add', id: `${id}-${ops.length + 1}`, name, shape: 'box', color,
      center: along === 'x' ? [u, at[1], (z0 + z1) / 2] : [at[0], u, (z0 + z1) / 2],
      size: along === 'x' ? [u1 - u0, width, z1 - z0] : [width, u1 - u0, z1 - z0] });
  };
  let u = 0;
  list.forEach((p) => {
    const end = p.from + p.width, top = Math.min(p.head + LINTEL, height);
    box('CMU wall', u, p.from, 0, height, 'white');
    box('CMU under opening', p.from, end, 0, p.sill, 'white');
    box('lintel', p.from, end, p.head, top, 'metal');
    box('CMU over opening', p.from, end, top, height, 'white');
    if (p.head + LINTEL > height) notes.push('an opening leaves no room for an 8 in lintel');
    if (p.from < BEARING || length - end < BEARING) notes.push('an opening is under 8 in from the end: no lintel bearing');
    u = end;
  });
  box('CMU wall', u, length, 0, height, 'white');
  return { ops, notes, courses: height / COURSE };
}

module.exports = { wall };

if (require.main === module) {
  const args = process.argv.slice(2), got = { openings: [] };
  const length = (t) => { const n = V.units.parse(t); if (n === null) throw new Error(`"${t}" is not a length`); return n; };
  try {
    for (let i = 0; i < args.length; i += 2) {
      const key = args[i].replace(/^--/, ''), value = args[i + 1];
      if (value === undefined) throw new Error(`--${key} needs a value`);
      if (key === 'opening') { const [from, width, head, sill = '0'] = value.split(','); got.openings.push({ from: length(from), width: length(width), head: length(head), sill: length(sill) }); }
      else if (key === 'length' || key === 'height') got[key] = length(value);
      else if (key === 'width') got.width = Number(value.replace(/"$/, ''));
      else if (key === 'at') got.at = value.split(',').map(length);
      else if (key === 'id' || key === 'along') got[key] = value;
      else throw new Error(`unknown option --${key}`);
    }
    if (!got.id || !got.length || !got.height) throw new Error('need --id, --length and --height');
    const made = wall(got);
    made.notes.forEach((n) => console.error('CHECK', n));
    console.log(JSON.stringify({ reply: `${got.id}: ${made.ops.length} pieces, ${made.courses} courses.`, operations: made.ops }, null, 1));
  } catch (e) { console.error(e.message); process.exit(2); }
}
