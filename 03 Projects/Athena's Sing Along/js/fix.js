// Fix: nudge one held note of a take up or down by cents, for listening again. Pure: no page needed, node can load it.
// First version: the segment is resampled, so its length changes a little with the pitch (about 3% for 50 cents).
// Pitch shifting that keeps the length (PSOLA or a phase vocoder) is the next step.
(function (root) {
  'use strict';
  var Fix = {};
  // Returns a new Float32Array: the take with [from, to) (seconds) shifted by `cents`. Everything else is unchanged.
  Fix.shift = function (data, sr, from, to, cents) {
    var a = Math.max(0, Math.floor(from * sr)), b = Math.min(data.length, Math.floor(to * sr));
    if (!cents || b - a < 2) return data.slice();
    var r = Math.pow(2, cents / 1200), n = Math.floor((b - a - 1) / r) + 1, seg = new Float32Array(n), i, p, k, f;
    for (i = 0; i < n; i++) {
      p = i * r; k = Math.floor(p); f = p - k;
      var x0 = data[a + k], x1 = data[a + Math.min(k + 1, b - a - 1)];
      seg[i] = x0 + (x1 - x0) * f;
    }
    var out = new Float32Array(a + n + (data.length - b));
    out.set(data.subarray(0, a), 0); out.set(seg, a); out.set(data.subarray(b), a + n);
    return out;
  };
  // adjustments: [{ from, to, cents }] applied in order.
  Fix.apply = function (data, sr, adjustments) {
    var out = data;
    adjustments.forEach(function (adj) { if (adj.cents) out = Fix.shift(out, sr, adj.from, adj.to, adj.cents); });
    return out;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Fix; else root.Fix = Fix;
})(typeof window !== 'undefined' ? window : globalThis);
