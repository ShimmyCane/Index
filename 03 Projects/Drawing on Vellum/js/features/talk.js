/* Drawing on Vellum: talk while you draw. The sound is kept, the words are written down as they come, and each sentence
   remembers the lines drawn within five seconds of it. "This is a plan" says what the sheet is. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const NEAR = 5000;
  let mic = null, take = null;                       // take: { id, sheet, t0, chunks, drawn: [{ id, sheet, ms }], words: [ids] }
  const quiet = { undo: false };                     // what was said is not a step of Undo

  const Speech = () => root.SpeechRecognition || root.webkitSpeechRecognition;
  const ms = () => Math.round(root.performance.now() - take.t0);
  const soundType = () => (root.MediaRecorder ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => root.MediaRecorder.isTypeSupported(t)) || '' : null);
  // The sheet that talk goes to: the one in use, if it can be drawn on.
  const target = (app) => { const s = app.sheet(); return s && V.sheets.isDrawing(s) ? s : take && app.doc.sheet(take.sheet); };

  function listen(app, t) {
    const S = Speech();
    if (!S) return;
    const r = new S();
    Object.assign(r, { continuous: true, interimResults: false, lang: root.navigator.language || 'en-US' });
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) heard(app, t, e.results[i][0].transcript.trim()); };
    const begin = () => { if (t.live) try { r.start(); } catch (e) { setTimeout(begin, 500); } };
    r.onend = begin;
    r.onerror = (e) => { if (['not-allowed', 'service-not-allowed'].includes(e.error)) r.onend = null; };
    t.ear = r;
    begin();
  }
  function heard(app, t, text) {
    const s = target(app);
    if (!text || !s) return;
    const at = Math.round(root.performance.now() - t.t0), id = V.uid('w');
    t.words.push({ id, at });
    app.doc.change('Words', (tx) => tx.put('words', { id, sheet: s.id, text, at, take: t.id, items: linesNear(t, at) }), quiet);
    understand(app, text, s);
  }
  const linesNear = (t, at) => t.drawn.filter((d) => Math.abs(d.ms - at) <= NEAR).map((d) => d.id);

  // A sentence that says what a sheet is, or asks for a stack.
  function understand(app, text, sheet) {
    const stack = V.numbers.ask(text), def = V.readDefinition(text);
    if (stack && V.commands.get('stack.show')) { app.run('stack.show', stack); return; }
    if (!def) return;
    const s = (def.number && app.doc.sheets().find((q) => q.number === def.number && !q.archived)) || sheet;
    if (s.kind === def.kind || !V.sheets.isDrawing(s)) return;
    const fields = V.defineAs(s, def.kind, `heard "${def.words}"`, app.model().model, !app.doc.items(s.id).length);
    app.doc.change('Say what a sheet is', (tx) => tx.patch('sheets', s.id, fields));
    app.toast(`${s.number || 'This sheet'} is a ${V.sheets.KINDS[def.kind].name.toLowerCase()}.`);
  }

  async function start(app) {
    const s = target(app);
    if (!s) { app.toast('Choose a sheet to talk about first.'); return; }
    if (!mic || !mic.active) {
      const media = root.navigator.mediaDevices;
      mic = media && media.getUserMedia ? await media.getUserMedia({ audio: true }).catch(() => null) : null;
    }
    if (!mic) { app.toast('The microphone is not available. Type in the Words panel, or use the keyboard’s microphone.'); return; }
    const type = soundType(), t = { id: V.uid('r'), sheet: s.id, live: true, t0: root.performance.now(), chunks: [], drawn: [], words: [] };
    take = t;
    if (type !== null) {
      t.recorder = new root.MediaRecorder(mic, type ? { mimeType: type } : undefined);
      t.recorder.ondataavailable = (e) => { if (e.data.size) t.chunks.push(e.data); };
      t.recorder.start(1000);
    }
    listen(app, t);
    app.session.set({ mode: 'talking' });
    if (!Speech()) app.toast('This browser keeps the sound but cannot write the words down. Type them in the Words panel.');
  }
  async function stop(app) {
    const t = take;
    if (!t) return;
    const long = ms();
    t.live = false;
    app.session.set({ mode: null });
    const quietEar = !t.ear ? null : new Promise((done) => { t.ear.onend = done; try { t.ear.stop(); } catch (e) { done(); } setTimeout(done, 1500); });
    const sound = !t.recorder || t.recorder.state === 'inactive' ? null : new Promise((done) => {
      t.recorder.onstop = () => done(new Blob(t.chunks, { type: t.recorder.mimeType || 'audio/webm' }));
      t.recorder.stop();
    });
    const [, blob] = await Promise.all([quietEar, sound]);
    if (mic) { mic.getTracks().forEach((k) => k.stop()); mic = null; }      // the browser's red light goes out
    take = null;
    if (t.words.length) app.doc.change('Words', (tx) => { for (const w of t.words) tx.patch('words', w.id, { items: linesNear(t, w.at) }); }, quiet);
    if (blob && blob.size && app.doc.sheet(t.sheet)) {
      await app.data.media.put(blob, { id: t.id, sheet: t.sheet, kind: 'recording' });
      app.doc.change('Recording', (tx) => tx.patch('media', t.id, { ms: long }), quiet);
    }
  }
  // Lines drawn while talking, with the time they were finished.
  function watch(app) {
    app.doc.on('change', (e) => {
      if (!take || e.source !== 'local') return;
      for (const c of e.changes) if (c.table === 'items' && !c.before && c.after && !c.after.deleted) take.drawn.push({ id: c.id, ms: ms() });
    });
    app.doc.on('open', () => { if (take) stop(app).catch(app.fail); });
  }

  V.command({ id: 'talk', name: 'Talk', icon: 'talk', group: 'ai', phone: true, active: () => !!take,
    help: 'Record what you say while you draw. Each sentence is kept with the lines you drew as you said it. Say “this is a plan” to define the sheet. Press again to stop.',
    run: (app) => (take ? stop(app) : start(app)) });

  // ---------- the panel: what was said about the sheet in use, and a box to type in ----------
  const player = { audio: null, id: null };
  async function play(app, id) {
    if (player.audio) { player.audio.pause(); URL.revokeObjectURL(player.audio.src); player.audio = null; if (player.id === id) { player.id = null; return; } }
    const blob = await app.data.media.get(id);
    if (!blob) { app.toast('That recording is on the device that made it.'); return; }
    Object.assign(player, { id, audio: new Audio(URL.createObjectURL(blob)) });
    await player.audio.play();
  }
  function panel(app, el) {
    const { el: h } = app.ui, box = h('textarea', { rows: 3, id: 'say', 'aria-label': 'Type what you mean', placeholder: 'Type what you mean, or use the keyboard’s microphone' });
    const list = h('ul', { class: 'said' }), takes = h('div', { class: 'takes' }), empty = h('p', { class: 'soft' });
    const talk = h('button', { type: 'button', class: 'wide', onclick: () => app.run('talk') });
    const add = () => {
      const s = app.sheet(), text = box.value.trim();
      if (!text) return;
      if (!s || !V.sheets.isDrawing(s)) { app.toast('Choose a sheet first.'); return; }
      app.doc.change('Add words', (tx) => tx.put('words', { id: V.uid('w'), sheet: s.id, text, at: 0, items: app.session.get().items.slice() }));
      box.value = '';
      understand(app, text, s);
    };
    el.append(talk, box, h('button', { type: 'button', class: 'wide', onclick: add }, 'Add these words'), empty, list, takes);
    const remove = (w) => app.doc.change('Remove words', (tx) => tx.remove('words', w.id));
    return function refresh() {
      const s = app.sheet(), of = (t) => (s ? app.doc.all(t).filter((r) => r.sheet === s.id) : []), words = of('words').sort((a, b) => (a.updated < b.updated ? -1 : 1));
      talk.textContent = take ? 'Stop recording' : 'Record';
      talk.classList.toggle('on', !!take);
      empty.textContent = !s ? 'Choose a sheet to talk about.' : words.length ? '' : `Nothing said about ${s.number || 'this sheet'} yet.`;
      const cross = (w) => h('button', { type: 'button', class: 'small', 'aria-label': `Remove “${w.text}”`, onclick: () => remove(w) }, app.ui.icon('close'));
      list.replaceChildren(...words.map((w) => h('li', null, h('span', null, w.text), cross(w))));
      takes.replaceChildren(...of('media').filter((m) => m.kind === 'recording').map((m, i) => (
        h('button', { type: 'button', class: 'wide', onclick: () => play(app, m.id).catch(app.fail) }, app.ui.icon('play'),
          `Recording ${i + 1}${m.ms ? ` (${Math.round(m.ms / 1000)} s)` : ''}`))));
    };
  }
  V.feature({ id: 'talk', start: watch, panel: { icon: 'talk', name: 'Words', order: 30, make: panel } });
})(window);
