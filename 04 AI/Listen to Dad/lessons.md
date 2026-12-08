# Listen to Dad: lessons

- **Test the voice path with a stand-in.** The Kokoro model is a large download, so the test replaces `VoiceLive.generate` with a tone. That checks the WAV encoder, the made-clip cache and playback without the model. Say the real voice was not heard.
- **Collapsed panels hide their buttons from tests and from Jimmy.** The booth button sat inside a closed `<details>`. Open the panel for anything used often.
- **Copy vendored code and log it.** The Kokoro files were copied from `Voice` into this project and listed in `THIRD-PARTY.md` in the same change (Apache 2.0 licence kept in `lib/`).
- **Mock the database at the network layer for the first test.** Intercept the project URL in Playwright and answer sign-in, the member link, the names, uploads and downloads. This checks the code paths without real family credentials. Say the real sign-in was not tried.
- **Give the family database the same shape as the app's local data.** Local profiles become family members when signed in, and the clip key stays the same, so one lookup works for both. A profile switch then needs no new code.
- **A sign-in can only write its own rows.** Storage folders and row policies both key on the member, so a signed-in person cannot overwrite another person's recording. Check the policy in SQL, and say that a live signed-in session was not tested.
- **Use the new function in policies only, and revoke it from anon.** The two helper functions are callable by signed-in users (the policies need that); the advisors flag this as a warning, the same as the existing `mm_` functions.

## Round 2 to 6: the grid, the layers, the family database (2026-12-08)

**Reading the request**
- **"Go on forever" was read two ways, and I picked the wrong one.** I made the nine sayings repeat as you scroll, and Jimmy saw three copies of the same tiles. He had meant the grid should grow with each new phrase. Next time, when a new request sounds like it cancels a confirmed decision, state both readings in one line and ask before changing the code. Then the reversal costs one reply, not a revert.
- **"Three dots, so tiles once" was a short cue for a bigger point.** The dots already carried the layer. Read a short objection as "this is what I see", and ask for the screen it describes before rebuilding.
- **Check the decision record before a reversal.** The convo file had the answer ("go on forever") in plain words. Searching the convo first would have caught the misreading.

**Layers and the grid**
- **A layer is a setting, not a set of tiles.** Showing three layers as three rows of identical tiles made the screen look duplicated. A dot pager beside the profile, with tap and swipe, kept the one row of tiles and still showed the layer.
- **The first build's default voice is adult.** Kokoro has no child voice; `af_sky` is the stand-in and the choice is recorded in the convo, not decided silently.

**Family database**
- **Check the live tables before choosing a prefix.** The Family project already had `family_members`, `gen_notes` and 114 registry rows. The new tables used the `listen_` prefix, and the registry check showed none unregistered.
- **Link a sign-in to a person by hand.** A `listen_members` row per sign-in keeps self-service sign-up out of the family's data. Document the manual step in `database.json` and the brief.
- **Changing a profile's identity changes its keys.** When signed in, local profiles give way to family members, so recordings kept under the old local name no longer play. Say so before the first sign-in, not after.
- **Storage paths carry the format.** A re-recording in a different format (webm then mp4) leaves the old file behind. Known gap; the index row points at the new one.
- **Deleting a saying on one device removes it everywhere on the next sync.** That is the intent, but it is a shared action, so say it in the panel hint before anyone relies on it.
- **Advisors flag the helper functions as callable by signed-in users.** This is needed for row policies. Record the reason in the brief rather than suppressing the warning.
- **`gen_notes` identifiers differ from the N-0001 sequence.** The sequence needs a counter, which two devices can race on. A time-and-random id avoids that, at the cost of breaking the pattern. Recorded in `database.json`.

**Testing**
- **Chromium's fake microphone makes the recording path testable.** Launch with `--use-fake-device-for-media-stream` and `--use-fake-ui-for-media-stream`. A real iPad microphone is still untested.
- **Mock the whole database, then test a signed-in person's own row only.** Intercept the project URL. Check that a sync uploads the signed-in member's files and downloads another member's, with the right folder names.
- **Closed panels hide controls from tests.** A click on a button inside a closed `<details>` times out. Open the panel first, in the test and in use.
- **Look at the screen after each layout change.** The header wrapped onto two rows at 390 px; the test passed because nothing overflowed. Only the screenshot showed it.

**Process**
- **Commit and push before the stop hook asks.** The hook named the uncommitted files; a clean run was one privacy scan, one commit, one push.
- **Draft, then ready, then merge only on "merge".** Marking a PR ready and merging it are both outward steps; do them only on the user's word, and say which PR.
- **Stacking on an open draft puts unrelated work in the same PR.** PR #315 now carries the single-showing grid and the family database. Say so in the summary, or branch from `main` for the next change.
- **Restart the branch from `main` after a merge**, as the git rules say, so each PR holds one change.
