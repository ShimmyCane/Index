// Builds the lessons library outputs from the Markdown sources in this folder.
// Run from anywhere:  node "04 AI/lessons_library/build.js"
//
// Sources (edit these):
//   book_lessons.md        the lessons in the book (one block per lesson)
//   graphics/<ID>.svg      graphics for lessons where a graphic helps
//   vol-*.md               the advanced volumes
//   bibliography.md        graduated repos with lesson notes
//   CHANGELOG.md           dated log of updates
//   book_template.html     the page layout (no data in it)
//
// Outputs (generated, do not edit):
//   ../lessons_index/       index.md, ch-<id>.md, details.md (read by /start-project)
//   ../../02 Refs/lessons_volume.html   the page you read, review and comment on
const fs = require('fs');
const path = require('path');

const here = __dirname;               // 04 AI/lessons_library
const aiDir = path.join(here, '..');  // 04 AI
const refsPage = path.join(here, '..', '..', '02 Refs', 'lessons_volume.html');
const indexDir = path.join(aiDir, 'lessons_index');

// ---- structure that is not text: chapters and the track map
const CH = [
  {id:'fam',  name:'Family and kids’ play apps', icon:'🧸', color:'#ffd6a5', blurb:'iPad play for children: pastel, big buttons, few words.'},
  {id:'game', name:'Games and simulations',      icon:'🎲', color:'#caffbf', blurb:'Rules kept apart from the screen, balanced and tested without playing.'},
  {id:'model',name:'3-D, studio and architecture', icon:'🏛️', color:'#9bf6ff', blurb:'Target look first, plan before 3-D, check from several views.'},
  {id:'learn',name:'Learning and content apps',  icon:'📚', color:'#fdffb6', blurb:'Content apart from the engine; every answer traceable to its source.'},
  {id:'data', name:'Data, Supabase and privacy', icon:'🔐', color:'#bdb2ff', blurb:'Read the live schema first; owner rules; nothing private in a public repo.'},
  {id:'host', name:'Hosting, offline and audio', icon:'🌐', color:'#ffadad', blurb:'Pages for what needs a device or a database; offline is not an error.'},
  {id:'ui',   name:'Pages, layout and the ⚙️ panel', icon:'🎛️', color:'#a0c4ff', blurb:'One gear, errors opt-in, layouts that do not jump.'},
  {id:'proc', name:'How we work',                icon:'🧭', color:'#ffc6ff', blurb:'Clarify, verify, merge small changes, and say what was not checked.'},
  {id:'tool', name:'Tools and checks',           icon:'🛠️', color:'#e4f1ee', blurb:'Scripts, headless browsers and sandbox quirks.'}
];
const ST = {c:'Current', s:'Superseded', a:'Archived'};
const STCODE = {current:'c', superseded:'s', archived:'a'};
const TRACKS = [
  ['Family play app for kids (iPad)', ['fam', 'ui', 'host', 'learn']],
  ['Game or simulation', ['game', 'model', 'ui', 'host']],
  ['3-D, studio or architecture model', ['model', 'ui', 'host']],
  ['Learning or content app', ['learn', 'fam', 'ui', 'host']],
  ['Anything with a database (Supabase)', ['data']],
];
const ALWAYS = ['proc', 'tool'];

const read = f => fs.readFileSync(f, 'utf8');
const rel = f => path.relative(path.join(aiDir, '..'), f).split(path.sep).join('/');

