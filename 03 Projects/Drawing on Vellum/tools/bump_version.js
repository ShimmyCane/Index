// The "before every merge" steps in one go: build number, every ?b= link, the paper tint and a version log line.
// Usage: node tools/bump_version.js <version> <#tint> "what changed, in plain words" [YYYY-MM-DD]
'use strict';
const fs = require('fs');
const path = require('path');
const [version, tint, what, date = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version || '') || !/^#[0-9a-f]{6}$/i.test(tint || '') || !what) {
  console.error('usage: node tools/bump_version.js <version> <#tint> "what changed" [YYYY-MM-DD]');
  process.exit(2);
}
const root = path.join(__dirname, '..');
function edit(file, from, to) {
  const full = path.join(root, file), text = fs.readFileSync(full, 'utf8');
  if (!from.test(text)) { console.error(`${file}: nothing to change for ${from}`); process.exit(1); }
  fs.writeFileSync(full, text.replace(from, to));
}
edit('js/app.js', /const BUILD = '[^']*';/, `const BUILD = '${version}';`);
edit('index.html', /\?b=\d+\.\d+\.\d+/g, `?b=${version}`);
edit('css/vellum.css', /--paper: #[0-9a-f]{6};/i, `--paper: ${tint};`);
edit('version log.md', /\|---\|---\|---\|---\|\n/, `|---|---|---|---|\n| ${version} | ${date} | \`${tint}\` | ${what} |\n`);
console.log(`Now ${version}. Check: grep -o "b=[0-9.]*" index.html | sort | uniq -c`);
