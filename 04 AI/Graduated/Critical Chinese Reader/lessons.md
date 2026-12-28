# Critical Chinese Reader: lessons

## Gathered from the linked repos (2026-12-25)

Four Haiku agents read one repo each. Items marked ✓ were checked again in the source; the others are as reported.

### Chinese Character Strokes
- **One reading per character is not enough.** ✓ Its batches are hand-entered with a single pinyin each. An essay needs the reading in context.
- **Count every item against the source.** A photo check caught a missing character. Here: joined tokens must equal the original.
- **A font subset only covers the characters it was built from.** New text falls back to the system font without warning.
- **Linking in:** ✓ `sheet.html?ch=字` works only for characters it holds, and otherwise opens a default character. `worksheets.json` lists what exists. Its tracing game takes no link.
- Reusable: `js/ink.js` (handwriting strokes stored 0 to 1, replay), the WenKai subset tool, stroke data.

### Adventure
- **Private text in the database, only seed text in the repo.** The pattern to follow.
- **"Signed in" is not a permission.** ✓ Its policies are `to authenticated using (true)`. Speech Therapy is reported to do the same. Private essays need an owner or role check.
- **Do not ask for sign-in before showing the offline copy.** ✓ The page waits on sign-in, then loads, so a new offline device never reaches the bundled copy.
- **AI work happens in a Claude session** that writes to the database. The page only shows the result.
- **Do not wait on the network between a tap and playing audio.** Mobile browsers may block it. Not tested on an iPad.
- Reusable: `js/common.js` (gear, errors, sign-in, 8-second timeout), text size as one CSS variable.

### Speech Therapy
- **Decide how deletes sync before syncing.** Push only adds and pull adds back, so a deleted item returns. Notes and vocabulary need a "deleted" mark.
- **A default profile per device makes duplicate people.** Choose the person from one list.
- **Device Chinese voices vary.** Prefer recorded clips; wait for the voice list to load before choosing.
- Reusable: IndexedDB clip store, headless tests with a mocked database.

### Felix Gear Wars (the Lore reader)
- **A matching count does not prove a match.** ✓ `make_lore.py` accepts old timings when the number of paragraphs is the same, so an edit inside a paragraph keeps wrong highlights. Its own audio tool uses a text hash, which is right.
- **Paragraphs addressed by position break notes.** Fine for display, not for annotations.
- **Save the place inside a chapter,** not only which chapters were read. Neither reader does this.
- **Merge records one by one.** Keeping only the newer whole section loses one device's changes.
- Reusable: `js/notes.js`, `js/family.js`, the headless page check skill.

## From our own test (2026-12-25)
- **Automatic pinyin is a draft.** Common words were wrong (很长, 得), with nothing to show doubt. List the characters with several readings and have a person confirm them.

## From the first build (2026-12-25)
- **Two tools can agree and both be wrong.** Comparing pinyin engines caught some errors; others showed up only when a reader went through the lines. Keep the read-through.
- **On a phone, a long paragraph needs its English under each sentence.** Under the paragraph, it is a full screen away.
- **A sandbox proxy can sign requests for you.** A "public key only" request came back with rows, because the proxy replaced the key. Test access inside the database, by setting the role.
- **A test's secret must be a unique string.** The password "good" was found in storage, inside a dictionary entry.
- **Do not publish what describes a private text.** A font subset, a word list or a question about a line would give parts of it away.

## Voice notes (2026-12-26)
- **Record first, words later.** A tablet cannot record and run speech recognition at once, so the sound is kept and Whisper writes the words afterwards.
- **Newest wins needs a clock guard.** A row written by a machine whose clock runs ahead undid a delete on the device. An edit's time is now always later than the version it changes.
- **Store sound as bytes, not as a blob,** in the browser database, and save it before any network call.
- **Keep the quoted words with the place.** Sentence numbers can shift when a text is prepared again; the quote shows when a note no longer fits.
- **faster-whisper 1.2.1 needs `av` below 17.**

## The whole book (2026-12-26)
- **Parallel translators need one brief and one name list,** and still differ on new names. Search the joined text for variants and fix them before loading.
- **localStorage is too small for a book** (and shared by every page on the site). Keep texts in IndexedDB; then nothing may assume the page is drawn as soon as it loads.
- **`content-visibility: auto` made a long chapter eight times faster to draw,** but off-screen heights are guesses: aim at the saved place again for a few frames.
- **A fix made in a joined file is lost on the next join.** Fix the chunk.