// ---- parse book_lessons.md
function parseLessons(){
  const md = read(path.join(here, 'book_lessons.md'));
  const blocks = md.split(/\n(?=### )/).filter(b => b.startsWith('### '));
  const L = [], EX = {};
  for (const b of blocks){
    const lines = b.split('\n');
    const m = lines[0].match(/^### (\S+) (.*)$/);
    const id = m[1], title = m[2].trim();
    const keys = {};
    let i = 1;
    for (; i < lines.length; i++){
      const k = lines[i].match(/^(chapter|status|date|tags|source|note|example|graphic): (.*)$/);
      if (k) keys[k[1]] = k[2].trim();
      else if (lines[i].trim() === '') continue;
      else break;
    }
    const text = lines.slice(i).join(' ').replace(/\s+/g, ' ').trim();
    const st = STCODE[keys.status];
    if (!st) throw new Error(`${id}: unknown status "${keys.status}"`);
    if (!CH.find(c => c.id === keys.chapter)) throw new Error(`${id}: unknown chapter "${keys.chapter}"`);
    L.push([id, keys.chapter, title, text, keys.source || '', keys.date || '', st,
            (keys.tags || '').split(',').map(t => t.trim()).filter(Boolean), keys.note]);
    if (keys.example || keys.graphic){
      const ex = { text: keys.example || '' };
      if (keys.graphic) ex.svg = read(path.join(here, keys.graphic)).trim();
      EX[id] = ex;
    }
  }
  return { L, EX };
}

// ---- parse the advanced volumes
function parseVolume(file){
  const md = read(path.join(here, file)).split('\n');
  const title = (md.find(l => l.startsWith('# ')) || file).replace(/^# /, '').trim();
  const intro = [], sections = [];
  let sec = null, rule = null, field = null, inIntro = true;
  for (const line of md){
    if (line.startsWith('# ')) continue;
    if (line.startsWith('## ')){ inIntro = false; sec = { title: line.replace(/^## /, '').trim(), rules: [] }; sections.push(sec); rule = null; continue; }
    const r = line.match(/^(\d+)\. \*\*(.+?)\*\*\s*(.*)$/);
    if (r && sec){
      rule = { n: +r[1], title: r[2].trim(), text: r[3].trim(), why: '', example: '', graphic: '', source: '' };
      sec.rules.push(rule); field = 'text'; continue;
    }
    if (inIntro){
      if (line.trim()) intro.push(line.trim());
      continue;
    }
    const f = line.match(/^\s+- \*([A-Za-z ]+):\*\s*(.*)$/);
    if (f && rule){
      const key = f[1].trim().toLowerCase();
      field = ['why','example','graphic','source'].includes(key) ? key : null;
      if (field) rule[field] = f[2].trim();
      continue;
    }
    if (rule && field && line.trim() && /^\s+/.test(line)){
      rule[field] = (rule[field] ? rule[field] + ' ' : '') + line.trim();
    }
  }
  const count = sections.reduce((n, s) => n + s.rules.length, 0);
  return { title, file, intro, count, sections };
}

// ---- parse bibliography.md (first table, plus the notes under "Repos with no lesson file")
function parseBibliography(){
  const md = read(path.join(here, 'bibliography.md'));
  const lines = md.split('\n');
  const rows = []; let headers = null;
  for (const l of lines){
    if (!l.startsWith('|')) { if (headers && rows.length) break; continue; }
    const cells = l.split('|').slice(1, -1).map(c => c.trim());
    if (cells.every(c => /^-+$/.test(c))) continue;
    if (!headers) headers = cells; else rows.push(cells);
  }
  const notes = [];
  const i = lines.findIndex(l => l.startsWith('## Repos with no lesson file'));
  if (i >= 0){
    for (let k = i + 1; k < lines.length && !lines[k].startsWith('## '); k++){
      if (lines[k].trim()) notes.push(lines[k].trim());
    }
  }
  return { headers, rows, notes };
}

// ---- parse CHANGELOG.md (ignore the format block; one entry per "## " heading)
function parseChangelog(){
  const raw = read(path.join(here, 'CHANGELOG.md')).replace(/```[\s\S]*?```/g, '');
  const parts = raw.split(/^## /m).slice(1);
  return parts.map(p => {
    const ls = p.split('\n');
    return { title: ls[0].trim(), items: ls.slice(1).filter(l => l.startsWith('- ')).map(l => l.slice(2).trim()) };
  });
}

// ---- build
const { L, EX } = parseLessons();
const VOL = fs.readdirSync(here).filter(f => /^vol-.*\.md$/.test(f)).sort().map(parseVolume);
const BIB = parseBibliography();
const LOG = parseChangelog();

// index files in 04 AI/lessons_index
fs.mkdirSync(indexDir, { recursive: true });
const countsFor = ch => {
  const x = L.filter(l => l[1] === ch.id);
  return { all: x.length, c: x.filter(l => l[6] === 'c').length, s: x.filter(l => l[6] === 's').length, a: x.filter(l => l[6] === 'a').length };
};
const fileFor = ch => `ch-${ch.id}.md`;
const idx = [];
idx.push('# Lessons index (start here)', '');
idx.push('Generated by `lessons_library/build.js` from `lessons_library/book_lessons.md`. Read this file first. Then read only the chapter files you need, and grep `details.md` for the full text of the lessons you pick.', '');
idx.push('## Reading steps (keep the context small)');
idx.push('1. Read this index.');
idx.push('2. Pick the track below and read the chapter files it names, plus `ch-proc.md` and `ch-tool.md`, which always apply.');
idx.push('3. Choose the Current lessons that fit the project. Skip Superseded and Archived unless a tag matches and the note still holds.');
idx.push('4. For each chosen lesson, run `grep -A4 "^### ID " details.md` to read its text. Do not open the whole file.');
idx.push('');
idx.push('## Track to chapters', '', '| Project track | Chapters to read |', '|---|---|');
for (const [name, chs] of TRACKS) idx.push(`| ${name} | ${chs.concat(ALWAYS).map(id => `\`ch-${id}.md\``).join(', ')} |`);
idx.push('', '## Chapters', '', '| Chapter | File | Current | Superseded | Archived |', '|---|---|---|---|---|');
for (const ch of CH){ const n = countsFor(ch); idx.push(`| ${ch.icon} ${ch.name} | \`${fileFor(ch)}\` | ${n.c} | ${n.s} | ${n.a} |`); }
idx.push('', '## Advanced volumes', '');
for (const v of VOL) idx.push(`- \`${v.file}\`: ${v.title} (${v.count} rules)`);
idx.push('', '## Tags to lesson ids', '');
const tags = {};
L.forEach(l => l[7].forEach(t => (tags[t] = tags[t] || []).push(l[0])));
for (const t of Object.keys(tags).sort()) idx.push(`- **${t}:** ${tags[t].join(', ')}`);
idx.push('');
fs.writeFileSync(path.join(indexDir, 'index.md'), idx.join('\n'));

for (const ch of CH){
  const rows = L.filter(l => l[1] === ch.id);
  const lines = [`# ${ch.icon} ${ch.name}`, '', ch.blurb, '', '`id` · status · title · tags', ''];
  for (const l of rows){
    const flag = l[6] === 'c' ? '' : ` (${ST[l[6]]})`;
    lines.push(`- **${l[0]}**${flag} ${l[2]} · ${l[7].join(', ')}`);
  }
  lines.push('');
  fs.writeFileSync(path.join(indexDir, fileFor(ch)), lines.join('\n'));
}

const det = ['# Lessons details', '', 'Grep this file for an id: `grep -A4 "^### F1 " details.md`.', ''];
for (const l of L){
  det.push(`### ${l[0]} ${l[2]}`);
  det.push(`Status: ${ST[l[6]]} · Chapter: ${l[1]} · Date: ${l[5] || 'undated'} · Source: ${l[4]}`);
  det.push('');
  det.push(l[3]);
  if (l[8]) { det.push(''); det.push(`Note: ${l[8]}`); }
  det.push('');
}
fs.writeFileSync(path.join(indexDir, 'details.md'), det.join('\n'));

// the page in 02 Refs
const built = new Date().toISOString().slice(0, 10);
const DATA = { BUILT: built, CH, ST, L, EX, TRACKS, BIB, VOL, LOG };
const json = JSON.stringify(DATA).replace(/</g, '\\u003c');
const template = read(path.join(here, 'book_template.html'));
if (!template.includes('/*__DATA__*/')) throw new Error('template has no /*__DATA__*/ placeholder');
fs.writeFileSync(refsPage, template.replace('/*__DATA__*/', `const DATA = ${json};`));

console.log(`lessons: ${L.length}; volumes: ${VOL.map(v => v.count).join(', ')} rules; changelog entries: ${LOG.length}`);
console.log(`wrote ${rel(path.join(indexDir, 'index.md'))} and chapter files, ${rel(refsPage)}`);
