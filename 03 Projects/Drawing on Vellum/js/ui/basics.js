/* Drawing on Vellum: the few commands that belong to no feature: undo, redo, the toolchest; and what a tool or command is
   called on a button, wherever it is shown. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.command({
    id: 'app.undo',
    name: 'Undo',
    icon: 'undo',
    group: 'item',
    keys: ['Ctrl+Z'],
    repeats: true,
    when: (app) => !!app.doc.canUndo() || app.board.drawing(),
    help: 'Takes back the last thing you did. Press it again to go further back.',
    run: (app) => {
      if (app.board.drawing()) {
        app.board.drop(); // the line in the middle of being drawn, and no more
        return;
      }
      const what = app.doc.undo();
      if (what) app.toast(`Undone: ${what.charAt(0).toLowerCase()}${what.slice(1)}`);
    },
  });
  V.command({
    id: 'app.redo',
    name: 'Redo',
    icon: 'redo',
    group: 'item',
    keys: ['Ctrl+Shift+Z', 'Ctrl+Y'],
    repeats: true,
    when: (app) => !!app.doc.canRedo(),
    help: 'Does again what you took back with Undo.',
    run: (app) => {
      const what = app.doc.redo();
      if (what) app.toast(`Done again: ${what.charAt(0).toLowerCase()}${what.slice(1)}`);
    },
  });
  V.command({
    id: 'app.tools',
    name: 'Tools',
    icon: 'tools',
    group: 'app',
    keys: ['C'],
    help: 'Opens the toolchest: every tool and command, in groups. A star puts one on the side of the page.',
    run: (app) => app.ui.chest(),
  });

  const GROUPS = [
    ['draw', 'Draw'],
    ['draft', 'Draft'],
    ['edit', 'Pick and change'],
    ['item', 'What you picked'],
    ['sheet', 'Sheets'],
    ['insert', 'Put on a sheet'],
    ['print', 'Prints'],
    ['model', 'Model and cuts'],
    ['ai', 'Talk and AI'],
    ['look', 'Look around'],
    ['file', 'Projects and files'],
    ['app', 'This page'],
  ];
  // A tool ('tool:rect') or a command ('sheet.fold') as one thing: { id, name, short, icon, help, keys, group, tool, on, can }.
  function thing(app, id) {
    const tool = id.startsWith('tool:'),
      o = tool ? V.commands.tool(id.slice(5)) : V.commands.get(id);
    if (!o) return null;
    return {
      id,
      tool,
      o,
      name: o.name,
      short: o.short || o.name,
      icon: o.icon || 'more',
      help: o.help,
      keys: o.keys || [],
      group: o.group || 'app',
      phone: !!o.phone,
      on: () => (tool ? app.session.get().tool === o.id : !!(o.active && o.active(app))),
      toggles: tool || !!o.active,
      can: () => tool || V.commands.can(app, id),
    };
  }
  V.things = {
    GROUPS,
    of: thing,
    all: (app) =>
      V.commands
        .tools()
        .map((t) => thing(app, `tool:${t.id}`))
        .concat(
          V.commands
            .list()
            .map((c) => thing(app, c.id))
        ),
    groupName: (g) => (GROUPS.find((q) => q[0] === g) || [g, 'Other'])[1],
  };
})(typeof window !== 'undefined' ? window : globalThis);
