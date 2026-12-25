# Felix skittles: lessons

- 2026-12-24: A graham cracker is itself fairly vivid tan (saturation about 0.55), so a fixed colour threshold is fragile. Measure the tan in each picture and ask orange and yellow to be more vivid than it.
- 2026-12-24: Let the drawn samples go through the same reader as a photo, so "Try one" is also a test of the reader.
- 2026-12-24: Packing audio samples as base64 in a classic script lets recorded sound work from file://, without fetch.
- 2026-12-24: Sound worked on a PC and not on an iPhone. Claim the `playback` audio session and wake the engine on finger-up, click and key. Rhythm Sticks had solved this already: before using sound, microphone or camera, look in the nursery's `04 AI/Graduated/*/lessons.md`, not only the pool.
- 2026-12-24: Headless Chromium lets sound start far more freely than an iPhone. To test the first tap, simulate the rule: start the engine suspended and allow `resume()` only inside a finger-up, click or key event.
- 2026-12-24: A colour model learned from a few pictures reads worse than fixed rules under a light it has not seen (17/24 against 23/24). Balance each picture against something always in it (the cracker), let the rules decide anything unfamiliar, and score each photo without itself.
- 2026-12-24: Copying a picture to the clipboard: build the picture inside the tap, pass the image as a promise in the same ClipboardItem as the text, fall back to image only, and always offer Save as a file, because a clipboard refusal is silent on a phone.
- 2026-12-24: Guessed colour limits failed on real pictures (34/65). Label a few real photos, print each candy's hue, saturation and brightness, and set the limits from those (57/65).
- 2026-12-24: Finding things by shape, not colour: average the picture down to about 320 px first (screen stripes glue everything together), fill only small holes (a cracker's rim encloses the whole cracker), and ask for a gap between things.
- 2026-12-24: A comment added in the middle of a line silently removes the rest of the line. Edit whole lines, and run the browser check, not only the node tests.
