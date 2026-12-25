/* Drawing on Vellum: the projects: open one, start one, name it, put it away, delete it, and bring over those of 1.7.0. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const open = (app, id) => app.data.openProject(id).then((p) => { app.ui.toast(`“${p.name}” is open.`); });
  const nameOf = (app, id) => (app.data.projects().find((p) => p.id === id) || app.doc.project()).name;

  async function make(app) {
    const name = await app.ui.prompt({ text: 'Name of the new project', yes: 'Start', hint: 'You can change it later. Left empty, it gets a number.' });
    if (name === null) return;
    const p = await app.data.newProject(name);
    app.ui.toast(`“${p.name}” is open, with one empty sheet and a 3-D view.`);
  }
  async function rename(app, id) {
    const at = id || app.doc.project().id, name = await app.ui.prompt({ text: 'Name of this project', value: nameOf(app, at), yes: 'Rename' });
    if (name && name.trim()) await app.data.rename(at, name);
  }
  async function archive(app, id, on) {
    const at = id || app.doc.project().id, name = nameOf(app, at);
    await app.data.archive(at, on);
    app.ui.toast(on === false ? `“${name}” is back in the list.` : `“${name}” is archived. It is kept, under Archived in Projects.`);
  }
  async function remove(app, id) {
    const at = id || app.doc.project().id, name = nameOf(app, at), got = await app.data.readProject(at);
    if (!got) return;
    const n = got.records.sheets.length, where = app.data.signedIn() ? 'on every device and in the database' : 'on this device';
    const text = `Delete “${name}”? Its ${n} ${n === 1 ? 'sheet' : 'sheets'} and everything on them go, ${where}. This cannot be undone.`;
    const answer = await app.ui.ask({ text, yes: 'Delete', danger: true, more: [{ id: 'archive', name: 'Archive instead' }] });
    if (answer === 'archive') { await archive(app, at); return; }
    if (answer !== true) return;
    await app.data.remove(at);
    app.ui.toast(`“${name}” is deleted.`);
  }

  // ---------- from 1.7.0 ----------
  async function bring(app, ids) {
    const { ui, data } = app;
    ui.toast('Bringing your projects over…');
    const { brought, partly } = await data.from17.bring(ids);
    const said = [];
    if (brought.length) said.push(`${brought.length} ${brought.length === 1 ? 'project is' : 'projects are'} here. V1.7.0 still has its own.`);
    if (partly.length) said.push(`${partly.map((n) => `“${n}”`).join(', ')} is not all on this device. Sign in first, then bring it over.`);
    ui.toast(said.join(' ') || 'There was nothing to bring over.');
    if (brought.length && !(app.doc.project() && data.exists(app.doc.project().id))) await data.openProject((brought.find((p) => !p.archived) || brought[0]).id);
  }
  const about = (p) => [`${p.sheets} ${p.sheets === 1 ? 'sheet' : 'sheets'}`, p.archived && 'archived', p.here && 'already here', p.deleted && 'deleted here before',
    p.untouched && 'the example, as it came', p.partly && 'sign in to bring it'].filter(Boolean).join(' · ');
  async function choose(app) {
    const { ui, data } = app, h = ui.el, list = await data.from17.list(), can = (p) => !p.here && !p.partly;
    if (!list.some(can)) { await ui.ask({ text: nothing(app, list), yes: 'Close', no: 'Not now' }); return; }
    ui.dialog({ title: 'Bring over from V1.7.0', make(el, close) {
      const boxes = list.map((p) => h('input', { type: 'checkbox', value: p.id, checked: can(p) && !p.untouched && !p.deleted, disabled: !can(p) }));
      const go = h('button', { class: 'btn main', click() { close(); bring(app, boxes.filter((b) => b.checked).map((b) => b.value)).catch(app.fail); } }, 'Bring them over');
      const count = () => { go.disabled = !boxes.some((b) => b.checked); };
      const row = (p, i) => h('label', null, boxes[i], h('span', null, p.name, h('small', null, about(p))));
      el.append(h('p', null, 'The projects are copied here. V1.7.0 keeps its own, and goes on working.'),
        h('div', { class: 'choices', change: count }, list.map(row)), h('div', { class: 'answers' }, go));
      count();
    } });
  }
  function nothing(app, list) {
    if (list.some((p) => p.partly)) return 'The projects of V1.7.0 are not all on this device. Sign in, then bring them over.';
    if (list.length) return 'Every project of V1.7.0 is here already.';
    return `There are no projects of V1.7.0 on this device.${app.data.signedIn() ? '' : ' Sign in to look in the database too.'}`;
  }
  // Asked once, when there is nothing here yet and something there.
  async function offer(app) {
    const { ui, data } = app;
    if (data.prefs.get('asked17') || data.projects().length) return;
    const list = (await data.from17.list()).filter((p) => !p.here && !p.deleted && !p.partly && !p.untouched);
    if (!list.length || data.projects().length) return;
    data.prefs.set('asked17', true);
    const there = list.length === 1 ? `There is “${list[0].name}”.` : `There are ${list.length}.`;
    const text = `Bring over your projects from 1.7.0?\n${there} V1.7.0 keeps its own. You can do this later, under Projects.`;
    if (await ui.ask({ text, yes: 'Bring them over', no: 'Not now' })) await bring(app, list.map((p) => p.id));
  }

  // ---------- the panel ----------
  function when(iso) {
    const d = new Date(iso), year = d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
    return Number.isNaN(+d) ? '' : `Changed ${d.toLocaleDateString([], { day: 'numeric', month: 'short', year })}`;
  }
  function more(app, p, where) {
    const does = (fn) => () => fn(app, p.id).catch(app.fail);
    app.ui.menu(where, [{ name: 'Rename', icon: 'rename', run: does(rename) },
      p.archived && { name: 'Take out of the archive', icon: 'restore', run: () => archive(app, p.id, false).catch(app.fail) },
      !p.archived && { name: 'Archive', icon: 'archive', run: does(archive) },
      { name: 'Delete', icon: 'delete', run: does(remove) }]);
  }
  function panel(app, el) {
    const { ui, data } = app, h = ui.el, box = h('div', { class: 'projects' });
    const row = (p) => {
      const now = p.id === app.doc.project().id;
      const go = () => { if (!now) open(app, p.id).catch(app.fail); };
      return h('div', { class: 'one' },
        h('button', { class: 'row', 'aria-current': now ? 'true' : null, click: go }, h('span', null, p.name, h('small', null, now ? 'Open now' : when(p.updated)))),
        h('button', { class: 'plain', 'aria-label': `More for ${p.name}`, 'aria-haspopup': 'menu', click: (e) => more(app, p, e.currentTarget) }, ui.icon('more')));
    };
    const example = (e) => h('div', { class: 'one' },
      h('button', { class: 'row', click: () => data.openExample(e.id).catch(app.fail) }, h('span', null, e.name, h('small', null, 'An example to try'))));
    const press = (id) => {
      const c = V.commands.get(id);
      return c && h('button', { class: 'btn', 'data-command': id, click: () => app.run(id) }, ui.icon(c.icon), c.name);
    };
    const refresh = ui.live(box, () => [data.projects(), app.doc.project() && app.doc.project().id], () => {
      const all = data.projects(), here = all.filter((p) => !p.archived), away = all.filter((p) => p.archived);
      return [...here.map(row), !here.length && h('p', { class: 'soft' }, 'No projects yet. Draw on the example, or start a new one.'),
        away.length ? ui.group({ id: 'p.away', name: 'Archived', now: String(away.length), kids: away.map(row) }) : null,
        ui.group({ id: 'p.examples', name: 'Examples', now: '', kids: data.examples().map(example) })];
    });
    const files = [ui.phone() ? null : press('prints.import')].concat(V.commands.list()
      .filter((c) => c.group === 'file' && !c.on && !['project.new', 'prints.import'].includes(c.id) && (!ui.phone() || c.phone)).map((c) => press(c.id)));
    el.append(press('project.new'), box, h('h3', null, 'Files'), h('div', { class: 'acts' }, files));
    return refresh;
  }

  V.command({ id: 'project.new', name: 'New project', icon: 'plus', group: 'file', run: make,
    help: 'Starts a project with one empty sheet and a 3-D view. The one that is open is kept.' });
  V.command({ id: 'project.rename', name: 'Rename the project', icon: 'rename', group: 'file', run: (app) => rename(app), help: 'Gives the open project another name.' });
  V.command({ id: 'project.archive', name: 'Archive the project', icon: 'archive', group: 'file', when: (app) => app.data.exists(app.doc.project().id), run: (app) => archive(app),
    help: 'Takes the open project off the list and keeps it. Bring it back from Archived, under Projects.' });
  V.command({ id: 'project.delete', name: 'Delete the project', icon: 'delete', group: 'file', when: (app) => app.data.exists(app.doc.project().id), run: (app) => remove(app),
    help: 'Deletes the open project and everything in it, after asking.' });
  V.command({ id: 'project.bring', name: 'Bring over from V1.7.0', icon: 'history', group: 'file', phone: true, run: choose,
    help: 'Copies projects made in V1.7.0 to here, those that are not here yet. V1.7.0 is not changed.' });
  V.feature({ id: 'projects', start(app) { app.data.on('ready', () => offer(app).catch(app.fail)); },
    panel: { icon: 'projects', name: 'Projects', order: 5, make: panel, help: 'Every project: open, start, name, archive or delete one.' } });
})(typeof window !== 'undefined' ? window : globalThis);
