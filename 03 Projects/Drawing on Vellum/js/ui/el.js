/* Drawing on Vellum: makes one element. V.el('button', { class: 'x', 'aria-label': 'Fold', click: fn }, 'Fold')
   An attribute that is a function listens for that event (click or onclick). false, null and undefined are left out.
   `text`, `value`, `checked`, `disabled`, `style` (words or an object) and `data` ({ id: 1 }) do what they say. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const PROPS = new Set(['value', 'checked', 'selected', 'disabled', 'hidden', 'htmlFor', 'textContent', 'className', 'tabIndex', 'readOnly', 'multiple']);
  function set(e, name, v) {
    if (v === null || v === undefined) return;
    if (typeof v === 'function') {
      e.addEventListener(name.replace(/^on/, '').toLowerCase(), v);
      return;
    }
    if (name === 'on') {
      for (const [k, fn] of Object.entries(v)) e.addEventListener(k, fn);
      return;
    }
    if (name === 'text') {
      e.textContent = v;
      return;
    }
    if (name === 'data' && typeof v === 'object') {
      for (const [k, q] of Object.entries(v)) if (q !== undefined && q !== null) e.dataset[k] = q;
      return;
    }
    if (name === 'style' && typeof v === 'object') {
      for (const [k, q] of Object.entries(v))
        if (k.startsWith('--')) e.style.setProperty(k, q);
        else e.style[k] = q;
      return;
    }
    if (PROPS.has(name)) {
      e[name] = v;
      return;
    }
    if (v === false) {
      if (name.startsWith('aria-')) e.setAttribute(name, 'false');
      return;
    }
    e.setAttribute(name, v === true ? (name.startsWith('aria-') ? 'true' : '') : v);
  }
  V.el = function (tag, attrs, ...kids) {
    const e = root.document.createElement(tag),
      late = [];
    if (tag === 'button') e.type = 'button';
    for (const [k, v] of Object.entries(attrs || {}))
      if (k === 'value') late.push([k, v]);
      else set(e, k, v);
    e.append(...kids.flat(3).filter((k) => k !== null && k !== undefined && k !== false && k !== true));
    for (const [k, v] of late) set(e, k, v); // a select has its options by now; a range its least and most
    return e;
  };
})(typeof window !== 'undefined' ? window : globalThis);
