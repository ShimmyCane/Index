/* Drawing on Vellum: record while drawing. The sound is kept, and the words are written down with their times, so a
   sentence can be matched to the strokes drawn while it was said. The approach follows Quick Detail's record.js. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  let stream = null, take = null;

  function mime() {
    if (!root.MediaRecorder) return null;
    return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
  }
  async function microphone() { // asked once per visit
    if (stream) return stream;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { stream = null; }
    return stream;
  }
  function listen(t) {
    const SR = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.continuous = true;
    r.interimResults = false;
    r.lang = navigator.language || 'en-US';
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!e.results[i].isFinal) continue;
        const text = e.results[i][0].transcript.trim();
        if (text) { const said = { t: t.ms(), take: t.id, text }; t.speech.push(said); if (t.onWords) t.onWords(said); }
      }
    };
    const begin = () => { if (!t.live) return; try { r.start(); } catch (e) { setTimeout(begin, 500); } };
    r.onend = begin;
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') r.onend = null; };
    t.recog = r;
    begin();
  }

  V.voice = {
    canWrite: () => !!(root.SpeechRecognition || root.webkitSpeechRecognition),
    current: () => take,
    async start(onWords) {
      const s = await microphone();
      if (!s) return null;
      const t0 = performance.now();
      take = { id: 't' + Date.now().toString(36), live: true, speech: [], chunks: [], onWords, ms: () => Math.round(performance.now() - t0) };
      const type = mime();
      if (type !== null) {
        take.recorder = new MediaRecorder(s, type ? { mimeType: type } : undefined);
        const mine = take; // the last piece arrives after stop() has let go of take
        take.recorder.ondataavailable = (e) => { if (e.data.size) mine.chunks.push(e.data); };
        take.recorder.start(1000);
      }
      listen(take);
      return take;
    },
    stop() {
      const t = take;
      if (!t) return Promise.resolve(null);
      take = null;
      const ms = t.ms();
      const words = new Promise((resolve) => { // give the last sentence a moment to arrive
        t.live = false;
        if (!t.recog) return resolve();
        t.recog.onend = resolve;
        try { t.recog.stop(); } catch (e) { resolve(); }
        setTimeout(resolve, 1500);
      });
      const sound = new Promise((resolve) => {
        const r = t.recorder;
        if (!r || r.state === 'inactive') return resolve(null);
        r.onstop = () => resolve(new Blob(t.chunks, { type: r.mimeType || 'audio/webm' }));
        r.stop();
      });
      return Promise.all([words, sound]).then(([, blob]) => ({ id: t.id, ms, speech: t.speech, blob }));
    },
  };
})(window);
