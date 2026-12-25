/* Drawing on Vellum: the build, shown on the page and on every link to a script. tools/bump_version.js changes it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.BUILD = '2.1.0';
})(typeof window !== 'undefined' ? window : globalThis);
