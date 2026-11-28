/* Checks the family write path with a fake network: a linked login saves for the person it names, with the
   right conflict key and headers; an unlinked login saves nothing; a reset deletes only that person's row.
   Run: node tests/family_requests.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const calls = [];
const USER = '11111111-1111-4111-8111-111111111111';
let links = [{ person: 'Ying' }, { person: 'Jimmy' }];
global.fetch = (url, opts) => {
  calls.push({ url, method: (opts && opts.method) || 'GET', prefer: opts && opts.headers && opts.headers.Prefer, body: opts && opts.body });
  const body = url.indexOf('/rest/v1/mm_members') >= 0 ? links : [];
  return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(body)) });
};
const session = { access_token: 'x', refresh_token: 'y', user_id: USER, expires_at: Date.now() + 3600e3 };
const sessionStore = { mm2: undefined, 'mm2.session': JSON.stringify(session) };
global.window = { MM_CONFIG: { url: 'https://example.invalid', key: 'pk' }, MM_logError: (m) => failures.push('reported: ' + m) };
const failures = [];
window.sessionStorage = { getItem: (k) => (k in sessionStore ? sessionStore[k] : null), setItem: (k, v) => { sessionStore[k] = v; }, removeItem: (k) => { delete sessionStore[k]; } };
const localMap = {};
window.localStorage = { getItem: (k) => (k in localMap ? localMap[k] : null), setItem: (k, v) => { localMap[k] = String(v); }, removeItem: (k) => { delete localMap[k]; } };
new Function(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'))();
new Function(fs.readFileSync(path.join(root, 'js', 'store.js'), 'utf8'))();
global.MM = window.MM;   /* in a browser window is the global object, so MM is a global name */
new Function(fs.readFileSync(path.join(root, 'js', 'family.js'), 'utf8'))();
const F = window.MM_FAMILY;
const expect = (name, cond) => { if (!cond) failures.push(name); };

(async () => {
  await F.init();
  expect('signed in as member', F.status() === 'member');
  await F.saveChoice('Jimmy', 'back.teres', { verdict: 'like' });
  const choice = calls.find((c) => c.url.indexOf('/rest/v1/mm_choices') >= 0 && c.method === 'POST');
  expect('choice upsert uses person,part_id', choice && choice.url.indexOf('on_conflict=person,part_id') >= 0);
  expect('choice upsert merges duplicates', choice && /merge-duplicates/.test(choice.prefer));
  expect('choice row is for Jimmy', choice && JSON.parse(choice.body)[0].person === 'Jimmy');

  calls.length = 0;
  await F.saveAdjust('Ying', 'back.rhomboid', null);
  const del = calls.find((c) => c.method === 'DELETE');
  expect('reset deletes by person and spot', del && del.url.indexOf('person=eq.Ying') >= 0 && del.url.indexOf('part_id=eq.back.rhomboid') >= 0);

  calls.length = 0;
  await F.addFeedback('Ying', 'note', 'map', 'back.teres', '0.2');
  const fb = calls.find((c) => c.url.indexOf('/rest/v1/mm_feedback') >= 0 && c.method === 'POST');
  expect('feedback is posted for Ying', fb && JSON.parse(fb.body)[0].person === 'Ying');

  calls.length = 0;
  links = [{ person: 'Ying' }];
  await F.init();
  await F.saveChoice('Jimmy', 'back.teres', { verdict: 'dislike' });
  expect('a login not linked to Jimmy sends nothing for him', !calls.some((c) => c.method === 'POST' && c.url.indexOf('mm_choices') >= 0));

  const bad = F.saveAdjust('Ying', 'back.teres', { dx: 999, dy: 0, s: 1 });
  calls.length = 0;
  await bad;
  expect('an out-of-range adjustment is not sent', calls.length === 0);

  console.log(failures.length ? 'FAIL: ' + failures.join('; ') : 'family request checks passed');
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
