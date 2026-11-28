/* Checks the shared storage helpers: missing keys fall back, bad JSON is reported and falls back, null removes,
   and a store that throws is reported without stopping the page. Run: node tests/store.js */
const fs = require('fs'), path = require('path');
const messages = [];
function fakeStore(throws) {
  const m = {};
  return {
    getItem: (k) => (throws ? (() => { throw new Error('blocked'); })() : (k in m ? m[k] : null)),
    setItem: (k, v) => { if (throws) throw new Error('full'); m[k] = String(v); },
    removeItem: (k) => { delete m[k]; },
    _m: m
  };
}
global.window = { MM_logError: (msg) => messages.push(msg) };
window.localStorage = fakeStore(false);
window.sessionStorage = fakeStore(false);
new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'store.js'), 'utf8'))();
const S = window.MM.store;
const checks = [];
const ok = (name, cond) => checks.push([name, !!cond]);

ok('missing key returns the fallback', S.local.get('nope', 'fb') === 'fb');
S.local.set('k', { a: 1 });
ok('a stored object reads back', S.local.get('k', null).a === 1);
window.localStorage._m['bad'] = '{not json';
ok('bad JSON returns the fallback', S.local.get('bad', 7) === 7);
ok('bad JSON is reported', messages.some((m) => m.indexOf('read bad') === 0));
S.local.set('k', null);
ok('null removes the key', !('k' in window.localStorage._m));
S.session.set('s', { t: 1 });
ok('session store works', S.session.get('s', null).t === 1);

window.localStorage = fakeStore(true);
const before = messages.length;
let threw = false;
try { S.local.set('x', 1); S.local.get('x', 'fb'); } catch (e) { threw = true; }
ok('a blocked store does not throw', !threw);
ok('a blocked store is reported', messages.length > before);

const failed = checks.filter((c) => !c[1]).map((c) => c[0]);
if (failed.length) console.error('failed:', failed);
console.log(failed.length ? 'FAIL' : 'store checks passed (' + checks.length + ')');
process.exit(failed.length ? 1 : 0);
