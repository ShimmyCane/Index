/* Drawing on Vellum: the one list of commands, tools and features. A button, a key, the toolchest, tutorial mode, voice
   and the usage tracker all read it, so each thing the page can do is written once. Pure.

   V.command({ id, name, icon, help, keys: ['Ctrl+Z'], group, on: ['sheet'], when: (app) => bool, active: (app) => bool,
               run: (app, arg) => {}, or options: (app) => [...] alone: running it opens its choices })
     group: 'sheet', 'model', 'print', 'item', 'look', 'app', 'file', 'ai'. Where it is listed.
     on:    what must be picked for it to show on the picked bar: 'sheet', 'items', 'picture', 'prints', 'view', 'stack'.
     phone: true if it is offered on a phone.
   V.tool({ id, name, icon, help, keys, group: 'draw'|'draft'|'edit'|'look', ... })  see tools/tool.js for the rest.
   V.feature({ id, start: (app) => {}, paint: { under, over, table }, panel: { icon, name, make: (app, el) => refresh } }) */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const commands = new Map(), tools = new Map(), features = new Map();
  function add(map, what, o) {
    if (!o || !o.id) throw new Error(`a ${what} needs an id`);
    if (map.has(o.id)) throw new Error(`there are two of ${what} ${o.id}`);
    if (what !== 'feature' && !(o.name && o.help)) throw new Error(`${what} ${o.id} needs a name and help words`);
    map.set(o.id, o);
    return o;
  }
  V.command = (o) => add(commands, 'command', o);
  V.tool = (o) => add(tools, 'tool', o);
  V.feature = (o) => add(features, 'feature', o);
  V.commands = {
    get: (id) => commands.get(id) || null, tool: (id) => tools.get(id) || null, feature: (id) => features.get(id) || null,
    list: () => [...commands.values()], tools: () => [...tools.values()], features: () => [...features.values()],
    can(app, id) { const c = commands.get(id); return !!c && (!c.when || !!c.when(app)); },
    // Runs a command, or picks up a tool ('tool:pencil'). Counts it. Says so if it cannot be done now.
    run(app, id, arg) {
      if (id.startsWith('tool:')) { const t = tools.get(id.slice(5)); if (t) { app.session.set({ tool: t.id }); app.usage.count(id, 'pick'); } return !!t; }
      const c = commands.get(id);
      if (!c || (c.when && !c.when(app))) return false;
      app.usage.count(id);
      if (!c.run) { app.ui.choices(c); return true; }      // it has choices of its own and nothing to do at once
      try { const out = c.run(app, arg); if (out && out.catch) out.catch(app.fail); } catch (err) { app.fail(err); }
      return true;
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
