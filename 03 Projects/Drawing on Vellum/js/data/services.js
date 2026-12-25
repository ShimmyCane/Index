/* Drawing on Vellum: the public ids of the places a PDF can come from. All are public: they name the app, and work only
   from the web addresses they were registered for. Never put a secret here. While one is empty, its command says what to do.

   dropbox.appKey        the App key of an app at dropbox.com/developers, with the Chooser on and this site's domain added
   google.clientId       an OAuth client id of the kind "Web application" with this site as an origin
   google.apiKey         a browser key, limited to this site and to the Picker API
   google.project        the project number (not its name)
   box.clientId          of a custom app at app.box.com/developers, with this site under CORS and js/data/box.html as redirect
   box.tokenUrl          Box asks for a secret to hand out a pass, so a small function of the owner's must do that. It is
                         sent { code, redirect_uri } by POST and answers { access_token, expires_in }.                 */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.SERVICES = {
    dropbox: { appKey: '' },
    google: { clientId: '', apiKey: '', project: '' },
    box: { clientId: '', tokenUrl: '' },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
