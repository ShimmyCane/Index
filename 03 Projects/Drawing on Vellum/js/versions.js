/* Drawing on Vellum: which version of the model a 3-D view shows, the buttons on each view, and the list of open
   notes. A version is a revision: one accept. A view follows the latest unless it was stepped back or pinned;
   then rect.ver says which version and rect.pin whether it was pinned. Both travel with the sheet. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  // The version a view shows now. One that has since been undone shows the latest until it exists again.
  function shown(rect, latest, viewRev) {
    if (rect.ver !== undefined) return Math.min(rect.ver, latest);
    return viewRev === null || viewRev === undefined ? latest : viewRev;
  }
  const plain = (rect) => { const out = Object.assign({}, rect); delete out.ver; delete out.pin; return out; };
  // One version back or forward. A pinned view takes its pin along; an unpinned one that reaches the latest follows it again.
  function step(rect, by, latest, viewRev) {
    const to = Math.min(Math.max(shown(rect, latest, viewRev) + by, 0), latest);
    if (rect.pin) return Object.assign(plain(rect), { ver: to, pin: true });
    return to === latest ? plain(rect) : Object.assign(plain(rect), { ver: to });
  }
  const pin = (rect, on, latest, viewRev) => (on ? Object.assign(plain(rect), { ver: shown(rect, latest, viewRev), pin: true }) : plain(rect));
  function label(rect, latest, viewRev) {
    if (rect.ver === undefined) return viewRev === null || viewRev === undefined ? `Latest · v${latest}` : `Looking back · v${viewRev} of v${latest}`;
    const what = `${rect.pin ? 'Pinned ' : ''}v${rect.ver}`;
    if (rect.ver > latest) return `${what} (undone) · latest is v${latest}`;
    return rect.ver === latest ? `${what} · latest` : `${what} · latest is v${latest}`;
  }

  // Notes kept here and notes from the database, newest first. remote is null when the database was not read.
  function notes(local, remote) {
    const byId = new Map((remote || []).map((n) => [n.id, Object.assign({}, n)]));
    for (const n of local) {
      if (byId.has(n.id) || (remote && n.sent)) continue;          // sent and gone from the database: gone here too
      byId.set(n.id, { id: n.id, sheet_id: n.sheet_id, body: n.body, status: n.status || 'new', created_at: n.created_at || '', unsent: !n.sent });
    }
    return [...byId.values()].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  }

  // One strip of buttons along the bottom of each 3-D view on screen. Elements are kept, so a press is never lost.
  const BUTTONS = [['back', '◀', 'One version back'], ['forward', '▶', 'One version forward'], ['pin', '📌', 'Keep this view on this version'], ['refresh', '⟳', 'Get the latest model from the database'], ['turn', 'Turn', 'Turn this pinned view'], ['centre', '⌖', 'Back to the middle of the model'], ['export', '⤓', 'Save the model as a file (DXF, GLB or JSON)'], ['lock', '🔓', 'Lock this view: no turning, zooming or moving'], ['animate', '🎬', 'Run an animation of this model on a track']];
  const set = (el, key, value) => { if (el[key] !== value) el[key] = value; };
  function bars(holder, items) {
    const doc = holder.ownerDocument, have = new Map([...holder.children].map((c) => [c.dataset.view, c]));
    for (const item of items) {
      let bar = have.get(item.id);
      have.delete(item.id);
      if (!bar) {
        bar = doc.createElement('div');
        bar.className = 'viewbar';
        bar.dataset.view = item.id;
        const said = doc.createElement('span');
        said.append(doc.createElement('b'));
        bar.append(said);
        for (const [act, text, name] of BUTTONS) {
          const b = doc.createElement('button');
          b.type = 'button';
          b.dataset.act = act;
          b.textContent = text;
          b.title = name;
          b.setAttribute('aria-label', name);
          bar.append(b);
        }
        holder.append(bar);
      }
      Object.assign(bar.style, { left: `${item.left}px`, top: `${item.bottom}px`, width: `${item.width}px` });
      set(bar.querySelector('b'), 'textContent', item.label);
      const at = (act) => bar.querySelector(`[data-act="${act}"]`);
      set(at('back'), 'disabled', !item.back);
      set(at('forward'), 'disabled', !item.forward);
      set(at('refresh'), 'disabled', item.busy);
      set(at('turn'), 'hidden', !item.turn);
      set(at('lock'), 'textContent', item.locked ? '🔒' : '🔓');
      at('lock').setAttribute('aria-pressed', String(!!item.locked));
      bar.hidden = !!item.hide;
      bar.style.transform = `translateY(-100%) scale(${item.scale || 1})`;
      bar.style.transformOrigin = 'center bottom';
      for (const act of ['centre', 'export']) set(at(act), 'hidden', item.width < 390);
      at('pin').setAttribute('aria-pressed', String(item.pinned));
    }
    for (const gone of have.values()) gone.remove();
  }

  V.versions = { shown, step, pin, label, notes, bars };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
