/* Checks the position rules against poisoned input: bad numbers, out-of-range values, unknown spot names,
   prototype keys. Also confirms the reviewed positions file builds. Run: node tests/validate.js */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.join(__dirname, '..');
global.window = {};
new Function(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'))();
const MM = window.MM;
const known = { 'back.teres': 1, 'sole.KI1': 1 };
const good = [[{ dx: 10, dy: -5, s: 1.2 }, true], [{ dx: 0, dy: 0 }, true]];
const poison = [
  [{ dx: 'NaN', dy: 0, s: 1 }, false], [{ dx: 1e9, dy: 0, s: 1 }, false], [{ dx: 0, dy: 0, s: 50 }, false],
  [{ dx: 0, dy: 0, s: 0 }, false], [{ dx: '<img src=x>', dy: 0, s: 1 }, false], [null, false], [[1, 2], false]
];
const fails = [...good, ...poison].filter(([v, ok]) => !!MM.cleanAdjust(v) !== ok).map(c => JSON.stringify(c[0]));
const parsed = JSON.parse('{"spots":{"__proto__":{"dx":1},"back.teres":{"dx":2},"evil name":{"dx":1},"sole.KI1":{"dx":999}}}');
const file = MM.cleanPositionFile(parsed, known);
const expect = { kept: ['back.teres'], refused: 3 };
const okFile = JSON.stringify(Object.keys(file.spots)) === JSON.stringify(expect.kept) && file.refused.length === expect.refused;
const build = cp.spawnSync('python3', [path.join(root, 'make_positions.py')], { encoding: 'utf8' });
const errors = fails.length + (okFile ? 0 : 1) + (build.status === 0 ? 0 : 1);
if (fails.length) console.error('cases that were not decided right:', fails);
if (!okFile) console.error('file check failed:', JSON.stringify(file));
if (build.status !== 0) console.error('positions build failed:', build.stdout, build.stderr);
console.log(errors ? 'FAIL' : 'validation checks passed');
process.exit(errors ? 1 : 0);
