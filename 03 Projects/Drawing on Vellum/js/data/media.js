/* Drawing on Vellum: the files of a project: pictures, the pages of prints, recordings. A file is on the device first,
   under its record's id, and goes to the private bucket at its `path` once signed in. A device without it gets it from
   there when it is first shown, and keeps it.
   A file 1.7.0 also uses (`shared`) stays at its old path and is never deleted. One of our own goes a week after its record
   was removed, so Undo always finds it, on this device or in another tab.                                             */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const WEEK = 7 * 86400000, MOST = 25 * 1024 * 1024, RETRY = 15000;
  const pathOf = (project, id) => `2/${project}/${id}`, ours = (path) => /^2\//.test(path || '');

  // o: { doc, device, old, cloud, edit(table, id, fields), told, fail }
  V.createMedia = function (o) {
    const { doc, device, cloud } = o;
    const making = new Set(), fresh = new Map(), asking = new Map(), missed = new Map(), refused = new Set();
    let trouble = '';

    async function write(id, blob) {
      fresh.set(id, blob);                           // shown and sent from here, even if the device has no room
      try { await device.putFile(id, blob); fresh.delete(id); trouble = ''; } catch (err) {
        const again = !!trouble;
        trouble = 'This device has no room for a picture or recording. Keep the page open until it is saved.';
        if (!again) o.fail(new Error(trouble));
      }
      o.told();
    }
    // put(blob, { id, sheet, kind, tx, ... }) gives the record. With tx it is part of that change and is given at once;
    // without, it is a change of its own and a promise. Other fields (ms, name) are kept in the record.
    function put(blob, how) {
      const { tx, ...fields } = how, id = fields.id || V.uid('m'), project = doc.project();
      const record = Object.assign({ kind: 'picture', mime: blob.type || 'application/octet-stream', bytes: blob.size, path: pathOf(project.id, id) }, fields, { id });
      missed.delete(id);
      const saving = write(id, blob);
      if (tx) return tx.put('media', record);
      const out = doc.change(record.kind === 'recording' ? 'Recording' : 'Add a file', (t) => t.put('media', record), { undo: false });
      return saving.then(() => out);
    }
    // A recording that is still being made: on the device as far as it goes, and sent when it is finished.
    const grow = (id, blob) => { making.add(id); return write(id, blob); };
    async function finish(id, blob) {
      if (blob && blob.size) { await write(id, blob); await o.edit('media', id, { bytes: blob.size, sent: null }); }
      making.delete(id);
    }
    // The file as a Blob, or null when it cannot be had now (offline, signed out, or not sent by the device that has it).
    function get(id) {
      if (fresh.has(id)) return Promise.resolve(fresh.get(id));
      if (missed.has(id) && Date.now() - missed.get(id) < RETRY) return Promise.resolve(null);
      if (!asking.has(id)) asking.set(id, find(id).then((blob) => { if (!blob) missed.set(id, Date.now()); return blob; }).finally(() => asking.delete(id)));
      return asking.get(id);
    }
    // What 1.7.0 kept on this device.
    const before = (r) => (r.shared || r.from17 ? o.old.get(`${r.kind === 'recording' ? 'audio' : 'pic'}:${r.id}`) : Promise.resolve(null));
    async function find(id) {
      const here = await device.file(id).catch(() => null);
      if (here) return here;
      const r = doc.get('media', id) || await device.get('media', id);
      if (!r || r.deleted) return null;
      let blob = await before(r);
      const paths = [r.path, r.from17 && r.from17.path].filter(Boolean);
      for (const path of paths) if (!blob && cloud.signedIn()) blob = await cloud.download(path).catch(() => null);
      if (blob) await device.putFile(id, blob).catch(() => {});      // no room: it is fetched again next time
      return blob;
    }
    const inSet = (s, id) => !!s.set && s.set.pages.some((p) => p.id === id || id === `${p.id}-s` || id === `${p.id}-t`);
    const used = (id) => doc.all('items').some((i) => i.media === id) || doc.all('sheets').some((s) => inSet(s, id));
    // Takes the record away, unless something still shows it: remove the item first. The file follows in a week.
    function remove(tx, id) {
      const r = tx.get('media', id);
      if (!r || used(id)) return false;
      tx.remove('media', id);
      discard([r], WEEK).catch(o.fail);
      return true;
    }
    async function discard(records, after) {
      const list = (await device.pref('purge')) || [], had = new Set(list.map((p) => p.id));
      const add = records.filter((r) => !had.has(r.id)).map((r) => ({ id: r.id, path: ours(r.path) ? r.path : '', after: Date.now() + after }));
      if (add.length) await device.setPref('purge', list.concat(add));
    }
    // Removes the files whose week is over, unless Undo brought the record back.
    async function tidy() {
      const list = (await device.pref('purge')) || [], due = list.filter((p) => p.after <= Date.now() && (!p.path || cloud.signedIn())), done = new Set();
      for (const p of due) {
        const r = doc.get('media', p.id) || await device.get('media', p.id);
        if (r && !r.deleted) { done.add(p.id); continue; }
        if (p.path) await cloud.removeFile(p.path);
        await device.dropFile(p.id);
        done.add(p.id);
      }
      if (done.size) await device.setPref('purge', ((await device.pref('purge')) || []).filter((p) => !done.has(p.id)));
    }
    // Sends the files the bucket does not have. One it will not take is left here and does not hold up the others.
    async function send() {
      let any = false;
      for (const r of await device.table('media')) {
        if (r.deleted || r.sent || r.local || r.shared || !ours(r.path) || refused.has(r.id) || making.has(r.id)) continue;
        const blob = fresh.get(r.id) || await device.file(r.id) || await before(r);
        if (!blob) continue;                         // on the device that made it
        if (blob.size > MOST) {
          await o.edit('media', r.id, { local: true });
          o.fail(new Error('A file over 25 MB stays on this device only. Use “Save a copy” to take it elsewhere.'));
          continue;
        }
        try { await cloud.upload(r.path, blob); } catch (err) {
          if (err.why !== 'refused') throw err;
          refused.add(r.id);
          o.fail(new Error(`A file could not be sent: ${err.message} It is kept on this device.`));
          continue;
        }
        await o.edit('media', r.id, { sent: true });
        any = true;
      }
      return any;
    }
    return { put, grow, finish, get, remove, discard, tidy, send, pathOf, trouble: () => trouble, unsent: () => refused.size, retry: () => { missed.clear(); refused.clear(); } };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
