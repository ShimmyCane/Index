#!/usr/bin/env node
/* Drafting — builds contents.html, the front index of this project.
   Reads the project folder as it is (no list to keep up): every page, note, sample and script.
   Skips private/ (never published), tools/, node_modules/ and dot-folders.
   Run: node "03 Projects/Drafting/tools/build_contents.js"   (also runs in CI on push, see .github/workflows/drafting-contents.yml)
   Links to notes outside this folder (AI brief, lessons) go to the GitHub file view, since GitHub Pages does not show .md files. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');                 // 03 Projects/Drafting
const REPO_BLOB = 'https://github.com/ShimmyCane/Index/blob/main/';
const SKIP = new Set(['private', 'tools', 'node_modules']);
const OUT = path.join(ROOT, 'contents.html');

function walk(dir, rel = '') {
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    if (name.startsWith('.') || SKIP.has(name)) continue;
    const full = path.join(dir, name);
    const r = rel ? rel + '/' + name : name;
    if (fs.statSync(full).isDirectory()) out.push(...walk(full, r));
    else out.push(r);
  }
  return out;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function titleOf(file) {
  const full = path.join(ROOT, file);
  const txt = fs.readFileSync(full, 'utf8');
  if (file.endsWith('.html')) {
    const m = txt.match(/<title>([^<]*)<\/title>/i);
    return m ? m[1].trim() : file;
  }
  if (file.endsWith('.md')) {
    const m = txt.match(/^#\s+(.+)$/m);
    return m ? m[1].trim() : file;
  }
  if (file.endsWith('.json')) {
    try { const j = JSON.parse(txt); if (j.name) return j.name; } catch (e) { /* fall through */ }
  }
  return file;
}

// Groups in reading order. A file goes to the first group whose test matches.
const GROUPS = [
  { id: 'plans', title: 'Plans (drawings for review)', test: f => f.startsWith('plan/') && f.endsWith('.html') },
  { id: 'app', title: 'The drawing app', test: f => f !== 'index.html' && (f.startsWith('js/') || f.startsWith('tests/')) },
  { id: 'design', title: 'Design and notes', test: f => ['schematic.md', 'CLAUDE.md'].includes(f) || f.startsWith('convo/') || f.startsWith('research/') },
  { id: 'samples', title: 'Samples (synthetic only)', test: f => f.startsWith('samples/') },
];

const files = walk(ROOT);
const used = new Set();
const sections = GROUPS.map(g => {
  const items = files.filter(f => !used.has(f) && g.test(f));
  items.forEach(f => used.add(f));
  return { ...g, items };
});
const other = files.filter(f => !used.has(f) && f !== 'contents.html' && !f.endsWith('.DS_Store'));

function row(f) {
  const href = esc(f.split('/').map(encodeURIComponent).join('/'));
  return `<li><a href="${href}">${esc(titleOf(f))}</a> <span class="path">${esc(f)}</span></li>`;
}

const outside = [
  ['AI notes: brief (what was done, open questions)', '04 AI/Drafting/brief.md'],
  ['AI notes: lessons learned', '04 AI/Drafting/lessons.md'],
  ['Shared lessons pool', '04 AI/lessons_pool.md'],
];

const body = sections.map(s => `
<section>
  <h2>${esc(s.title)}</h2>
  ${s.items.length ? `<ul>${s.items.map(row).join('\n')}</ul>` : '<p class="muted">Nothing here yet.</p>'}
</section>`).join('\n');

const extra = other.length ? `
<section>
  <h2>Other files</h2>
  <ul>${other.map(row).join('\n')}</ul>
</section>` : '';

const outsideHtml = `
<section>
  <h2>AI notes (on GitHub)</h2>
  <ul>${outside.map(([label, p]) => `<li><a href="${esc(REPO_BLOB + encodeURI(p))}">${esc(label)}</a> <span class="path">${esc(p)}</span></li>`).join('\n')}</ul>
</section>`;

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Drafting: contents</title>
<style>
body{margin:0;background:#fbfaf6;color:#1d1d1b;font-family:system-ui,sans-serif;line-height:1.5}
main{max-width:860px;margin:0 auto;padding:24px 20px}
h1{font-size:28px;margin:0 0 4px}
h2{font-size:18px;margin:28px 0 8px;border-bottom:2px solid #1d1d1b;padding-bottom:4px}
ul{padding-left:20px;margin:0}
li{margin:6px 0}
a{color:#1d1d1b;font-weight:600}
a:hover{color:#444}
.path{color:#777;font-size:13px;font-family:ui-monospace,monospace}
.muted{color:#777}
.intro{margin:0 0 8px}
</style>
</head>
<body>
<main>
<h1>Drafting: contents</h1>
<p class="intro">This page is built from the project folder, so new files appear on their own. Drawings are published here only once they are reviewed. Local exports (DXF, detail JSON) stay in the gitignored <code>private/</code> folder and are not listed.</p>
<section>
  <h2>Start here</h2>
  <ul>
    <li><a href="index.html">Open the drawing app</a> <span class="path">index.html</span></li>
  </ul>
</section>
${body}${extra}${outsideHtml}
<p class="muted" style="margin-top:32px;font-size:13px">Built by <code>tools/build_contents.js</code>. Do not edit by hand.</p>
</main>
</body>
</html>
`;

fs.writeFileSync(OUT, page);
console.log(`wrote ${path.relative(process.cwd(), OUT)} (${files.length} files scanned)`);
