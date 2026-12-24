/* Drawing on Vellum: a project as one file, name.vellum. It is a line of words, the length of the list, the list (every
   record, as JSON, and what files follow), then the pictures, prints and recordings one after another, as they are.
   write and read are exact opposites. A file that was cut short or changed is refused, never half read. Pure
   (tests/test_vellumfile.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('../core/records.js');
  const MARK = 'Drawing on Vellum copy 1\n', DIGITS = 12, HEAD = MARK.length + DIGITS + 1;
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  function crc(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());
  const refuse = (why) => { throw new Error(`${why} Nothing was changed.`); };

  // files: Map of media id -> Blob. Gives one Blob.
  async function write(project, records, files) {
    const list = [], blobs = [];
    for (const [id, blob] of files) { list.push({ id, type: blob.type, size: blob.size, crc: crc(await bytesOf(blob)) }); blobs.push(blob); }
    const text = new TextEncoder().encode(JSON.stringify({ made: new Date().toISOString(), build: V.BUILD, project, records, files: list }));
    return new Blob([MARK, String(text.length).padStart(DIGITS, '0'), '\n', text, String(crc(text)).padStart(DIGITS, '0'), ...blobs], { type: 'application/octet-stream' });
  }
  async function read(blob) {
    const head = await blob.slice(0, HEAD).text();
    if (!head.startsWith(MARK)) {
      if (head.startsWith('Drawing on Vellum copy')) refuse('This copy was made by a later version of Drawing on Vellum. Open it there.');
      refuse('This is not a copy made by Drawing on Vellum.');
    }
    const long = Number(head.slice(MARK.length, HEAD - 1)), end = HEAD + long + DIGITS;
    if (!(long > 0) || blob.size < end) refuse('This copy is cut short, so it cannot be opened.');
    const text = await bytesOf(blob.slice(HEAD, HEAD + long));
    if (crc(text) !== Number(await blob.slice(HEAD + long, end).text())) refuse('This copy is damaged, so it cannot be opened.');
    const all = JSON.parse(new TextDecoder().decode(text)), files = new Map();
    let at = end;
    if (blob.size !== all.files.reduce((n, f) => n + f.size, end)) refuse('This copy is cut short, so it cannot be opened.');
    for (const f of all.files) {
      const part = blob.slice(at, at + f.size, f.type);
      if (crc(await bytesOf(part)) !== f.crc) refuse('A picture or recording in this copy is damaged, so it cannot be opened.');
      files.set(f.id, part);
      at += f.size;
    }
    check(all);
    return { project: all.project, records: all.records, files, made: all.made };
  }
  function check({ project, records }) {
    const named = (r) => !!r && typeof r.id === 'string', whole = (t) => Array.isArray(records[t]) && records[t].every(named);
    if (!named(project) || !records || !V.records.IN_PROJECT.every(whole)) refuse('This copy does not hold a whole project.');
  }

  // ---------- the same project under new ids, so it can lie beside the one it came from -----------------------
  const WORDS = new Set(['text', 'name', 'body', 'note', 'number', 'reply', 'definedBy', 'from17', 'kind', 'updated', 'path', 'mime']);
  function swap(value, to, key) {
    if (typeof value === 'string') return WORDS.has(key) ? value : to(value);
    if (Array.isArray(value)) return typeof value[0] === 'number' ? value : value.map((v) => swap(v, to, key));
    if (!value || typeof value !== 'object' || WORDS.has(key)) return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swap(v, to, k)]));
  }
  // o: { id: the new project's, updated, name: (id) => the new id of a record, if it is not to be a new one each time }. Gives { project, records, ids: old -> new }.
  function renew(project, records, o) {
    const ids = new Map([[project.id, o.id]]), stem = V.uid('c');
    let n = 0;
    const give = (id) => { if (!ids.has(id)) ids.set(id, o.name ? o.name(id) : `${stem}.${(n++).toString(36)}`); };
    for (const t of V.records.IN_PROJECT) for (const r of records[t]) if (!/-[st]$/.test(r.id) || t !== 'media') give(r.id);
    for (const s of records.sheets) for (const p of (s.set && s.set.pages) || []) give(p.id);
    for (const m of records.media) if (!ids.has(m.id)) { const whole = ids.get(m.id.slice(0, -2)); if (whole) ids.set(m.id, whole + m.id.slice(-2)); else give(m.id); }
    const to = (id) => ids.get(id) || id, out = {};
    for (const t of V.records.IN_PROJECT) {
      out[t] = records[t].map((r) => {
        // An operation's own ids name parts of the model; only its lines are items.
        const op = r.op && r.op.strokes ? Object.assign({}, r.op, { strokes: r.op.strokes.map(to) }) : r.op;
        const now = t === 'ops' ? Object.assign({}, r, { id: to(r.id), sheet: to(r.sheet), op }) : swap(r, to);
        if (t === 'media') { for (const k of ['sent', 'shared', 'local', 'from17']) delete now[k]; now.path = `2/${o.id}/${now.id}`; }
        if (now.sheet === undefined) delete now.sheet;
        return Object.assign(now, { project: o.id, updated: o.updated });
      });
    }
    const p = Object.assign({}, project, { id: o.id, updated: o.updated });
    delete p.example; delete p.archived;
    return { project: p, records: out, ids };
  }
  V.vellumFile = { write, read, renew, crc };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
