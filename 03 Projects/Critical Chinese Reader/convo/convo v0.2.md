# Critical Chinese Reader: convo v0.2

Date: 2026-12-26 · Version 0.2.0

**Jimmy:** Since this is a critical reader, give me options to drop in voice notes anywhere on the page. Track locations. Transcribe, and track in the database for later analytics.

**Built**
- 🎙 in the lower left. Drag it onto a word, a sentence or a paragraph, or tap a word and then 🎙.
- Three ways: Record (keeps the voice), Speak to text (words now, no sound kept), Type.
- Each note keeps its place, the words it was dropped on, the reading mode, the language, the length, the time and, if chosen, one of the three kinds from the brief.
- Words for a recording come from Whisper, run by Claude (`tools/transcribe.py`). No sound goes to a speech company. "Speak to text" uses the browser's own speech service, which may send the sound to Apple or Google.

**Questions**
1. When should recordings be turned into words: when you ask, or by a scheduled task once a day?
   Answer:
2. Keep the sound after the words are checked, or delete it?
   Answer:
3. What do you want to learn from the notes first: where you stop most, language against meaning, or how your view of a passage changes?
   Answer:
