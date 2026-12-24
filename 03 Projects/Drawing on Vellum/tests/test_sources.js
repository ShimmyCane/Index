// node tests/test_sources.js — the Dropbox and Box ids: which file wins, what counts as a key, what the Chooser asks for
'use strict';
const assert = require('assert');
require('../js/storage_keys.js');
require('../js/sources.js');
const V = globalThis.VL, S = V.sources;
const ok = (name, fn) => { fn(); console.log('ok', name); };

ok('the committed keys file is empty', () => {
  assert.deepStrictEqual(V.storageKeys, { dropboxAppKey: '', boxClientId: '' }, 'never commit a real key by accident in a test run');
  assert.deepStrictEqual(S.ready(S.merge(V.storageKeys)), { dropbox: false, box: false }, 'no key, no buttons');
});

ok('the local file wins, blanks do not', () => {
  assert.deepStrictEqual(S.merge({ dropboxAppKey: 'abc123def456' }, { dropboxAppKey: '  ' }, null, { boxClientId: ' id9 ' }),
    { dropboxAppKey: 'abc123def456', boxClientId: 'id9' });
  assert.deepStrictEqual(S.merge({ dropboxAppKey: 'a1b2c3d4e5' }, { dropboxAppKey: 'z9y8x7w6v5' }).dropboxAppKey, 'z9y8x7w6v5');
  assert.deepStrictEqual(Object.keys(S.merge({ appSecret: 'nope', dropboxAppKey: 'abc12345' })), ['dropboxAppKey', 'boxClientId'], 'unknown names are dropped');
});

ok('only something shaped like an App key turns Dropbox on', () => {
  assert.strictEqual(S.looksLikeKey('k3x9q2w7e5r1t8y'), true);
  assert.strictEqual(S.looksLikeKey('https://www.dropbox.com/developers/apps'), false);
  assert.strictEqual(S.looksLikeKey('my key'), false);
  assert.strictEqual(S.looksLikeKey(''), false);
  assert.strictEqual(S.ready({ dropboxAppKey: 'k3x9q2w7e5r1t8y', boxClientId: 'x' }).box, false, 'Box waits for its server step');
});

ok('the local keys file is only looked for on a local server', () => {
  assert.strictEqual(S.isLocal({ protocol: 'file:', hostname: '' }), false, 'a missing script from disk is a console error');
  assert.strictEqual(S.isLocal({ protocol: 'http:', hostname: 'localhost' }), true);
  assert.strictEqual(S.isLocal({ protocol: 'http:', hostname: '127.0.0.1' }), true);
  assert.strictEqual(S.isLocal({ protocol: 'https:', hostname: 'shimmycane.github.io' }), false);
});

ok('the Chooser asks for one PDF as a direct link', () => {
  assert.deepStrictEqual(S.chooserOptions(), { linkType: 'direct', multiselect: false, extensions: ['.pdf'] });
  assert.strictEqual(S.pdfName('Set A.pdf'), 'Set A.pdf');
  assert.strictEqual(S.pdfName('Set A'), 'Set A.pdf');
  assert.strictEqual(S.pdfName(''), 'Dropbox file.pdf');
});
