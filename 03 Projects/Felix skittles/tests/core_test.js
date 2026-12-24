// The reader and the note rules, on pictures painted in memory. Run: node tests/core_test.js
'use strict';
const assert = require('assert');
const F = require('../js/core.js');
const W = 900, H = 600, R = 34;
const RGB = { red: [200, 25, 45], orange: [240, 115, 20], yellow: [250, 208, 25], green: [60, 165, 50], purple: [95, 40, 105], blue: [30, 90, 220] };

function paint(candies, tint = [1, 1, 1]) {
  const data = new Uint8ClampedArray(W * H * 4);
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const put = (i, c, jitter) => { const k = 1 + (rnd() - 0.5) * jitter; for (let j = 0; j < 3; j++) data[i * 4 + j] = c[j] * tint[j] * k; data[i * 4 + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const on = x > 30 && x < 870 && y > 100 && y < 500;
    put(y * W + x, on ? [204, 152, 92] : [223, 232, 234], on ? 0.14 : 0.04);
  }
  for (const [colour, cx, cy] of candies)
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++)
      if (Math.hypot(x - cx, y - cy) <= R) put(y * W + x, RGB[colour], 0.1);
  return data;
}
function tune(candies, opts, tint) {
  const found = F.findCandies(paint(candies, tint), W, H);
  return F.arrange(found.candies, found.d, opts).beats.map(n => n.map(x => x.name).join('+'));
}
const five = ['red', 'orange', 'yellow', 'green', 'purple'].map((c, i) => [c, 150 + i * 90, 240]);
let n = 0;
function check(name, got, want) { assert.deepStrictEqual(got, want, name + ': ' + JSON.stringify(got)); n++; console.log('ok  ' + name); }

check('five colours, left to right', tune(five), ['C4', 'D4', 'E4', 'G4', 'A4']);
check('dim light', tune(five, {}, [0.78, 0.78, 0.78]), ['C4', 'D4', 'E4', 'G4', 'A4']);
check('warm lamp', tune(five, {}, [1, 0.93, 0.76]), ['C4', 'D4', 'E4', 'G4', 'A4']);
check('under the red plays low', tune([['red', 150, 240], ['green', 250, 370], ['yellow', 350, 160]]), ['C4', 'G3', 'E4']);
check('low notes off', tune([['red', 150, 240], ['green', 250, 370]], { low: false }), ['C4', 'G4']);
check('red is middle C wherever it sits', tune([['red', 150, 420], ['red', 250, 160], ['green', 350, 160]]), ['C4', 'C4', 'G4']);
check('one above another plays together', tune([['red', 200, 240], ['yellow', 200, 370]]), ['E3+C4']);
check('same colour touching counts as three', tune([['red', 200, 240], ['red', 268, 240], ['red', 336, 240], ['green', 500, 240]]), ['C4', 'C4', 'C4', 'G4']);
check('control: an empty cracker has no candy', tune([]), []);
check('blue Skittles are read, and play A', tune([['blue', 300, 240]]), ['A4']);
RGB.white = [238, 236, 232];
check('control: a white candy is not one of the colours', tune([['white', 300, 240]]), []);
const modeTune = (list, mode) => { const f = F.read(paint(list), W, H, mode); return F.arrange(f.candies, f.d).beats.map(b => b.map(x => x.name).join('+')); };
RGB.brown = [74, 42, 26];
check("M&M's: blue is A and brown is high C", modeTune([['red', 150, 240], ['blue', 250, 240], ['brown', 350, 240]], 'mms'), ['C4', 'A4', 'C5']);
check('surprise colours: blue counts', modeTune([['red', 150, 240], ['blue', 250, 240], ['purple', 350, 240]], 'colour'), ['C4', 'A4', 'A4']);
const stairs = ['blue', 'red', 'green', 'brown', 'purple'].map((c, i) => [c, 150 + i * 110, 420 - i * 60]);
const up = F.read(paint(stairs), W, H, 'shapes');
const midis = F.arrange(up.candies, up.d).beats.map(b => b[0].midi);
check('shapes: five things of any colour', up.candies.length, 5);
check('shapes: higher up is a higher note', midis.slice().sort((a, b) => a - b), midis);
check('shapes: middle of the stairs is middle C', midis[2], 60);
check('control: shapes finds nothing on an empty cracker', F.read(paint([]), W, H, 'shapes').candies, []);
RGB.lime = [143, 212, 20]; RGB.teal = [16, 169, 160]; RGB.pink = [239, 79, 156];
const nine = ['red', 'orange', 'yellow', 'lime', 'green', 'teal', 'blue', 'purple', 'pink'].map((c, i) => [c, 90 + i * 90, 240]);
const f9 = F.read(paint(nine), W, H, 'colour');
check('surprise colours: nine colours climb the scale', F.arrange(f9.candies, f9.d, { mode: 'colour' }).beats.map(b => b[0].name), ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5']);
const tune9 = [[60], [64, 67], [], [72], []];
check('a tune survives the trip through a link', F.decodeTune(F.encodeTune(tune9, 110)), { tempo: 110, beats: [[60], [64, 67], [], [72]] });
check('a link is short', F.encodeTune(tune9, 110), '110-O.SV._.a');
check('control: a broken link gives nothing', ['', 'abc', '110-', '110-O..S', '9999-O', '110-z', '110-<b>'].map(F.decodeTune), [null, null, null, null, null, null, null]);
check('a note with no candy takes the mode colour', [F.noteOf(64, 'skittles').colour, F.noteOf(65, 'skittles').colour, F.noteOf(65, 'colour').colour], ['yellow', 'any', 'lime']);
console.log(n + ' checks passed');
