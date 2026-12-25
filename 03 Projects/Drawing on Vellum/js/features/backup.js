/* Drawing on Vellum: a project as a file. "Save a copy" writes everything of the open project, pictures and recordings too,
   in one .vellum file (data/vellumfile.js). "Open a copy" reads it as a project of its own; what is here is not touched. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  // Gives a file to the person. On an iPad it goes to Files, by the browser's own download.
  function give(app, blob, name) {
    const url = URL.createObjectURL(blob), a = app.ui.el('a', { href: url, download: name, class: 'away' });
    root.document.body.append(a);
    a.click();
    a.remove();
    root.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function fileName(name) {
    const plain = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
    return `${plain || 'Project'} ${new Date().toISOString().slice(0, 10)}.vellum`;
  }

  async function save(app) {
    const { ui, data } = app, { project, records } = await data.readProject(app.doc.project().id), files = new Map(), missing = [];
    if (records.media.length) ui.toast('Gathering the pictures and recordings…');
    for (const m of records.media) {
      const blob = await data.media.get(m.id).catch(() => null);
      if (blob) files.set(m.id, blob); else missing.push(m);
    }
    if (missing.length) {
      const why = data.signedIn() ? 'They are on the device that made them.' : 'Sign in to bring them here first.';
      const one = missing.length === 1, text = `${missing.length} ${one ? 'file is' : 'files are'} not on this device, so the copy would be without ${one ? 'it' : 'them'}. ${why}`;
      if (!(await ui.ask({ text, yes: 'Save without them' }))) return;
    }
    give(app, await V.vellumFile.write(project, records, files), fileName(project.name));
    ui.toast(`“${project.name}” is saved as a file.`);
  }
  async function openFile(app, file) {
    const { ui, data } = app, chosen = file || (await ui.pickFile({}))[0];
    if (!chosen) return;
    const got = await V.vellumFile.read(chosen), now = new Date().toISOString();
    const { project, records, ids } = V.vellumFile.renew(got.project, got.records, { id: V.uid('p'), updated: now });
    const names = new Set(data.projects().map((p) => p.name)), base = project.name || 'Project';
    for (let n = 1; names.has(project.name); n++) project.name = `${base} (copy${n > 1 ? ` ${n}` : ''})`;
    for (const [id, blob] of got.files) await data.device.putFile(ids.get(id) || id, blob);      // the files first: a full device stops here, before there is a project
    await data.add(project, records);
    await data.openProject(project.id);
    ui.toast(`“${project.name}” is open.`);
  }

  V.command({ id: 'file.save', name: 'Save a copy', icon: 'download', group: 'file', phone: true, run: save,
    help: 'Makes one file with the whole project in it: sheets, model, pictures, prints and recordings. Keep it, or give it to someone.' });
  V.command({ id: 'file.open', name: 'Open a copy', icon: 'upload', group: 'file', phone: true, run: (app, file) => openFile(app, file instanceof root.Blob ? file : null),
    help: 'Opens a file made with “Save a copy”, as a new project. The projects you have are not changed.' });
  V.giveFile = give;
})(typeof window !== 'undefined' ? window : globalThis);
