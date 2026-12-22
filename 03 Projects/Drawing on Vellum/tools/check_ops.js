// Checks an AI's proposed operations against the model and prints the SQL that saves them as proposals.
// Run: node tools/check_ops.js ops.json reply.json <sheet id> [--round name]
//   ops.json    the rows of vl_ops for the model (id, seq, status, rev, author, sheet_id, op)
//   reply.json  { "reply": "...", "operations": [ ... ] }
// It writes nothing and never marks anything accepted: that is the person's button.
'use strict';
const fs = require('fs');
const V = require('../js/model.js');
require('../js/derive.js');
require('../js/ink.js');

// A new wall that ends inside a window or door of another wall is allowed, but almost certainly a mistake.
function warnings(model, ops) {
  const out = [];
  for (const op of ops.filter((o) => o.op === 'add_wall')) {
    const wall = model.walls.find((w) => w.id === op.id);
    if (!wall) continue;
    for (const other of model.walls.filter((w) => w.id !== wall.id)) {
      const a = V.along(other);
      for (const end of [wall.start, wall.end]) {
        const s = (end[0] - other.start[0]) * a.dir[0] + (end[1] - other.start[1]) * a.dir[1];
        const off = (end[0] - other.start[0]) * a.nrm[0] + (end[1] - other.start[1]) * a.nrm[1];
        if (Math.abs(off) > other.thickness / 2 + 0.5) continue;
        for (const o of V.openingsOf(model, other)) if (s > o.offset - wall.thickness / 2 && s < o.offset + o.width + wall.thickness / 2) out.push(`${wall.id} runs into ${o.kind} ${o.id} in ${other.id}`);
      }
    }
  }
  return out;
}

function quote(text) {
  let tag = 'vl';
  while (text.includes(`$${tag}$`)) tag += 'x';
  return `$${tag}$${text}$${tag}$`;
}

function build(entries, replyText, sheet, round) {
  const model = V.withProposals(entries).model;
  const r = V.readReply(model, replyText);
  const after = r.ops.reduce((m, op) => V.applyOp(m, op), model);
  const warn = warnings(after, r.ops);
  let seq = entries.reduce((m, e) => Math.max(m, e.seq), 0);
  const batch = round || `ai-${Date.now().toString(36)}`;
  const rows = r.ops.map((op, i) => `  (${quote(`${batch}-${i + 1}`)}, 'room-1', ${++seq}, 'proposed', ${quote(batch)}, 'ai', ${quote(sheet)}, ${quote(JSON.stringify(op))}::jsonb)`);
  const reply = [r.reply, ...r.refused.map((x) => `Could not build ${x}.`), ...warn.map((x) => `Check: ${x}.`)].filter(Boolean).join(' ');
  const sql = [
    rows.length ? `insert into public.vl_ops (id, model_id, seq, status, batch, author, sheet_id, op) values\n${rows.join(',\n')};` : '',
    `update public.vl_sheets set status = 'read', reply = ${quote(reply)}, updated_at = now() where id = ${quote(sheet)};`,
  ].filter(Boolean).join('\n');
  return { ops: r.ops, refused: r.refused, warnings: warn, sql };
}

module.exports = { build, warnings };

if (require.main === module) {
  const [opsFile, replyFile, sheet] = process.argv.slice(2);
  const at = process.argv.indexOf('--round');
  if (!sheet) { console.error('usage: node tools/check_ops.js ops.json reply.json <sheet id> [--round name]'); process.exit(2); }
  const entries = JSON.parse(fs.readFileSync(opsFile, 'utf8'));
  const out = build(entries, fs.readFileSync(replyFile, 'utf8'), sheet, at > 0 ? process.argv[at + 1] : null);
  out.refused.forEach((x) => console.error('REFUSED', x));
  out.warnings.forEach((x) => console.error('WARNING', x));
  console.log(out.sql);
  process.exit(out.refused.length ? 1 : 0);
}
