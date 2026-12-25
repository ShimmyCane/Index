/* Drawing on Vellum: lengths as people write them. Everything is kept in inches. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./model.js');      // formatLength lives with the model
  // "4'", "4'-6 1/2\"", "54\"", "-6". A bare number is feet, or inches when asked. null when it is not a length.
  function parseLength(text, bare) {
    const t = String(text).trim().replace(/[’′]/g, "'").replace(/[”″]/g, '"');
    const m = /^(-)?\s*(?:(\d+(?:\.\d+)?)\s*(?:'|ft\b))?\s*-?\s*(?:(\d+(?:\.\d+)?)?\s*(?:(\d+)\/(\d+))?\s*(?:"|in\b)?)?$/.exec(t);
    let n = null;
    if (/^-?\d+(\.\d+)?$/.test(t)) n = Number(t) * (bare === 'in' ? 1 : 12);
    else if (m && (m[2] || m[3] || m[4])) n = (m[1] ? -1 : 1) * ((Number(m[2]) || 0) * 12 + (Number(m[3]) || 0) + (m[4] && Number(m[5]) ? m[4] / m[5] : 0));
    return Number.isFinite(n) && Math.abs(n) <= 100000 ? n : null;
  }
  // "4' x 8'" or "48 x 96": two lengths; a single length gives [n, null]. null when neither is one.
  function parseSize(text, bare) {
    const parts = String(text).split(/\s*[x×*,]\s*/i).map((p) => parseLength(p, bare));
    if (!parts.length || parts.length > 2 || parts.some((n) => n === null)) return null;
    return [parts[0], parts.length > 1 ? parts[1] : null];
  }
  V.units = { format: V.formatLength, parse: parseLength, parseSize };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
