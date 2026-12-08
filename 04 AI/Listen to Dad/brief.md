# Listen to Dad: brief

**Status:** MVP 0.1.0 built (2026-12-08). Device storage only. Not yet tried with the real Kokoro voice or on an iPad.

**Goal:** a family grid of short voice sayings (brush teeth, toilet, shower, eat, shoes, bag, leaving soon, stop and listen), each with an emoji and three layers (calm, firm, serious), recorded by each person in their own voice.

**Decided (convo v0.1 and v0.2):**
- Track A, family play. Grid never ends (no "we're done", no timer). Nine stock sayings confirmed.
- Layers: calm, firm, serious. Default voice Kokoro `af_sky`, made in the browser and cached on the device.
- Sound booth: tap ● to start, tap ■ to stop; closing the booth stops and saves. Each person records their own; a guest can too.
- Missing clip plays the default voice.
- Lab: add or edit sayings and emojis, record in place.
- Storage plan: a private bucket in the family database, read only with a family login. Not built yet.

**Built (MVP 0.1.0):** `index.html`, `css/style.css`, `js/app.js`, copied `js/live.js`, `js/live_worker.js`, `lib/kokoro.web.js`. Settings and sayings in localStorage; recordings and made clips in IndexedDB.

**Open:**
- Database sync and login (family Supabase, `listen_` tables, `database.json`, private bucket).
- Countdown on the grid (not decided).
- Child's voice: `af_sky` for now; pitch or a real recording later.
- Check the real Kokoro voice and a real iPad microphone.
