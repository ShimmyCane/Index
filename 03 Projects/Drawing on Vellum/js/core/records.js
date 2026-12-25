/* Drawing on Vellum: every saved thing is a record, { id, updated, deleted, ... }, in one of these tables. In the
   code a record is flat. In the database a few fields are columns and the rest is in `data`, so a new field needs no
   change to the database. A record is never altered: change it through the document (state/document.js). Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // name: the table. cols: field -> column. never: what goes in a column that may not be empty. local: the project's records are loaded and saved together.
  const TABLES = {
    projects: { name: 'vl2_projects', cols: { name: 'name' }, never: { name: '' } },
    sheets: { name: 'vl2_sheets', cols: { project: 'project_id', number: 'number', name: 'name', kind: 'kind' } },
    items: { name: 'vl2_items', cols: { project: 'project_id', sheet: 'sheet_id', kind: 'kind' } },
    ops: { name: 'vl2_ops', never: { author: 'ai' }, cols: {
      project: 'project_id', seq: 'seq', status: 'status', rev: 'rev', batch: 'batch', author: 'author', sheet: 'sheet_id', op: 'op'
    } },
    words: { name: 'vl2_words', cols: { project: 'project_id', sheet: 'sheet_id', text: 'text' } },
    media: { name: 'vl2_media', cols: { project: 'project_id', sheet: 'sheet_id', kind: 'kind', mime: 'mime', path: 'path' } },
    notes: { name: 'vl2_notes', cols: { project: 'project_id', sheet: 'sheet_id', body: 'body', status: 'status' } },
    usage: { name: 'vl2_usage', cols: { device: 'device', day: 'day', command: 'command', uses: 'uses' }, never: { uses: 0 } },
    keys: { name: 'vl2_key_profiles', cols: { name: 'name' } },
  };
  // Kept with a project; the others belong to the owner as a whole.
  const IN_PROJECT = ['sheets', 'items', 'ops', 'words', 'media', 'notes'];
  const ALWAYS = new Set(['id', 'updated', 'deleted']);

  function toRow(table, record) {
    const { cols, never = {} } = TABLES[table], row = { id: record.id, updated_at: record.updated, deleted: !!record.deleted, data: {} };
    for (const [field, col] of Object.entries(cols)) row[col] = record[field] !== undefined ? record[field] : never[field] !== undefined ? never[field] : null;
    for (const [k, v] of Object.entries(record)) if (!ALWAYS.has(k) && !cols[k] && v !== undefined) row.data[k] = v;
    return row;
  }
  function fromRow(table, row) {
    const out = Object.assign({}, row.data, { id: row.id, updated: row.updated_at });
    if (row.deleted) out.deleted = true;
    for (const [field, col] of Object.entries(TABLES[table].cols)) if (row[col] !== null && row[col] !== undefined) out[field] = row[col];
    return out;
  }
  // What is left of a deleted record: enough to tell other devices, and nothing of what it held.
  function tombstone(table, record, updated) {
    const out = { id: record.id, updated, deleted: true };
    for (const f of ['project', 'sheet', 'number', 'kind', 'seq', 'status', 'rev', 'op', 'path', 'device', 'day', 'command']) {
      if (TABLES[table].cols[f] && record[f] !== undefined) out[f] = record[f];
    }
    return out;
  }
  // Two copies of one record: the later change wins; a tie goes to the deleted one, then to theirs.
  function newer(mine, theirs) {
    if (!mine) return theirs;
    const a = Date.parse(mine.updated) || 0, b = Date.parse(theirs.updated) || 0;
    if (a !== b) return a > b ? mine : theirs;
    return mine.deleted && !theirs.deleted ? mine : theirs;
  }
  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

  V.records = { TABLES, IN_PROJECT, toRow, fromRow, tombstone, newer };
  V.uid = uid;
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
