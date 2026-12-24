/* Drawing on Vellum: the ids for picking a PDF from Dropbox or Box. Both values below are PUBLIC identifiers, made
   to sit in a web page (like the Supabase publishable key in js/cloud.js), so they may be committed once filled in.
   NEVER put the Dropbox App secret or the Box Client Secret here, or anywhere in this public repo: the Box secret
   lives only in Supabase (Edge Functions, Secrets, BOX_CLIENT_SECRET). How to get each value: see the sign-up
   checklist. To try a key before committing it, copy this file to js/storage_keys.local.js (git-ignored), fill that
   in, and open the page from a local server (python3 -m http.server); js/sources.js reads it there, and it wins. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.storageKeys = Object.assign({
    dropboxAppKey: '',     // Dropbox App Console, your app, Settings tab: App key
    boxClientId: '',       // Box Developer Console, your app, Configuration tab: Client ID (not used yet)
  }, V.storageKeys);
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
