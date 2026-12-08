# Listen to Dad: lessons

- **Test the voice path with a stand-in.** The Kokoro model is a large download, so the test replaces `VoiceLive.generate` with a tone. That checks the WAV encoder, the made-clip cache and playback without the model. Say the real voice was not heard.
- **Collapsed panels hide their buttons from tests and from Jimmy.** The booth button sat inside a closed `<details>`. Open the panel for anything used often.
- **Copy vendored code and log it.** The Kokoro files were copied from `Voice` into this project and listed in `THIRD-PARTY.md` in the same change (Apache 2.0 licence kept in `lib/`).
- **Mock the database at the network layer for the first test.** Intercept the project URL in Playwright and answer sign-in, the member link, the names, uploads and downloads. This checks the code paths without real family credentials. Say the real sign-in was not tried.
- **Give the family database the same shape as the app's local data.** Local profiles become family members when signed in, and the clip key stays the same, so one lookup works for both. A profile switch then needs no new code.
- **A sign-in can only write its own rows.** Storage folders and row policies both key on the member, so a signed-in person cannot overwrite another person's recording. Check the policy in SQL, and say that a live signed-in session was not tested.
- **Use the new function in policies only, and revoke it from anon.** The two helper functions are callable by signed-in users (the policies need that); the advisors flag this as a warning, the same as the existing `mm_` functions.
