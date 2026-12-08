# Listen to Dad: brief

**Status:** MVP 0.2.0 (2026-12-08). Device storage works without sign-in. Family database sign-in, sync, notes and the version log are built and tested against a mocked network. Not yet tried with a real family sign-in, a real iPad, or the real Kokoro voice.

**Goal:** a family grid of short voice sayings (brush teeth, toilet, shower, eat, shoes, bag, leaving soon, stop and listen), each with an emoji and three layers (calm, firm, serious), recorded by each person in their own voice. The grid shows the sayings once and grows as phrases are added in the lab.

**Decided (convo v0.1 and v0.2):**
- Track A, family play. No "we're done" tap, no timer. Nine stock sayings confirmed.
- Layers: calm, firm, serious, as a dot pager beside the profile (tap or swipe).
- Default voice Kokoro `af_sky` (adult; a child's voice is open), made in the browser and cached on the device.
- Sound booth: tap ● to start, tap ■ to stop; closing the booth stops and saves. Each person records their own; a guest can too; missing clips play the default voice.
- Login: the family login. Each sign-in is linked by hand to one family member. People come only from `family_members` (cached on the device); nobody is added in the app. Guest is always there.
- Storage: a private bucket `listen-clips` in the Family project, folders by member; index table `listen_clips`; sayings in `listen_sayings`.
- Notes for improvement go to the shared `gen_notes` table (project 'Listen to Dad') when signed in, and stay on the device otherwise.

**Built (0.2.0):** `index.html`, `css/style.css`, `js/app.js`, `js/family.js`, copied `js/live.js`, `js/live_worker.js`, `lib/kokoro.web.js`. Settings and sayings in localStorage; notes in localStorage; recordings and made clips in IndexedDB. Database: `database.json`, `supabase/001_listen_family.sql` (applied as `listen_to_dad_family`).

**Open:**
- A real family sign-in: create the auth user in the dashboard, then insert the `listen_members` row by hand.
- Countdown on the grid (not decided).
- Child's voice: `af_sky` for now; pitch or a real recording later.
- Deleted sayings are removed from the database on the next sync (no undo across devices).
- Check on a real iPad: the recording format (mp4 or webm), the upload, and the grid.
