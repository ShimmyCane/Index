/* Drawing on Vellum: the save light. Works out whether the work is safe in the database (green), only on this
   device (yellow), or has a problem that needs a look (red). Pure, so Node can test it; js/app.js does the saving. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const EVERY = 60000;                           // while in use, the database is brought up to date at least this often
  const LATE = 90000;                            // unsaved for longer than this is not "autosave on"
  const QUIET = 3000;                            // saved this long after the last change
  const SHEET_POINTS = 60000, BOARD_POINTS = 400000, PARTS = 1500;      // where drawing and saving start to drag

  const points = (s) => (s.strokes || []).reduce((n, k) => n + k.pts.length, 0);
  const many = (n) => (n >= 1000 ? `${Math.round(n / 1000)} thousand` : String(n));
  // What makes a project heavy, in plain words.
  function warnings(sheets, parts) {
    const out = [];
    let all = 0;
    for (const s of sheets) {
      const n = points(s);
      all += n;
      if (n > SHEET_POINTS) out.push(`Sheet ${s.letter || s.name} is very detailed (${many(n)} points). Start a new sheet for more.`);
    }
    if (all > BOARD_POINTS) out.push(`This project is very large (${many(all)} points in all). Archive or delete sheets you no longer need.`);
    if (parts > PARTS) out.push(`The model has ${parts} parts, so 3-D views will be slow.`);
    return out;
  }
  // now: { signedIn, online, error, since (when the oldest unsaved change was made, 0 if none), storage (ok here), warnings, time }
  function light(now) {
    const red = (now.warnings || []).slice();
    if (!now.storage) red.unshift('This device could not keep a copy. Free some space, or keep the page open until it saves.');
    if (red.length) return { level: 'issues', text: 'ISSUES', why: red.join(' ') };
    if (!now.signedIn) return { level: 'local', text: 'LOCAL ONLY', why: 'Your work is kept on this device. Sign in (⚙️) to save it to the database.' };
    if (!now.online) return { level: 'local', text: 'LOCAL ONLY', why: 'You are offline. Your work is kept on this device and saves when you are back online.' };
    if (now.error) return { level: 'local', text: 'LOCAL ONLY', why: `The last save did not reach the database: ${now.error} It tries again every minute.` };
    if (now.since && now.time - now.since > LATE) return { level: 'local', text: 'LOCAL ONLY', why: 'The newest changes have not reached the database yet. It tries again every minute.' };
    return { level: 'on', text: 'AUTOSAVE ON', why: now.saved ? `Last checked with the database at ${new Date(now.saved).toLocaleTimeString()}.` : 'Connecting to the database.' };
  }
  // How long to wait before saving: soon after the last change, and never later than a minute after the first.
  const wait = (time, since) => Math.max(0, Math.min(QUIET, (since || time) + EVERY - time));

  V.autosave = { EVERY, LATE, QUIET, SHEET_POINTS, BOARD_POINTS, PARTS, warnings, light, wait };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
