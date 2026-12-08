# Listen to Dad: lessons

- **Test the voice path with a stand-in.** The Kokoro model is a large download, so the test replaces `VoiceLive.generate` with a tone. That checks the WAV encoder, the made-clip cache and playback without the model. Say the real voice was not heard.
- **Collapsed panels hide their buttons from tests and from Jimmy.** The booth button sat inside a closed `<details>`. Open the panel for anything used often.
- **Copy vendored code and log it.** The Kokoro files were copied from `Voice` into this project and listed in `THIRD-PARTY.md` in the same change (Apache 2.0 licence kept in `lib/`).
