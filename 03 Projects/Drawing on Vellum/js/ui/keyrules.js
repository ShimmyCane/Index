/* Drawing on Vellum: the rules for shortcuts. A profile holds only what differs from the standard keys, so a new command
   still arrives with its key. Pure (tests/test_keys.js). list: [{ id, keys }], every command with its standard keys. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // The browser's own, or fixed here: not to be given away.
  const RESERVED = new Set([
    'Escape',
    'Tab',
    'Shift+Tab',
    'Enter',
    'Ctrl+C',
    'Ctrl+V',
    'Ctrl+X',
    'Ctrl+A',
    'Ctrl+R',
    'Ctrl+Shift+R',
    'Ctrl+W',
    'Ctrl+T',
    'Ctrl+N',
    'Ctrl+L',
    'Ctrl+Q',
    'F5',
    'F11',
    'F12',
  ]);
  const SPOKEN = { ' ': 'Space', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down' };

  // The name of a key press, such as P, Ctrl+Shift+Z or Alt+Left. Empty while only Shift, Ctrl or Alt is down.
  function nameOf(e) {
    if (!e.key || ['Control', 'Shift', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Dead', 'Unidentified', 'Process'].includes(e.key)) return '';
    let k = e.key;
    if (e.altKey && /^(Key[A-Z]|Digit\d)$/.test(e.code || '')) k = e.code.slice(-1); // Alt changes the letter on a Mac
    k = SPOKEN[k] || (k.length === 1 ? k.toUpperCase() : k);
    const shift = e.shiftKey && (k.length > 1 || /^[A-Z]$/.test(k)); // ? and + already say Shift
    return `${e.ctrlKey || e.metaKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${shift ? 'Shift+' : ''}${k}`;
  }
  const good = (keys) => Array.isArray(keys) && keys.every((k) => typeof k === 'string');
  // id -> keys under a person's choices. A chosen key belongs to that command only. Two may share a standard key when they
  // are never possible together (the arrows on prints, and on lines).
  function effective(list, own) {
    const mine = own || {},
      chosen = new Set(),
      out = {};
    for (const { id } of list)
      if (good(mine[id])) {
        out[id] = mine[id].filter((k) => !chosen.has(k));
        out[id].forEach((k) => chosen.add(k));
      }
    for (const { id, keys } of list) if (!out[id]) out[id] = (keys || []).filter((k) => !chosen.has(k));
    return out;
  }
  const lookup = (map, key) => Object.keys(map).filter((id) => map[id].includes(key));
  function trim(list, own) {
    const std = new Map(list.map((c) => [c.id, (c.keys || []).join('\n')]));
    return Object.fromEntries(Object.entries(own || {}).filter(([id, keys]) => std.has(id) && good(keys) && keys.join('\n') !== std.get(id)));
  }
  // Gives a command one key, or none (''), taking it from whoever had it. { keys, from: [ids] }
  function assign(list, own, id, key) {
    const now = effective(list, own),
      from = key ? lookup(now, key).filter((c) => c !== id) : [],
      keys = Object.assign({}, own);
    for (const f of from) keys[f] = now[f].filter((k) => k !== key);
    keys[id] = key ? [key] : [];
    return { keys: trim(list, keys), from };
  }
  V.keyRules = { RESERVED, nameOf, effective, lookup, trim, assign };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
