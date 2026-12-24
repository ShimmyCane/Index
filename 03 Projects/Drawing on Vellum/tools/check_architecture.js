// The rules of rewrite/contract.md that a script can check: sizes, layers, links and commands.
// Run: node tools/check_architecture.js [path prefix, e.g. js/tools]   Exit code 1 if anything is wrong.
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), only = process.argv[2] || '';
const ORDER = ['core', 'state', 'data', 'board', 'tools', 'ui', 'features'];
const MOST = { file: 400, fn: 60, line: 180 };
// Lists of data, not logic. Say why.
const LONG = { 'js/core/model.js': 'the example models are one long list; kept from 1.7.0 with its tests' };
const wrong = [], files = [];
(function walk(dir) { for (const f of fs.readdirSync(path.join(root, dir))) { const p = `${dir}/${f}`; if (fs.statSync(path.join(root, p)).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p); } })('js');
const text = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const layer = (f) => f.split('/')[1];

// Which file gives each V.name, to see who uses what.
const gives = {};
for (const f of files) for (const m of text[f].matchAll(/\bV\.(\w+) = (?!=)/g)) if (!gives[m[1]]) gives[m[1]] = f;
for (const f of files.filter((q) => q.startsWith(only))) {
  const lines = text[f].split('\n'), say = (n, what) => wrong.push(`${f}:${n} ${what}`);
  if (!LONG[f]) {
    if (lines.length > MOST.file) say(1, `${lines.length} lines; the most is ${MOST.file}`);
    lines.forEach((l, i) => { if (l.length > MOST.line) say(i + 1, `${l.length} characters; the most is ${MOST.line}`); });
    // A function runs from its line to the first line that closes at the same indent.
    lines.forEach((l, i) => {
      const m = /^(\s*)(?:async )?(?:function \w+|(?:const \w+|V\.\w+) = (?:async )?(?:function|\([^)]*\) =>|\w+ =>)|(?:async )?\w+\([^)]*\) \{$)/.exec(l);
      if (!m || !/\{\s*(\/\/.*)?$/.test(l) || /^\s*V\.create/.test(l)) return;
      const end = lines.findIndex((q, j) => j > i && new RegExp(`^${m[1]}\\}`).test(q));
      if (end - i + 1 > MOST.fn) say(i + 1, `a function of ${end - i + 1} lines; the most is ${MOST.fn}`);
    });
  }
  if (!html.includes(`src="${f}?b=`)) say(1, 'is not in index.html');
  const mine = ORDER.indexOf(layer(f));
  if (mine >= 0) for (const m of new Set([...text[f].matchAll(/\bV\.(\w+)/g)].map((q) => q[1]))) {
    const from = gives[m];
    if (from && from !== f && ORDER.indexOf(layer(from)) > mine) say(1, `uses V.${m} from ${layer(from)}/, which is above ${layer(f)}/`);
  }
  if (/\bconsole\.log\b/.test(text[f])) say(1, 'has a console.log');
  if (/\binnerHTML\s*=/.test(text[f])) say(1, 'sets innerHTML; use ui.el or textContent');
}
const builds = new Set([...html.matchAll(/\?b=([\d.]+)/g)].map((m) => m[1]));
if (builds.size !== 1) wrong.push(`index.html links to ${[...builds].join(' and ')}: one build only`);
for (const m of html.matchAll(/(?:src|href)="((?:js|css|vendor)\/[^"?]+)/g)) if (!fs.existsSync(path.join(root, m[1]))) wrong.push(`index.html asks for ${m[1]}, which is not there`);
console.log(wrong.length ? wrong.join('\n') : `ok: ${files.length} files, ${Object.values(text).reduce((n, t) => n + t.split('\n').length, 0)} lines, longest ${Math.max(...files.filter((f) => !LONG[f]).map((f) => text[f].split('\n').length))}`);
process.exit(wrong.length ? 1 : 0);
