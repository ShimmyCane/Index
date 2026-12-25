/* Drawing on Vellum: work that was done here on something another device deleted meanwhile. Deleted wins, but nobody's lines
   go with it unseen: the sheet comes back with them, or the project stays as a copy.
   o: { device, media, projects, save(list), show(table, records), toast }                                           */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('../core/records.js'); require('./vellumfile.js'); }
  const DRAWN = ['items', 'words', 'notes', 'media', 'ops'];
  const { IN_PROJECT } = V.records;

  V.createRescue = function (o) {
    const { device } = o;
    const after = (time) => new Date(Date.parse(time) + 1).toISOString();

    // ---------- a sheet ----------
    // Sheets that are about to be taken away here are remembered as they are.
    async function note(records) {
      const lost = [];
      for (const r of records) {
        if (!r.deleted) continue;
        const was = await device.get('sheets', r.id);
        if (was && !was.deleted && was.updated < r.updated) lost.push({ sheet: was });
      }
      if (lost.length) await device.setPref('lost', ((await device.pref('lost')) || []).filter((l) => !lost.some((q) => q.sheet.id === l.sheet.id)).concat(lost));
    }
    // Once all has come down. Deletions of lines come before the deletion of their sheet (sync.js), so a line that is still
    // there was never seen by who deleted the sheet.
    async function sheets() {
      const lost = (await device.pref('lost')) || [];
      if (!lost.length) return;
      const back = [];
      for (const l of lost) {
        const { sheet } = l, is = await device.get('sheets', sheet.id), project = o.projects.get(sheet.project);
        if (!is || !is.deleted || !project || project.deleted) continue;
        if (await drawnOn(sheet)) back.push(Object.assign({}, sheet, { updated: after(is.updated) }));
      }
      await device.setPref('lost', undefined);
      if (!back.length) return;
      await o.save(back.map((record) => ({ table: 'sheets', record })));
      o.show('sheets', back);
      const names = back.map((s) => s.number || s.name || 'A sheet').join(', ');
      o.toast(`${names} was deleted on another device, but had new work on it from here. It is back with that work.`);
    }
    async function drawnOn(sheet) {
      const all = await device.project(sheet.project);
      return ['items', 'words'].some((t) => all[t].some((r) => !r.deleted && r.sheet === sheet.id));
    }

    // ---------- a project ----------
    // Projects that are about to be taken away here are remembered whole.
    async function hold(records) {
      const held = (await device.pref('leaving')) || [], had = held.length;
      for (const r of records) {
        const was = o.projects.get(r.id);
        if (!r.deleted || !was || was.deleted || held.some((h) => h.was.id === r.id)) continue;
        held.push({ was, gone: r.updated, records: alive(await device.project(r.id)) });
      }
      if (held.length > had) await device.setPref('leaving', held);
    }
    const alive = (records) => Object.fromEntries(IN_PROJECT.map((t) => [t, records[t].filter((r) => !r.deleted)]));
    // Once all has come down: [{ id, copy }], with the copy that was made when there was work the other device never saw.
    // Its ids and times follow from the old ones, so two devices that both do this make one copy.
    async function projects() {
      const held = (await device.pref('leaving')) || [], out = [];
      for (const { was, gone, records } of held) {
        const left = alive(await device.project(was.id));
        out.push({ id: was.id, copy: DRAWN.some((t) => left[t].length) ? await copyOf(was, gone, records, left) : null });
      }
      if (held.length) await device.setPref('leaving', undefined);
      return out;
    }
    async function copyOf(was, gone, records, left) {
      const id = `${was.id}.r`, there = o.projects.get(id);
      if (there && there.deleted) return null;
      const all = Object.fromEntries(IN_PROJECT.map((t) => [t, [...new Map(records[t].concat(left[t]).map((r) => [r.id, r])).values()]]));
      const copy = V.vellumFile.renew(was, all, { id, updated: after(gone), name: (old) => `${old}.r` });
      copy.project.name = `Recovered: ${was.name || 'Project'}`.slice(0, 80);
      for (const m of all.media) {
        const blob = await o.media.get(m.id);
        if (blob) await device.putFile(copy.ids.get(m.id), blob);
      }
      const list = [{ table: 'projects', record: copy.project }];
      for (const t of IN_PROJECT) for (const record of copy.records[t]) list.push({ table: t, record });
      await o.save(list);
      return o.projects.get(id) || copy.project;
    }
    return { note, sheets, hold, projects };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
