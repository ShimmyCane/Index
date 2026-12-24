/* Drawing on Vellum: bringing projects over from 1.7.0. It reads what 1.7.0 kept on this device and, signed in, its rows in
   the database, and adds them as projects here. It only reads them: 1.7.0 opens and works as before.                 */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // A shortcut of 1.7.0, and the command or tool that does it now. The others are kept with the profile, unused.
  const SHORTCUTS = Object.assign({
    'tool:hand': 'tool:move', 'tool:scale': 'tool:measure', 'do:talk': 'talk', 'do:undo': 'app.undo', 'do:redo': 'app.redo',
    'do:fit': 'look.fit', 'do:zoomin': 'look.in', 'do:zoomout': 'look.out',
    'do:full': 'look.full', 'do:next': 'sheet.next', 'do:prev': 'sheet.previous', 'do:newsheet': 'sheet.new', 'do:chest': 'app.tools',
    'do:insert': 'picture.insert', 'do:settings': 'app.settings', 'do:keys': 'app.keys', 'do:help': 'app.help', 'do:fold': 'sheet.fold', 'do:flip': 'tool:shade',
  }, Object.fromEntries(
    ['pencil', 'erase', 'hb', 'h2', 'b2', 'fine', 'bold', 'marker', 'select', 'cpen', 'text', 'dim', 'hatch', 'lens', 'shield'].map((t) => [`tool:${t}`, `tool:${t}`]),
  ));
  // o: { data, device, cloud, old }
  V.createOld = function (o) {
    const { data, device, cloud, old } = o;
    async function read() {
      const prefs = (await old.get('prefs')) || {}, states = {}, listed = (prefs.projects || []).map((p) => p.id);
      const ids = new Set(listed.concat(['blank', 'birdfeeder', 'bike', prefs.invention || 'blank']));
      for (const id of ids) { const s = await old.get(`state:${id}`); if (s && s.sheets) states[id] = s; }
      let rows = null;
      if (cloud.signedIn()) {
        const all = (table) => cloud.all(`/rest/v1/${table}?select=*&order=id`);
        const [boards, sheets, ops, notes, keys] = [await all('vl_boards'), await all('vl_sheets'), await all('vl_ops'), await all('vl_notes'), await all('vl_key_profiles')];
        rows = { boards, sheets, ops, notes, keys };
      }
      const got = V.import17.fromDevice(prefs, states, rows);
      return { waiting: got.waiting, keys: got.rows.keys, projects: V.import17.convert(got.rows) };
    }
    const words = (c) => ({ id: c.project.id, name: c.project.name, archived: !!c.project.archived, sheets: c.records.sheets.length, untouched: c.untouched });
    // { projects: [{ id, name, sheets, here, deleted, untouched, partly }] }. here: it is among the projects already.
    async function list() {
      const got = await read();
      return got.projects.map((c) => {
        const id = c.project.id, deleted = data.wasDeleted(id);
        return Object.assign(words(c), { here: data.exists(id) && !deleted, deleted, partly: got.waiting.has(id) });
      });
    }
    // One deleted here and asked for again: it is new from now, or its old mark would win.
    function anew(c) {
      const now = new Date().toISOString(), fresh = (r) => Object.assign({}, r, { updated: now });
      return { project: fresh(c.project), records: Object.fromEntries(Object.entries(c.records).map(([t, l]) => [t, l.map(fresh)])) };
    }
    // Brings the named ones, those not here yet. Gives { brought: [words], partly: [names] }.
    async function bring(ids) {
      const got = await read(), out = { brought: [], partly: [] };
      for (const c of got.projects) {
        const id = c.project.id, gone = data.wasDeleted(id);
        if (!ids.includes(id) || (data.exists(id) && !gone)) continue;
        if (got.waiting.has(id)) { out.partly.push(c.project.name); continue; }
        const it = gone ? anew(c) : c;
        await data.add(it.project, it.records);
        out.brought.push(words(c));
        await keep(it.records.media);
      }
      const had = new Set(data.keys.list().map((k) => k.id));
      for (const k of V.import17.profiles(got.keys, SHORTCUTS)) if (!had.has(k.id) && out.brought.length) await data.keys.save(k);
      return out;
    }
    // 1.7.0's files that are on this device come along, so they are here even if 1.7.0's own copies are cleared.
    async function keep(media) {
      for (const m of media) {
        const blob = await old.get(`${m.kind === 'recording' ? 'audio' : 'pic'}:${m.id}`);
        if (blob instanceof root.Blob && !(await device.file(m.id))) await device.putFile(m.id, blob).catch(() => {});
      }
    }
    return { list, bring };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
