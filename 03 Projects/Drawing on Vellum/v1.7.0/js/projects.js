/* Drawing on Vellum: named projects. A project is one board and one model in the database, with the same id;
   its sheets are <id>-A, <id>-view and so on. Pure, so Node can test it. A list entry is
   { id, name, inDb, rename } where rename means the name has not reached the database yet. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const FIRST = 'blank';                                   // the id kept so work saved on a device is not lost
  const isExample = (id) => id !== FIRST && !!(V.SEEDS && V.SEEDS[id]);
  // No hyphen: a sheet id is <project>-<letter>.
  const newProjectId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const cleanName = (text) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  function projectList(kept) {
    const list = (kept || []).filter((p) => p && /^[a-z0-9]+$/i.test(p.id) && !isExample(p.id)).map((p) => Object.assign({}, p));
    if (!list.some((p) => p.id === FIRST)) list.unshift({ id: FIRST, name: 'First project', inDb: false });
    // Two devices can each put away the other's last project: there is always one to open.
    if (!list.some((p) => !p.archived && !p.deleted)) list.push({ id: newProjectId(), name: nextName(list), inDb: false });
    return list;
  }
  const projectName = (list, id) => (isExample(id) ? V.SEEDS[id].name : ((list || []).find((p) => p.id === id) || {}).name || 'Project');
  function nextName(list) {
    let n = list.length + 1;
    while (list.some((p) => p.name === `Project ${n}`)) n++;
    return `Project ${n}`;
  }
  // What the database says about a project being archived or deleted. Deleted wins; else the later change.
  function takeFlags(p, view) {
    const v = view || {};
    if (v.deleted) { if (!p.deleted) Object.assign(p, { deleted: true, rename: false, flag: false }); return; }
    if ((v.archAt || '') > (p.archAt || '')) Object.assign(p, { archived: !!v.archived, archAt: v.archAt, flag: false });
  }
  // rows are vl_boards rows { id, name, view }. The database's name wins, unless a new name here is still waiting.
  function mergeProjects(list, rows) {
    const out = projectList(list);
    const there = new Map((rows || []).filter((r) => !isExample(r.id) && /^[a-z0-9]+$/i.test(r.id)).map((r) => [r.id, r]));
    for (const p of out) {
      const row = there.get(p.id);
      p.inDb = !!row;
      if (row && !p.rename && row.name && !(p.id === FIRST && row.name === 'New invention')) p.name = row.name;
      if (row) takeFlags(p, row.view);
      there.delete(p.id);
    }
    for (const r of there.values()) { const p = { id: r.id, name: r.name || 'Project', inDb: true }; takeFlags(p, r.view); out.push(p); }
    return projectList(out);
  }
  Object.assign(V, { FIRST_PROJECT: FIRST, isExample, newProjectId, cleanName, projectList, projectName, nextName, mergeProjects });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
