/* Drawing on Vellum: what a sheet is, from what was said. "This is a plan", "sheet B is a side elevation", "Front view."
   Only a sentence that names the sheet counts, so "the plan is to add a perch" defines nothing. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TYPE = '(' + [
    '(?:reflected[ -])?ceiling[ -]plan', 'rcp', 'detail', 'section', 'sketch',
    '(?:(?:front|top|(?:left |right )?side)[ -])?(?:floor[ -])?(?:plan(?![ -]+to\\b)|elevation)(?:[ -]view)?',
    '(?:front|top|(?:left |right )?side)[ -]view', 'top[ -]down(?:[ -]view)?', '(?:front|side)(?=\\s*(?:[.,;:!?]|$))',
  ].join('|') + ')';
  const NUMBER = '[a-z]\\d{0,3}(?:\\.\\d{1,3})*';
  const IS = [
    '\\bthis(?: one| sheet| page| drawing)? is', "\\bit(?:'s| is)", "\\bhere(?:'s| is)", `\\b(?:sheet|page) ${NUMBER} is`,
    `(?:^|[.,;!?]\\s*)(?:(?:and|now|okay|so) )?${NUMBER} is`,
  ].join('|');
  const NAMING = new RegExp(`(?:${IS})\\s+(?:(?:a|an|the|my) )?${TYPE}\\b`, 'g');
  const BARE = new RegExp(`(?:^|[.;!?]\\s*)(?:(?:a|an) )?${TYPE}(?=\\s*(?:[.,;:!?]|$| of\\b))`, 'g');
  const HEARD = { bee: 'b', be: 'b', sea: 'c', see: 'c', dee: 'd' }, DIGIT = { one: '1', two: '2', three: '3' };
  const WORDS = [[/ceiling|rcp/, 'rcp'], [/section/, 'section'], [/detail/, 'detail'],
    [/side|left|right/, 'side'], [/front/, 'front'], [/plan|top/, 'plan'], [/elevation/, 'front']];

  // { kind, number, words } or null. number: the sheet it names, if it names one.
  V.readDefinition = function (text) {
    const clean = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim()
      .replace(/\b(sheet|page) (bee|be|sea|see|dee)\b/g, (m, s, l) => `${s} ${HEARD[l]}`)
      .replace(/\b(sheet|page) ([a-z]) (one|two|three|\d)\b/g, (m, s, l, d) => `${s} ${l}${DIGIT[d] || d}`);
    const found = [...clean.matchAll(NAMING), ...clean.matchAll(BARE)].sort((x, y) => x.index - y.index), hit = found[found.length - 1];
    if (!hit) return null;
    const kind = (WORDS.find(([re]) => re.test(hit[1])) || [0, 'sketch'])[1];
    const named = new RegExp(`(?:sheet|page) (${NUMBER})\\b`).exec(clean)
      || new RegExp(`(?:^|[.,;!?]\\s*)(?:(?:and|now|okay|so) )?(${NUMBER}) is\\b`).exec(clean);
    return { kind, number: named ? named[1].toUpperCase() : null, words: hit[0].replace(/^[.,;!?]\s*/, '') };
  };
  // The fields that make a sheet a plan, a section and so on. A name of its own is kept; an empty sheet is fitted to the model.
  V.defineAs = function (sheet, kind, how, model, empty) {
    const was = V.sheets.KINDS[sheet.kind], now = V.sheets.KINDS[kind], own = sheet.name && (!was || sheet.name !== was.name);
    const out = { kind, definedBy: how, name: own ? sheet.name : now.name };
    if (now.view && model.parts.length) {
      out.model = true;
      if (empty && !sheet.placed && !sheet.liesOn) out.window = V.views.windowFor(model, Object.assign({}, sheet, { kind }));
    }
    return out;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
