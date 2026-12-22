// Builds research/index.md and palace/family_curiosities.json from research/topics.json.
// Run from the project folder: node tools/build_topics.js
// With "--sql", prints the mc_topics rows instead (public content only).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = JSON.parse(fs.readFileSync(path.join(root, 'research/topics.json'), 'utf8'));
const pathOf = t => t.path || `research/topics/${t.id}/notes.md`;
const BASE = '03 Projects/My Curiosities/';

// Checks: refuse, never repair
const areas = new Set(src.rooms.map(r => r.id)), seen = new Set();
for (const t of src.topics) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id) || seen.has(t.id)) throw new Error('bad or repeated id: ' + t.id);
  seen.add(t.id);
  if (!areas.has(t.area)) throw new Error(t.id + ': unknown area ' + t.area);
  if (t.blurb.length > 400 || t.name.length > 80) throw new Error(t.id + ': text too long');
  if (!fs.existsSync(path.join(root, pathOf(t)))) throw new Error(t.id + ': no note at ' + pathOf(t));
}

if (process.argv.includes('--sql')) {
  const q = s => "'" + String(s).replace(/'/g, "''") + "'";
  console.log('insert into public.mc_topics (id, name, area, blurb, repo_path, repos, status) values\n' +
    src.topics.map(t => `  (${q(t.id)}, ${q(t.name)}, ${q(t.area)}, ${q(t.blurb)}, ${q(BASE + pathOf(t))}, array[${t.repos.map(q).join(', ')}]::text[], 'researched')`).join(',\n') +
    '\non conflict (id) do update set name = excluded.name, area = excluded.area, blurb = excluded.blurb, repo_path = excluded.repo_path, repos = excluded.repos, status = excluded.status, updated_at = now();');
  process.exit(0);
}

// research/index.md
const rows = src.topics.map(t => `| [${t.name}](${pathOf(t).replace('research/', '')}) | ${t.area} | ${t.blurb} | ${t.repos.map(r => r === 'Index' ? 'nursery' : r).join(', ')} |`);
fs.writeFileSync(path.join(root, 'research/index.md'), `# Research: the topic map

Built from \`topics.json\` by \`tools/build_topics.js\`. Edit the JSON or the notes, not this page. Updated ${src.updated}.

Topics are shared and public. What a topic means to one person stays in the family database (see \`planning/people.md\`).

| Topic | Room | In one line | Repos it draws on |
|---|---|---|---|
${rows.join('\n')}

**For the tutor and the grown-ups:** [How the tutor teaches](teaching/how-the-tutor-teaches.md) and [Listening, both ways](teaching/listening-both-ways.md).

**Depth.** Everything here is level 101. Ask for a topic at 201 when someone wants more of it.

**Sources.** Each note lists its links, says that they were found by search on 2026-12-22 and not opened page by page, and marks what still needs checking.
`);

// palace/family_curiosities.json (Mind Palace schema 1)
const worlds = [...new Set(src.rooms.map(r => r.world))];
const wid = n => 'w_mc_' + (worlds.indexOf(n) + 1);
const styles = ['moon', 'beach', 'grass'];
const perWorld = {};
const places = src.rooms.map(r => {
  const i = perWorld[r.world] = (perWorld[r.world] ?? -1) + 1;
  const a = i * 2 * Math.PI / 3, wx = worlds.indexOf(r.world) * 55;
  return { id: 'p_mc_' + r.id, name: r.name, type: 'room', parent_id: wid(r.world), style: r.style, transform: { position: [Math.round(wx + 14 * Math.cos(a)), 0, Math.round(14 * Math.sin(a))] } };
});
const palace = {
  project: 'Mind Palace', schema: 1, updated_at: src.updated + 'T00:00:00Z',
  worlds: worlds.map((n, i) => ({ id: wid(n), name: n, style: styles[i % 3], transform: { position: [i * 55, 0, 0] } })),
  places,
  assets: src.topics.map(t => ({ id: 'a_mc_' + t.id, type: 'object', representation: 'procedural', kind: t.kind, color: '#ffd76a' })),
  nodes: src.topics.map(t => ({ id: 'n_mc_' + t.id, type: 'concept', title: t.name, description: t.blurb, tags: [t.area, 'level-101'], question: t.question, answer: t.answer, parent_id: wid(src.rooms.find(r => r.id === t.area).world), place_id: 'p_mc_' + t.area, asset_id: 'a_mc_' + t.id })),
  relationships: [
    ['growth-curves', 'fair-games', 'related_to'], ['chance-and-dice', 'fair-games', 'leads_to'],
    ['chance-and-dice', 'how-sure-is-the-ai', 'reminds_me_of'], ['rubber-band-planes', 'how-sure-is-the-ai', 'related_to'],
    ['sky-and-tide-diary', 'animal-field-notebook', 'related_to'], ['cardboard-house', 'rubber-band-planes', 'related_to'],
    ['next-scene', 'character-families', 'leads_to'], ['listening-both-ways', 'next-scene', 'related_to'],
    ['where-data-lives', 'tools-that-read-tools-that-act', 'leads_to'], ['blue-beside-blue', 'sky-and-tide-diary', 'reminds_me_of']
  ].map(([s, t, type], i) => ({ id: 'r_mc_' + (i + 1), source: 'n_mc_' + s, target: 'n_mc_' + t, type, strength: 0.6 })),
  routes: [], recall: [], proposals: []
};
fs.writeFileSync(path.join(root, 'palace/family_curiosities.json'), JSON.stringify(palace, null, 1) + '\n');
console.log(`${src.topics.length} topics, ${places.length} rooms, ${worlds.length} worlds`);
