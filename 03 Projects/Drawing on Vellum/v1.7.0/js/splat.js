/* Drawing on Vellum: a 3-D Gaussian splat scan, as a still picture on the sheet. The owner opens a splat from the list
   (splats/list.js), a file on this device, or an https link, turns it, and puts one picture on the sheet from the angle
   chosen. The splat itself stays on this device (store 'splat:' + picture id); only the picture is saved.
   The viewer (vendor/spark/spark-bundle.js, Spark 2.4 with its own three.js) loads only when a splat is first opened.
   It never touches the page's window.THREE. Pure helpers are on V.splatUtil. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const HERE = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  const BASE = HERE ? HERE.replace(/js\/splat\.js(\?.*)?$/, '') : '';
  const VENDOR = `${BASE}vendor/spark/spark-bundle.js`;
  const LIST = `${BASE}splats/list.js`;
  const MAX_SIDE = 1600;
  const PAPER = '#fbf6ea';
  const EXT = ['ply', 'splat', 'spz', 'ksplat', 'sog'];
  const FOV = 40;
  const NO_3D = 'Splats need a browser that can show 3-D (WebGL 2).';
  const BLOCKED = 'That site does not allow other pages to read the file. Download it, then use the file button.';
  const SAFE = /^[\w.-]+$/;

  // ---- pure helpers (also used by tests/test_splat.js)
  // A web address the page may read: https only. A github.com /blob/ page becomes its raw file address.
  function rawLink(text) {
    let u;
    try { u = new URL(String(text || '').trim()); } catch (e) { return { ok: false, reason: 'That is not a web address. It should start with https://' }; }
    if (u.protocol !== 'https:') return { ok: false, reason: 'Only secure links that start with https:// can be used.' };
    if (u.username || u.password) return { ok: false, reason: 'Take out the name and password in the address, then try again.' };
    if (u.hostname === 'github.com') {
      const m = u.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
      if (m) return { ok: true, url: `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`, github: true };
    }
    return { ok: true, url: u.href, github: false };
  }
  // The list as the page may use it. Anything odd is dropped; names stay plain text.
  function cleanList(raw) {
    return (Array.isArray(raw) ? raw : []).filter((e) => e && typeof e.id === 'string' && SAFE.test(e.id) && typeof e.name === 'string' && typeof e.file === 'string' && SAFE.test(e.file))
      .map((e) => ({ id: e.id, name: e.name, file: e.file, note: typeof e.note === 'string' ? e.note : '', js: typeof e.js === 'string' && SAFE.test(e.js) ? e.js : null }));
  }
  // A file name from a web address: the last part of the path, without the query. A malformed escape (%E0%A4%A) keeps
  // the raw text. Falls back to 'linked splat' when there is nothing usable.
  function fileNameFrom(url) {
    const raw = String(url || '').split('?')[0].split('#')[0].split('/').pop() || '';
    let name = raw;
    try { name = decodeURIComponent(raw); } catch (e) { name = raw; }
    return name.trim() || 'linked splat';
  }
  // The splat type from a file name, if Spark is told it; otherwise Spark works it out from the name.
  function fileTypeOf(name) {
    const m = String(name || '').toLowerCase().match(/\.([a-z]+)$/);
    return m && EXT.includes(m[1]) ? m[1] : undefined;
  }
  // The box that holds most of the splats: the 2nd to 98th percentile on each axis, so stray splats do not push
  // the camera away. flat: x, y, z triples. flip: the scan is turned 180 degrees about x (y and z change sign).
  function percentileBox(flat, flip, lo = 0.02, hi = 0.98) {
    const n = Math.floor(flat.length / 3);
    if (!n) return { min: [-1, -1, -1], max: [1, 1, 1] };
    const min = [], max = [];
    for (let k = 0; k < 3; k++) {
      const sign = flip && k > 0 ? -1 : 1, col = new Float32Array(n);
      for (let i = 0; i < n; i++) col[i] = sign * flat[i * 3 + k];
      col.sort();
      min.push(col[Math.floor(lo * (n - 1))]);
      max.push(col[Math.floor(hi * (n - 1))]);
    }
    return { min, max };
  }
  // Where the camera stands to see the whole box, from the front and a little above. fovDeg: vertical field of view.
  // aspect: width over height of the window; a tall phone window sees less from side to side, so it stands further back.
  function frameFor(box, fovDeg = FOV, aspect = 1) {
    const target = box.min.map((v, k) => (v + box.max[k]) / 2);
    const size = box.max.map((v, k) => v - box.min[k]);
    const radius = Math.max(Math.hypot(...size) / 2, 0.01);
    const up = (fovDeg * Math.PI) / 360, narrow = Math.min(up, Math.atan(Math.tan(up) * aspect));
    const dist = (radius / Math.sin(narrow)) * 1.05;
    return { target, position: [target[0], target[1] + dist * 0.2, target[2] + dist], fov: fovDeg, near: dist / 200, far: dist * 20 };
  }
  const round3 = (a) => a.map((v) => Math.round(v * 1000) / 1000);
  const mb = (n) => (n / 1e6).toFixed(1);

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => { s.remove(); reject(new Error(`could not load ${src}`)); };
      document.head.appendChild(s);
    });
  }
  let vendorP = null;
  // Loads Spark once, on first use. The page's own window.THREE is kept as it was.
  function loadVendor() {
    if (root.MSVendor) return Promise.resolve(root.MSVendor);
    if (!vendorP) {
      const pageThree = root.THREE;
      vendorP = loadScript(VENDOR).then(() => {
        if (root.THREE !== pageThree) root.THREE = pageThree;
        return root.MSVendor;
      }, (e) => { vendorP = null; throw e; });
    }
    return vendorP;
  }
  let listP = null;
  function loadList() {
    if (root.VL_SPLATS) return Promise.resolve(cleanList(root.VL_SPLATS));
    if (!listP) listP = loadScript(LIST).then(() => cleanList(root.VL_SPLATS), () => { listP = null; return []; });
    return listP;
  }
  function hasWebGL2() {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  }
  const blobFromBase64 = (b64) => {
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes]);
  };
  // Reads a file with progress. Throws TypeError when the site blocks the read (CORS) or the network fails.
  async function fetchBlob(url, onBytes, signal) {
    const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const total = Number(res.headers.get('content-length')) || 0;
    if (!res.body || !res.body.getReader) return res.blob();
    const reader = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      onBytes(got, total);
    }
    return new Blob(parts);
  }
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
  const blankState = () => ({ token: 0, src: null, name: '', blob: null, cam: null, flip: false, reopenPic: null, abort: null, busy: false,
    renderer: null, scene: null, camera: null, controls: null, spark: null, mesh: null, ro: null, raf: 0, wakeLeft: 0, loading: false, pts: null, prev: null });

  function createSplats(deps) {
    const insertStill = deps.insertStill, updateStill = deps.updateStill;
    const toast = deps.toast || ((m) => root.alert && root.alert(m));
    const store = deps.store || V.store;
    let el = null, refs = {}, st = blankState();

    function build() {
      el = document.createElement('div');
      el.className = 'splat-dialog';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-labelledby', 'splatTitle');
      el.hidden = true;
      el.innerHTML = `
        <div class="splat-box">
          <div class="splat-head">
            <h2 id="splatTitle">Insert a splat</h2>
            <button type="button" data-act="close">Close</button>
          </div>
          <section class="splat-start" data-part="start">
            <p class="splat-lede">Pick a splat. Turn it to the angle you want, then put one still picture on the sheet.</p>
            <div class="splat-list" data-part="list"></div>
            <button type="button" class="splat-big" data-act="file">A splat file from this device</button>
            <button type="button" class="splat-big" data-act="linkopen" aria-expanded="false">A link</button>
            <form class="splat-linkbox" data-part="linkbox" hidden>
              <label>Web address <input type="url" data-part="url" placeholder="https://" inputmode="url" autocomplete="off"></label>
              <button type="submit" data-act="linkgo">Get it</button>
            </form>
            <input type="file" data-part="input" hidden>
          </section>
          <section class="splat-viewer" data-part="viewer" hidden>
            <div class="splat-stage" data-part="stage"></div>
            <div class="splat-tools">
              <button type="button" data-act="upright" aria-pressed="false">Upright</button>
              <label class="splat-check"><input type="checkbox" data-part="transparent" checked> Transparent background</label>
              <button type="button" class="go" data-act="sheet">Put on the sheet</button>
              <button type="button" data-act="other">Another splat</button>
            </div>
          </section>
          <div class="splat-progress" data-part="progress" role="status">
            <span data-part="progressText"></span>
            <button type="button" data-act="cancel" hidden>Cancel</button>
          </div>
          <p class="splat-note">The splat stays on this device. Only the picture is saved.</p>
        </div>`;
      document.body.appendChild(el);
      for (const p of el.querySelectorAll('[data-part]')) refs[p.dataset.part] = p;
      refs.close = el.querySelector('[data-act="close"]');
      refs.file = el.querySelector('[data-act="file"]');
      refs.linkopen = el.querySelector('[data-act="linkopen"]');
      refs.upright = el.querySelector('[data-act="upright"]');
      refs.sheet = el.querySelector('[data-act="sheet"]');
      el.addEventListener('click', onClick);
      el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
      refs.input.addEventListener('change', () => {
        const file = refs.input.files && refs.input.files[0];
        refs.input.value = '';
        if (file) pickFile(file);
      });
      refs.linkbox.addEventListener('submit', (e) => { e.preventDefault(); pickLink(refs.url.value); });
    }

    function onClick(e) {
      const b = e.target.closest && e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const act = b.dataset.act;
      if (act === 'close') close();
      else if (act === 'file') refs.input.click();
      else if (act === 'linkopen') {
        const open = refs.linkbox.hidden;
        refs.linkbox.hidden = !open;
        b.setAttribute('aria-expanded', String(open));
        if (open) refs.url.focus();
      } else if (act === 'cancel') { if (st.abort) st.abort.abort(); }
      else if (act === 'upright') setFlip(!st.flip);
      else if (act === 'sheet') putOnSheet();
      else if (act === 'other') { st.reopenPic = null; showStart(); }
      else if (act === 'pick') { const e2 = listEntryFor(b.dataset.id); if (e2) pickList(e2); }
    }

    let entries = [];
    function listEntryFor(id) { return entries.find((x) => x.id === id) || null; }
    function renderList() {
      refs.list.textContent = '';
      if (!entries.length) {
        const p = document.createElement('p');
        p.className = 'splat-note';
        p.textContent = 'No splats in the list yet. Add one as splats/README.md says.';
        refs.list.appendChild(p);
        return;
      }
      for (const entry of entries) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'splat-big';
        b.dataset.act = 'pick';
        b.dataset.id = entry.id;
        const name = document.createElement('span');
        name.className = 'splat-name';
        name.textContent = entry.name;
        b.appendChild(name);
        if (entry.note) {
          const note = document.createElement('small');
          note.textContent = entry.note;
          b.appendChild(note);
        }
        refs.list.appendChild(b);
      }
    }

    function show(part, on) { if (refs[part]) refs[part].hidden = !on; }
    function say(text) { refs.progressText.textContent = text || ''; }
    function showStart(hint) {
      disposeViewer();
      show('start', true); show('viewer', false);
      refs.linkbox.hidden = true;
      refs.linkopen.setAttribute('aria-expanded', 'false');
      refs.upright.setAttribute('aria-pressed', 'false');
      say(hint || '');
      if (hint) refs.file.focus();
    }
    function fail(msg) { toast(msg); showStart(); }

    function open() {
      if (!el) build();
      st.prev = document.activeElement;
      el.hidden = false;
      showStart();
      renderList();
      loadList().then((list) => { entries = list; renderList(); });
      refs.close.focus();
    }
    function close() {
      if (st.abort) st.abort.abort();
      disposeViewer();
      if (el) el.hidden = true;
      if (st.prev && st.prev.focus) st.prev.focus();
      st.prev = null;
      st.reopenPic = null;
    }

    // ---- getting the splat bytes
    async function fromList(entry) {
      const url = `${BASE}splats/${entry.file}`;
      if (root.location && root.location.protocol === 'file:') {
        // fetch cannot read files on file://: use the base64 copy beside the list, when there is one
        if (entry.js) await loadScript(`${BASE}splats/${entry.js}`);
        const b64 = root.VL_SPLAT_BYTES && root.VL_SPLAT_BYTES[entry.file];
        if (b64) return blobFromBase64(b64);
        throw Object.assign(new Error('file'), { friendly: 'This page is open from a file, so this list entry cannot be read here. Use the file button, or open the page from its web address.' });
      }
      return getBlob(url, entry.name);
    }
    async function getBlob(url, label) {
      st.abort = new AbortController();
      refs.cancel = el.querySelector('[data-act="cancel"]');
      refs.cancel.hidden = false;
      say(`Getting ${label}…`);
      try {
        return await fetchBlob(url, (got, total) => say(total ? `Getting ${label}: ${mb(got)} of ${mb(total)} MB` : `Getting ${label}: ${mb(got)} MB`), st.abort.signal);
      } catch (err) {
        if (err.name === 'AbortError') throw Object.assign(new Error('cancel'), { friendly: 'Cancelled. Pick a splat to try again.' });
        if (err.friendly) throw err;
        if (root.navigator && root.navigator.onLine === false) throw Object.assign(err, { friendly: 'This device is offline. Connect, then try again.' });
        if (err instanceof TypeError) throw Object.assign(err, { friendly: BLOCKED });
        throw Object.assign(err, { friendly: 'That splat could not be read. Check the address or the file, then try again.' });
      } finally {
        st.abort = null;
        refs.cancel.hidden = true;
        say('');
      }
    }
    function keepFor(kind, value) {
      const from = st.reopenPic && st.reopenPic.from ? st.reopenPic.from.splat : null;
      return !!from && (kind === 'file' ? from === 'file' : from === value);
    }
    async function pickList(entry) {
      const keep = keepFor('list', entry.id);
      const cam = keep ? st.reopenPic.from.camera : null;
      setBusy(true);
      try {
        const blob = await fromList(entry);
        showSplat({ blob, name: entry.name, file: entry.file, from: entry.id, splat: null, cam, pic: keep ? st.reopenPic : null });
      } catch (err) { fail(err.friendly || 'That splat could not be read.'); }
      finally { setBusy(false); }
    }
    async function pickFile(file) {
      const keep = keepFor('file');
      const cam = keep ? st.reopenPic.from.camera : null;
      if (!EXT.includes(fileTypeOf(file.name) || '')) return fail('This file type cannot be shown. Use a .ply, .splat, .spz, .ksplat or .sog file.');
      showSplat({ blob: file, name: file.name, file: file.name, from: 'file', splat: file, cam, pic: keep ? st.reopenPic : null });
    }
    async function pickLink(text) {
      const raw = rawLink(text);
      if (!raw.ok) return toast(raw.reason);
      const keep = keepFor('link', raw.url);
      const cam = keep ? st.reopenPic.from.camera : null;
      const file = fileNameFrom(raw.url);
      setBusy(true);
      try {
        const blob = await getBlob(raw.url, file);
        showSplat({ blob, name: file, file, from: raw.url, splat: null, cam, pic: keep ? st.reopenPic : null });
      } catch (err) { fail(err.friendly || 'That splat could not be read.'); }
      finally { setBusy(false); }
    }
    function setBusy(on) {
      st.busy = on;
      for (const b of el.querySelectorAll('.splat-start button, .splat-tools button')) b.disabled = on && b.dataset.act !== 'cancel';
    }

    // ---- the viewer
    async function showSplat(src) {
      disposeViewer();
      st.reopenPic = src.pic || null;
      st.src = src.from;
      st.name = src.name;
      st.blob = src.splat;
      st.cam = src.cam || null;
      const token = ++st.token;
      if (!hasWebGL2()) return fail(NO_3D);
      show('start', false); show('viewer', true);
      refs.stage.textContent = 'Loading the splat viewer…';
      say('Loading the splat viewer…');
      st.loading = true;
      let M;
      try {
        M = await loadVendor();
      } catch (err) {
        return token === st.token && fail('The splat viewer could not load. Check the connection, then try again.');
      }
      if (token !== st.token) return;
      try {
        const bytes = new Uint8Array(await src.blob.arrayBuffer());
        if (token !== st.token) return;
        const canvas = document.createElement('canvas');
        canvas.style.touchAction = 'none';
        refs.stage.textContent = '';
        refs.stage.appendChild(canvas);
        const renderer = new M.THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
        renderer.setClearColor(0x000000, 0);
        st.renderer = renderer;
        wake();                                   // renders while the splat loads
        st.scene = new M.THREE.Scene();
        st.camera = new M.THREE.PerspectiveCamera(FOV, 1, 0.01, 1000);
        st.spark = new M.SparkRenderer({ renderer });
        st.scene.add(st.spark);
        st.controls = new M.OrbitControls(st.camera, canvas);
        st.controls.addEventListener('change', () => wake());
        st.mesh = new M.SplatMesh({ fileBytes: bytes, fileName: src.file, fileType: fileTypeOf(src.file) });
        st.scene.add(st.mesh);
        await st.mesh.initialized;
        if (token !== st.token) return;
        const pts = [];
        const n = st.mesh.numSplats || 0, stride = Math.max(1, Math.floor(n / 200000));
        st.pts = new Float32Array(Math.ceil(n / stride) * 3);
        let at = 0;
        st.mesh.forEachSplat((i, c) => { if (i % stride === 0) { st.pts[at++] = c.x; st.pts[at++] = c.y; st.pts[at++] = c.z; } });
        st.pts = st.pts.subarray(0, at);
        const stored = await store.get(`splat-upright:${keyOf(src.from, src.name)}`).catch(() => null);
        st.flip = src.cam ? !!src.cam.flip : !!stored;
        applyFlip(false);
        if (src.cam) restoreCamera(src.cam); else frameNow();
        st.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
        if (st.ro) st.ro.observe(refs.stage); else root.addEventListener('resize', resize);
        resize();
        st.loading = false;
        refs.upright.setAttribute('aria-pressed', String(st.flip));
        say('');
        wake(30);
        refs.sheet.focus();
      } catch (err) {
        if (token !== st.token) return;
        disposeViewer();
        const msg = /memory|allocation|context/i.test(String(err && err.message)) ? 'This splat is too big for this device to show. Try a smaller one.' : 'This file could not be shown. Use a .ply, .splat, .spz, .ksplat or .sog file.';
        return fail(msg);
      }
    }
    const keyOf = (from, name) => (from === 'file' ? `file:${name}` : from);
    function frameNow() {
      const box = percentileBox(st.pts, st.flip);
      const f = frameFor(box, FOV, (refs.stage.clientWidth || 1) / (refs.stage.clientHeight || 1));
      st.camera.fov = f.fov;
      st.camera.near = f.near;
      st.camera.far = f.far;
      st.camera.position.set(...f.position);
      st.controls.target.set(...f.target);
      st.camera.updateProjectionMatrix();
      st.controls.update();
    }
    function restoreCamera(cam) {
      st.camera.fov = cam.fov || FOV;
      st.camera.position.set(...cam.position);
      st.controls.target.set(...cam.target);
      const dist = Math.hypot(...cam.position.map((v, k) => v - cam.target[k]));
      st.camera.near = Math.max(0.0005, dist / 200);
      st.camera.far = Math.max(1, dist * 20);
      st.camera.updateProjectionMatrix();
      st.controls.update();
    }
    function applyFlip(remember) {
      if (!st.mesh) return;
      st.mesh.rotation.x = st.flip ? Math.PI : 0;
      if (st.pts) frameNow();
      refs.upright.setAttribute('aria-pressed', String(st.flip));
      if (remember && st.src) store.put(`splat-upright:${keyOf(st.src, st.name)}`, st.flip).catch(() => {});
      wake(30);
    }
    function setFlip(on) { st.flip = on; applyFlip(true); }

    function wake(frames = 20) {
      st.wakeLeft = Math.max(st.wakeLeft, frames);
      if (!st.raf) st.raf = requestAnimationFrame(tick);
    }
    function tick() {
      st.raf = 0;
      if (!st.renderer) return;
      if (st.wakeLeft > 0 || st.loading) {
        st.wakeLeft--;
        st.renderer.render(st.scene, st.camera);
        st.raf = requestAnimationFrame(tick);
      }
    }
    function resize() {
      if (!st.renderer || !refs.stage) return;
      const w = refs.stage.clientWidth, h = refs.stage.clientHeight;
      if (!w || !h) return;
      st.renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      st.renderer.setSize(w, h, false);
      st.camera.aspect = w / h;
      st.camera.updateProjectionMatrix();
      wake();
    }

    function disposeViewer() {
      st.token++;
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0; st.wakeLeft = 0; st.loading = false;
      if (st.ro) st.ro.disconnect();
      if (!st.ro && root.removeEventListener) root.removeEventListener('resize', resize);
      st.ro = null;
      if (st.controls) st.controls.dispose();
      if (st.scene && st.mesh) { st.scene.remove(st.mesh); if (st.mesh.dispose) st.mesh.dispose(); }
      if (st.scene && st.spark) { st.scene.remove(st.spark); if (st.spark.dispose) st.spark.dispose(); }
      if (st.renderer) {
        const r = st.renderer, gl = r.getContext();
        r.dispose();
        const lose = gl && gl.getExtension && gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        if (r.domElement && r.domElement.remove) r.domElement.remove();
      }
      if (refs.stage) refs.stage.textContent = '';
      st.renderer = st.scene = st.camera = st.controls = st.spark = st.mesh = null;
      st.pts = null;
    }

    // ---- the still
    function canvasBlob(c, type, q) {
      return new Promise((resolve) => c.toBlob((b) => resolve(b), type, q));
    }
    async function still() {
      const sw = refs.stage.clientWidth, sh = refs.stage.clientHeight;
      const W = sw >= sh ? MAX_SIDE : Math.round(MAX_SIDE * sw / sh);
      const H = sw >= sh ? Math.round(MAX_SIDE * sh / sw) : MAX_SIDE;
      const transparent = refs.transparent.checked;
      const r = st.renderer, pr = r.getPixelRatio();
      r.setPixelRatio(1);
      r.setSize(W, H, false);
      st.camera.aspect = W / H;
      st.camera.updateProjectionMatrix();
      for (let i = 0; i < 6; i++) { r.render(st.scene, st.camera); await frame(); }   // let Spark sort at this size
      r.render(st.scene, st.camera);
      // read in the same tick as the render, so the picture is not blank
      const full = document.createElement('canvas');
      full.width = W; full.height = H;
      const g = full.getContext('2d');
      if (!transparent) { g.fillStyle = PAPER; g.fillRect(0, 0, W, H); }
      g.drawImage(r.domElement, 0, 0, W, H);
      const px = g.getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = -1, y1 = -1, drawn = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const on = transparent ? px[i + 3] > 8 : (px[i] !== 251 || px[i + 1] !== 246 || px[i + 2] !== 234);
        if (on) { drawn++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      const restore = () => { r.setPixelRatio(pr); resize(); };
      if (drawn < 50) { restore(); toast('The picture came out empty. Turn or zoom the splat so it shows, then try again.'); return null; }
      let out = full, w = W, h = H;
      if (transparent) {
        const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 4;
        const cx = Math.max(0, x0 - m), cy = Math.max(0, y0 - m);
        w = Math.min(W, x1 + m + 1) - cx; h = Math.min(H, y1 + m + 1) - cy;
        out = document.createElement('canvas');
        out.width = w; out.height = h;
        out.getContext('2d').drawImage(full, cx, cy, w, h, 0, 0, w, h);
      }
      const blob = await canvasBlob(out, transparent ? 'image/png' : 'image/jpeg', 0.9);
      restore();
      if (!blob) { toast('The picture could not be made on this device. Try a smaller window, then again.'); return null; }
      return { blob, aspect: w / h, type: blob.type };
    }
    function cameraRecord() {
      const p = st.camera.position, t = st.controls.target;
      return { position: round3([p.x, p.y, p.z]), target: round3([t.x, t.y, t.z]), fov: st.camera.fov, flip: st.flip };
    }
    async function putOnSheet() {
      if (st.busy || !st.renderer) return;
      setBusy(true);
      try {
        const made = await still();
        if (!made) return;
        const from = { splat: st.src, name: st.name, camera: cameraRecord() };
        if (st.reopenPic) await updateStill(st.reopenPic.id, { blob: made.blob, aspect: made.aspect, from });
        else await insertStill({ name: st.name, blob: made.blob, aspect: made.aspect, from, splat: st.blob || null });
        close();
      } catch (err) {
        toast('The picture could not be put on the sheet. Try again. If it keeps happening, the sheet may be full.');
      } finally { setBusy(false); }
    }

    // Opens a picture that is already on a sheet, at the angle it was put at.
    async function reopen(pic) {
      if (!el) build();
      st.prev = document.activeElement;
      el.hidden = false;
      const from = (pic && pic.from) || {};
      if (from.splat === 'file') {
        const blob = await store.get(`splat:${pic.id}`).catch(() => null);
        if (blob instanceof Blob) return showSplat({ blob, name: from.name || 'splat', file: from.name || 'splat.splat', from: 'file', splat: blob, cam: from.camera, pic });
        el.hidden = false;
        const msg = 'This splat file is on the device it came from. Choose it again to turn it.';
        toast(msg);
        showStart(msg);
        st.reopenPic = pic;
        renderList();
        loadList().then((list) => { entries = list; renderList(); });
        return refs.file.focus();
      }
      if (typeof from.splat === 'string' && from.splat.startsWith('https://')) {
        showStart();
        st.reopenPic = pic;
        renderList();
        setBusy(true);
        try {
          const blob = await getBlob(from.splat, from.name || 'linked splat');
          const file = fileNameFrom(from.splat);
          showSplat({ blob, name: from.name || file, file, from: from.splat, splat: null, cam: from.camera, pic });
        } catch (err) { fail(err.friendly || 'That splat could not be read.'); }
        finally { setBusy(false); }
        return;
      }
      showStart();
      st.reopenPic = pic;
      renderList();
      loadList().then(async (list) => {
        entries = list;
        renderList();
        const entry = listEntryFor(from.splat);
        if (!entry) return fail('That splat is not in the list any more. Choose it again to turn it.');
        setBusy(true);
        try {
          const blob = await fromList(entry);
          showSplat({ blob, name: entry.name, file: entry.file, from: entry.id, splat: null, cam: from.camera, pic });
        } catch (err) { fail(err.friendly || 'That splat could not be read.'); }
        finally { setBusy(false); }
      });
    }

    return { open, reopen };
  }

  V.splatUtil = { rawLink, cleanList, fileTypeOf, fileNameFrom, percentileBox, frameFor, BLOCKED, NO_3D };
  V.createSplats = createSplats;
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
