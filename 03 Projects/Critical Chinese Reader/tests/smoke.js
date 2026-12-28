// Headless check with the invented sample and a fake database. Run: node tests/smoke.js [screenshot folder] [--body private.json]
// --body opens a real prepared chapter through the fake database, for a private look. Keep its screenshots out of the repo.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), args = process.argv.slice(2), bi = args.indexOf('--body');
const body = bi >= 0 ? JSON.parse(fs.readFileSync(args[bi + 1])) : null, shots = args[0] && args[0][0] !== '-' ? args[0] : null;
const vm = require('vm'), ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/sample.js'), 'utf8'), ctx);
const chapter = body || Object.assign(JSON.parse(JSON.stringify(ctx.window.CCR_SAMPLE)), { id: 'ch-01', title: 'Test chapter' });
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); };
const type = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': (type[path.extname(f)] || 'text/plain') + '; charset=utf-8' }); r.end(d); }); });

(async () => {
  await new Promise(r => srv.listen(0, r)); const URL_ = 'http://localhost:' + srv.address().port + '/index.html';
  const br = await chromium.launch({ args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), errs = [];
  const db = { articles: [{ id: 'book-01', parent_id: null, position: 0, title: 'Whole book', prepared: 'none', updated_at: '2026-01-01T00:00:00+00:00', body: null }, { id: 'ch-01', parent_id: 'book-01', position: 1, title: chapter.title, prepared: 'checked', updated_at: '2026-01-01T00:00:00+00:00', body: chapter }], checks: [], notes: [], voice: {}, sound: {}, gets: 0, down: false };
  const mock = async p => p.route('**/*.supabase.co/**', r => {
    const q = r.request(), u = new URL(q.url()), t = u.pathname.split('/').pop(), send = (d, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: d === null ? '' : JSON.stringify(d) });
    if (q.method() === 'OPTIONS') return send(null);
    if (db.down) return r.abort();
    if (t === 'token') return q.postDataJSON().password === 'bad' ? send({ msg: 'Invalid login credentials' }, 400) : send({ access_token: 'a', refresh_token: 'r', expires_in: 3600 });
    if (t === 'logout') return send(null, 204);
    if (q.headers().authorization !== 'Bearer a') return send({ message: 'denied' }, 401);
    if (t === 'ccr_articles') {
      if (q.method() === 'POST') { db.articles.push(Object.assign({ parent_id: null, updated_at: '2026-02-01T00:00:00+00:00' }, q.postDataJSON())); return send(null, 201); }
      const id = (u.searchParams.get('id') || '').slice(3), a = db.articles.find(x => x.id === id);
      if (q.method() === 'PATCH') { Object.assign(a, q.postDataJSON()); return send(null, 204); }
      if (id) { db.gets++; return send([a]); }
      return send(db.articles.map(({ body, source_text, ...x }) => x));
    }
    if (t === 'ccr_checks') { if (q.method() === 'POST') { db.checks = q.postDataJSON(); return send(null, 201); } return send(db.checks); }
    if (u.pathname.startsWith('/storage/')) { const k = u.pathname.split('ccr-voice/')[1];
      if (q.method() === 'POST') { db.sound[k] = { b: q.postDataBuffer(), t: q.headers()['content-type'] }; return send({ Key: k }); }
      if (q.method() === 'DELETE') { delete db.sound[k]; return send({}); }
      return r.fulfill({ status: 200, contentType: db.sound[k].t, headers: { 'access-control-allow-origin': '*' }, body: db.sound[k].b }); }
    if (t === 'ccr_voice_notes') { if (q.method() === 'POST') { const x = q.postDataJSON(); db.voice[x.id] = x; return send(null, 201); } return send(Object.values(db.voice)); }
    if (t === 'gen_notes') { if (q.method() === 'POST') { db.notes.push(q.postDataJSON()); return send(null, 201); } return send([]); }
    return send([]);
  });
  const watch = p => { p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_FAILED|status of 4/.test(m.text()) && errs.push(m.text())); };
  const noside = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const shot = async (p, n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: path.join(shots, n + '.png') }); } };

  // Opened as a file
  { const p = await br.newPage(); watch(p); await p.goto('file://' + ROOT + '/index.html'); ok('opens from a file with the sample', await p.locator('.w').count() > 40);
    await p.locator('.w', { hasText: '意' }).first().click(); await p.waitForSelector('.ddef'); ok('definition from a file', true); await p.close(); }

  await Promise.all([['ipad-land', 1180, 820, true], ['ipad-port', 768, 1024, true], ['phone', 390, 844, true]].map(async ([name, w, h, touch]) => {
    const c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: touch }), p = await c.newPage(); watch(p); await mock(p); await p.goto(URL_); await p.waitForSelector('.w');
    const text = await p.evaluate(() => [...document.querySelectorAll('.zh')].map(z => [...z.querySelectorAll('.s .c b, .s .z')].map(e => e.textContent).join('')).join('\n'));
    ok(name + ': characters on screen equal the text', text === ctx.window.CCR_SAMPLE.paragraphs.map(x => x.sentences.map(s => s.zh).join('')).join('\n'));
    ok(name + ': no sideways scroll', await noside(p));
    const wzh = () => p.evaluate(() => document.querySelector('.p .zh').getBoundingClientRect().width), before = await wzh();
    await p.tap('[data-mode=chinese]'); ok(name + ': Chinese mode hides English and keeps or widens the text', !(await p.locator('.e:visible').count()) && await wzh() >= before, [before, await wzh()]);
    await p.locator('.w').nth(12).tap(); await p.waitForSelector('.ddef'); ok(name + ': word panel in Chinese mode', await p.locator('.dpy').isVisible());
    ok(name + ': panel is ' + (w >= 900 ? 'docked' : 'in the text'), await p.locator(w >= 900 ? '.dock.fixed' : '.p > .dock.inline').count() === 1);
    await p.getByText('Show this sentence in English').tap(); ok(name + ': one sentence revealed', await p.locator('.dsent').isVisible()); await shot(p, name + '-chinese');
    await p.tap('[data-mode=pinyin]'); ok(name + ': pinyin leads', await p.evaluate(() => { const c = document.querySelector('.p:not(.h) .c'), f = e => parseFloat(getComputedStyle(e).fontSize); return f(c.querySelector('i')) > f(c.querySelector('b')); })); ok(name + ': no sideways scroll (pinyin)', await noside(p)); await shot(p, name + '-pinyin');
    await p.tap('[data-mode=compare]'); await p.locator('.e:visible').nth(3).tap(); if (w < 900) ok(name + ': English sits under its own sentence', await p.evaluate(() => { const u = document.querySelector('.p:not(.h) .under'); return u.previousElementSibling.dataset.s === u.dataset.s && u.offsetHeight > 0; })); ok(name + ': English tap lights the Chinese', await p.locator('.s.on').count() === 1);
    await p.tap('#gear'); await shot(p, name + '-settings'); await p.tap('[data-key=size] [data-v=xl]'); await p.tap('[data-close=drawer]'); ok(name + ': no sideways scroll at XL', await noside(p));
    await p.reload(); ok(name + ': settings survive a reload', await p.evaluate(() => document.documentElement.dataset.size) === 'xl');
    const small = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.offsetHeight < 47 || b.offsetWidth < 47)).map(b => b.textContent)); ok(name + ': buttons at least 48 px', !small.length, small);
    await c.close();
  }));

  // Private library, checks, paste, offline
  const c = await br.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true }), p = await c.newPage(); watch(p); await mock(p); await p.goto(URL_);
  const sign = async pw => { await p.click('#gear'); await p.fill('#email', 'a@example.com'); await p.fill('#password', pw); await p.click('#signForm button'); };
  await sign('bad'); await p.waitForFunction(() => /Invalid/.test(document.getElementById('dbMsg').textContent)); ok('wrong password is said plainly', true);
  await p.fill('#password', 'zq-secret-77'); await p.click('#signForm button'); await p.waitForFunction(t => document.getElementById('title').textContent === t, chapter.title); ok('signing in opens the private chapter', true);
  ok('password is not stored', !(await p.evaluate(() => JSON.stringify(localStorage))).includes('zq-secret-77'));
  await shot(p, 'chapter-compare'); await p.waitForTimeout(100);
  const n0 = await p.locator('#checkPill').textContent(); await p.click('#checkPill'); await p.waitForSelector('.dask'); await shot(p, 'chapter-check');
  await p.getByText('✓ It is right').click(); await p.waitForTimeout(200); ok('a check is counted and sent', db.checks.length === 1 && (await p.locator('#checkPill').isHidden() || await p.locator('#checkPill').textContent() !== n0), db.checks);
  await p.getByText('Fix pinyin or meaning').click(); const inp = p.locator('.dfix input'); const old = await inp.first().inputValue();
  await inp.first().fill('a b c d e f g'); await p.locator('.dfix button').click(); ok('a wrong syllable count is refused', /syllables/.test(await p.locator('.dfix .hint').textContent()));
  await inp.first().fill(old.split(' ').map(() => 'xx').join(' ')); await p.locator('.dfix button').click(); await p.waitForTimeout(200); ok('a correction shows in the text and is sent', (await p.locator('.w.on i').first().textContent()) === 'xx' && db.checks[0].verdict === 'fix');
  await p.click('.dock [aria-label=Close]');
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight * .5)); await p.waitForTimeout(400); const y = await p.evaluate(() => CCR.reader.where().paragraph), gets = db.gets;
  await p.click('[data-mode=pinyin]'); ok('changing mode keeps the paragraph', await p.evaluate(() => CCR.reader.where().paragraph) === y);
  await p.waitForTimeout(350); await p.reload(); await p.waitForTimeout(500); ok('reload returns to the paragraph', await p.evaluate(() => CCR.reader.where().paragraph) === y); ok('second load uses the copy on the device', db.gets === gets, [gets, db.gets]);
  ok('the copy is in the large store, not localStorage', !(await p.evaluate(() => Object.keys(localStorage).join())).includes('ccr.a.'));
  db.down = true; await p.reload(); await p.waitForTimeout(400); ok('opens offline', await p.locator('#title').textContent() === chapter.title); db.down = false;
  // Notes dropped on the text
  const V = () => Object.values(db.voice), wait = f => p.waitForFunction(f), settle = () => p.waitForTimeout(350);
  const dropOn = async (loc, dy = 26) => { await loc.scrollIntoViewIfNeeded(); const a = await p.locator('#mic').boundingBox(), b = await loc.boundingBox(); await p.mouse.move(a.x + 20, a.y + 20); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + dy, { steps: 3 }); await shot(p, 'voice-drag'); await p.mouse.up(); };
  await p.evaluate(() => scrollTo(0, 0)); await settle();
  const word = p.locator('.w').nth(9), wtext = await word.evaluate(e => [...e.querySelectorAll('b')].map(b => b.textContent).join(''));
  await dropOn(word); ok('microphone dragged onto a word points at that word', (await p.locator('.cquote').textContent()) === '“' + wtext + '”'); await shot(p, 'voice-compose');
  await p.getByText('🎙 Record').click(); await wait(() => document.querySelector('.ctime')); await p.waitForTimeout(1600); await shot(p, 'voice-recording'); await p.getByText('■ Done').click(); await p.waitForSelector('.composer textarea'); await settle();
  let v = V()[0]; ok('a recording is stored with its place', V().length === 1 && v.source === 'sound' && v.quote === wtext && v.sentence_id && v.start_at >= 0 && v.article_id === 'ch-01' && v.seconds > 1, v);
  ok('the sound is in the private bucket', db.sound[v.storage_path] && db.sound[v.storage_path].b.length > 500, Object.keys(db.sound));
  await p.getByText('What the writer means').click(); await p.fill('.composer textarea', 'My words'); await shot(p, 'voice-edit'); await p.locator('.composer').getByText('Save').click(); await settle(); v = db.voice[v.id];
  ok('words and kind are saved', v.transcript === 'My words' && v.transcript_by === 'person' && v.kind === 'interpretation', v); ok('the note shows under its paragraph and marks its word', await p.locator('.vnote').count() === 1 && await word.evaluate(e => e.classList.contains('noted')));
  await p.locator('.vnote .act').click(); await wait(() => /■/.test(document.querySelector('.vnote .act').textContent)); ok('a note plays', true); await p.locator('.vnote .act').click();
  await p.evaluate(() => new Promise(r => { const q = indexedDB.deleteDatabase('ccr-voice'); q.onsuccess = r; })); await p.reload(); await p.waitForSelector('.vnote .act'); await p.locator('.vnote .act').click(); await wait(() => /■/.test(document.querySelector('.vnote .act').textContent)); ok('on another device the sound comes from the library', true); await p.locator('.vnote .act').click();
  await p.click('[data-mode=compare]'); await dropOn(p.locator('.e:visible').nth(1)); await p.getByText('⌨️ Type').click(); await p.fill('.composer textarea', '<b>typed</b>'); await p.locator('.composer').getByText('Save').click(); await settle(); ok('a typed note lands on a sentence, as plain text', V().some(x => x.source === 'typed' && x.sentence_id && x.start_at === null && x.transcript === '<b>typed</b>') && !(await p.locator('.vnote b').count()));
  await p.evaluate(() => { const r = document.querySelectorAll('.p')[2]; r.style.paddingBottom = '80px'; }); { const loc = p.locator('.p').nth(2); await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); await dropOn(loc, b.height / 2 - 40 + 26); } ok('a drop beside the words lands on the paragraph', await p.locator('.composer').isVisible() && await p.locator('.p.drop').count() === 1); await p.click('.composer [aria-label=Close]');
  db.down = true; await p.locator('.w').nth(9).click(); await p.click('#mic'); ok('tap a word, then the microphone', (await p.locator('.cquote').textContent()) === '“' + wtext + '”'); await p.getByText('🎙 Record').click(); await wait(() => document.querySelector('.ctime')); await p.waitForTimeout(1200); await p.getByText('■ Done').click(); await p.waitForSelector('.composer textarea'); await p.click('.composer [aria-label=Close]'); await settle();
  ok('offline: the note is kept on the device', V().length === 2 && /on this device/.test((await p.locator('.vnotes').allTextContents()).join())); await p.click('#gear'); await p.click('#signOut'); await wait(() => /lose/.test(document.getElementById('signOut').textContent)); ok('sign-out warns about unsent notes', true); await p.click('[data-close=drawer]');
  db.down = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await settle(); ok('back online: it is sent with its sound', V().length === 3 && Object.keys(db.sound).length === 2);
  { const w = V().find(x => x.source === 'sound' && !x.transcript); Object.assign(w, { transcript: 'Written later', transcript_by: 'whisper', updated_at: new Date(Date.now() + 1000).toISOString() }); await p.reload(); await p.waitForFunction(() => /Written later/.test(document.getElementById('page').textContent)); ok('words added later arrive', true);
    await p.locator('.vtext', { hasText: 'Written later' }).click(); await p.locator('.composer').getByText('Delete').click(); await p.getByText('Delete for good?').click(); await settle(); ok('delete removes sound and words', db.voice[w.id].deleted_at && !db.voice[w.id].transcript && !db.voice[w.id].quote && !db.voice[w.id].storage_path && Object.keys(db.sound).length === 1 && await p.locator('.vnote').count() === 2, db.voice[w.id]); }
  { const fake = () => { window.SpeechRecognition = window.webkitSpeechRecognition = class extends EventTarget { start() { this.t = setTimeout(() => this.onresult({ results: [Object.assign([{ transcript: 'heard words' }], { isFinal: true })] }), 200); } stop() { setTimeout(() => { this.onend && this.onend(); this.dispatchEvent(new Event('end')); }, 50); } }; };
    const d = await br.newContext({ viewport: { width: 1180, height: 820 } }), q = await d.newPage(); watch(q); await q.addInitScript(fake); await mock(q); await q.goto(URL_);
    await q.click('#mic'); await q.getByText('💬 Speak to text').click(); await q.waitForFunction(() => /heard/.test(document.querySelector('.cwords').textContent)); await q.getByText('■ Done').click(); await q.waitForSelector('.composer textarea'); ok('speak to text writes the words', await q.inputValue('.composer textarea') === 'heard words'); await q.click('.composer [aria-label=Close]');
    await q.click('#mic'); await q.evaluate(() => { window.chrome = window.chrome || {}; }); await q.getByText('🎙 Record').click(); await q.waitForTimeout(900); await q.getByText('■ Done').click(); await q.waitForSelector('.composer textarea'); ok('sample notes stay on the device', V().length === 3 && await q.locator('.vnote').count() === 2); await q.click('.composer [aria-label=Close]');
    await q.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' })); }); await q.click('#mic'); await q.getByText('🎙 Record').click(); await q.waitForSelector('.cmsg'); ok('a blocked microphone is said plainly', /blocked/.test(await q.locator('.cmsg').textContent()));
    await q.setViewportSize({ width: 390, height: 844 }); ok('phone: composer fits', await noside(q) && await q.evaluate(() => [...document.querySelectorAll('.composer button')].every(b => b.offsetHeight >= 47))); await shot(q, 'voice-phone'); await d.close(); }
  await p.evaluate(() => scrollTo(0, 0));

  await p.click('#openLibrary'); await shot(p, 'library'); ok('the uncut book cannot be opened by mistake', await p.locator('.book:disabled').count() === 1);
  await p.fill('#pasteText', 'only English'); await p.click('#pasteGo'); await p.waitForFunction(() => /no Chinese/.test(document.getElementById('pasteMsg').textContent)); ok('text without Chinese is refused', true);
  await p.fill('#pasteText', '春天来了\n\n今天天气很好，我和朋友一起去公园里散步，看见了很多漂亮的花和\n高大的树。<img src=x onerror=alert(1)>我们都很高兴，也拍了不少的照片，准备送给\n家里的人看。\n\n長大以後，我覺得學習很重要。'); await p.click('#pasteGo');
  await p.waitForFunction(() => document.getElementById('title').textContent === '春天来了'); ok('pasted text opens: broken lines joined, markup is plain text', await p.locator('.p').count() === 3 && await p.locator('#page img').count() === 0, await p.locator('.p').count());
  await p.waitForTimeout(200); ok('pasted text is saved privately', db.articles.length === 3 && db.articles[2].source_text.startsWith('春天') && /^[0-9a-f]{64}$/.test(db.articles[2].source_hash));
  await p.locator('.w', { hasText: '覺' }).first().click(); await p.waitForSelector('.ddef'); ok('traditional word finds its definition', /feel|think/.test(await p.locator('.dock').textContent()));
  await p.click('#gear'); const ids = await p.evaluate(() => CCR.reader.article().paragraphs.flatMap(x => x.sentences.map(s => s.id)));
  await p.fill('#trReply', ids.map(i => i + ' | English for ' + i).join('\n')); await p.click('#trApply'); await p.waitForTimeout(300); ok('English from an AI chat is added and saved', await p.locator('.e:visible').count() === ids.length && db.articles[2].body.paragraphs[0].sentences[0].en === 'English for p01s1');
  await p.fill('#noteText', 'A note'); await p.click('#noteSave'); await p.waitForTimeout(200); ok('a note is sent with its place', db.notes.length === 1 && db.notes[0].project === 'Critical Chinese Reader');
  await p.click('#signOut'); await p.waitForTimeout(300); ok('signing out clears private texts', !/ccr\.(a|voice)\./.test(await p.evaluate(() => Object.keys(localStorage).join())) && await p.locator('#title').textContent() === '雨天', await p.evaluate(() => Object.keys(localStorage)));
  ok('nothing private is left in the large store', await p.evaluate(() => new Promise(done => { const r = indexedDB.open('ccr-text'); r.onsuccess = () => { const q = r.result.transaction('text').objectStore('text').getAllKeys(); q.onsuccess = () => { done(q.result.every(k => k === 'sample')); r.result.close(); }; }; })));
  if (body) { const q = await br.newPage({ viewport: { width: 390, height: 844 } }); await mock(q); await q.goto(URL_); await q.click('#gear'); await q.fill('#email', 'a@example.com'); await q.fill('#password', 'x'); await q.click('#signForm button'); await q.waitForFunction(t => document.getElementById('title').textContent === t, chapter.title); await q.evaluate(() => { document.getElementById('p05').scrollIntoView(); CCR.reader.select(236); }); await q.waitForSelector('.ddef'); await q.waitForTimeout(300); await shot(q, 'chapter-phone'); }
  ok('no page errors', !errs.length, errs);
  console.log(pass + ' passed, ' + fail + ' failed'); await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
