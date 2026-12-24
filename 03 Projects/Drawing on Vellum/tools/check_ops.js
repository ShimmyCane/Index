// Checks an AI's proposed operations against the model and prints the SQL that saves them as proposals.
// Run: node tools/check_ops.js ops.json reply.json <project id> <sheet numbers read, e.g. A,B or A1,A1.1> [--round name]
//   ops.json    the rows of vl2_ops for that project (id, seq, status, rev, author, sheet_id, op)
//   reply.json  { "reply": "...", "operations": [ ... ] }
// It writes nothing and never marks anything accepted: that is the person's button.
'use strict';
const fs = require('fs');
const V = require('../js/core/model.js');
require('../js/core/views.js');
require('../js/core/package.js');

function quote(text) {
  let tag = 'vl';
  while (text.includes(`$${tag}$`)) tag += 'x';
  return `$${tag}$${text}$${tag}$`;
}

// letters: the numbers of the sheets this reply answers. An operation's "sheet" says which one it came from.
function build(entries, replyText, project, letters, round) {
  const model = V.withProposals(entries).model;
  const r = V.package.readReply(model, replyText);
  const after = r.ops.reduce((m, op) => V.applyOp(m, op), model);
  const was = new Set(V.floating(model));
  const warn = V.floating(after).filter((id) => !was.has(id)).map((id) => `nothing is holding up ${id}`);
  let seq = entries.reduce((m, e) => Math.max(m, e.seq), 0);
  const batch = round || `ai-${Date.now().toString(36)}`;
  // A sheet keeps its id when it is renumbered, so it is found by its number, not named from it.
  const here = `project_id = ${quote(project)} and not deleted and data->>'archived' is distinct from 'true'`;
  const id = (letter) => `(select id from public.vl2_sheets where ${here} and number = ${quote(letter)} limit 1)`;
  const rows = r.ops.map((op, i) => `  (${quote(`${batch}-${i + 1}`)}, ${quote(project)}, ${++seq}, 'proposed', ${quote(batch)}, 'ai', ${id(letters.includes(op.sheet) ? op.sheet : letters[0])}, ${quote(JSON.stringify(op))}::jsonb)`);
  const reply = [r.reply, ...r.refused.map((x) => `Could not build ${x}.`), ...warn.map((x) => `Check: ${x}.`)].filter(Boolean).join(' ');
  const sql = [
    rows.length ? `insert into public.vl2_ops (id, project_id, seq, status, batch, author, sheet_id, op) values\n${rows.join(',\n')};` : '',
    `update public.vl2_sheets set data = data || jsonb_build_object('status', 'read', 'reply', ${quote(reply)}), updated_at = now() where ${here} and number in (${letters.map(quote).join(', ')});`,
  ].filter(Boolean).join('\n');
  return { ops: r.ops, refused: r.refused, warnings: warn, sql };
}

module.exports = { build };

if (require.main === module) {
  const [opsFile, replyFile, project, letters] = process.argv.slice(2);
  const at = process.argv.indexOf('--round');
  if (!letters) { console.error('usage: node tools/check_ops.js ops.json reply.json <project id> <sheet numbers, e.g. A,B> [--round name]'); process.exit(2); }
  const entries = JSON.parse(fs.readFileSync(opsFile, 'utf8'));
  const out = build(entries, fs.readFileSync(replyFile, 'utf8'), project, letters.split(','), at > 0 ? process.argv[at + 1] : null);
  out.refused.forEach((x) => console.error('REFUSED', x));
  out.warnings.forEach((x) => console.error('WARNING', x));
  console.log(out.sql);
  process.exit(out.refused.length ? 1 : 0);
}
