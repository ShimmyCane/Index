# Advanced volume 4: process, testing, release and hosting

Cross-cutting rules. Questions this answers: how do I know a change reached the device? How do I keep a merge honest? How do I test a page that loads a big file or a model? How do I host what needs a microphone or a database?

Sources: `FISH` Fishes, `PA` Paper Airplanes, `FGW` Felix Gear Wars, `M3D` Make 3D, `FMZ` Felix Maze, `VOICE` Voice, `EW` Expansion Wars, `GC` Generate Clouds, `GROW` Growth.

## A. Be sure a change reached the device

1. **A fix can be merged and still not reach the device.** Scripts without a cache stamp let a device keep the old file. Put the build number on every script and style link (`?b=`) and show it on screen.
   - *Example:* two builds both said v0.11; a bug the tests could not reproduce was an old file on the device.
   - *Source:* `FISH` working process.
2. **Ask which build the device shows before chasing a bug.** A bug that does not reproduce is often a stale file.
   - *Source:* `FISH` working process.
3. **Bump the version and the cache-buster together.** VERSION stayed at 0.1.0 for eleven rounds, so the player could not tell an update had arrived.
   - *Source:* `PA` round 11; `PA` round 22 (VERSION and page links drifted apart); `Athena-s-Piano-Companion:sing/ai/lessons.md` (every script link carries the app version, or a phone runs old code unseen).
4. **Confirm a merged change on the live URL.** The local file is not the live page; GitHub Pages serves `main`.
   - *Source:* `M3D` round 7; the book's own rule H7.
5. **Count the requests a page makes.** The screen can look ready while a 37 MB script loads behind it.
   - *Source:* `M3D` split the front page.

## B. Merges and branches

6. **"Merged" does not mean on main.** Three PRs reported merged did not have their work on `main`; the merge later brought in 57 files. Compare the branch with `origin/main` before saying it landed.
   - *Source:* `FGW` planning "what went wrong" #1.
7. **Fetch before you branch.** A checkout of a stale origin silently removed work from the local tree.
   - *Source:* `FISH` working process.
8. **Re-run a check on the current main before reporting a bug.** Two false alarms came from stale code.
   - *Source:* `FISH` working process.
9. **Mark a draft ready before a merge, and pin the merge to a head SHA.** A draft refuses the merge; a pinned SHA stops a late push slipping in. Take the full SHA from the repo, never type it.
   - *Source:* `M3D` (merging the PR); `FISH` working process.
10. **A conflict in a generated file: rebuild it, do not merge it by hand.** Keep both sides of any notes or list that two branches extended.
    - *Source:* `M3D` Earth V22; `M3D` requests.
11. **Changelog in the same PR.** PRs shipped without a changelog line until it became part of the change.
    - *Source:* `FISH` working process.
12. **Run a publish alone, check it, then regenerate.** Chained commands stopped after the publish, and the rest never ran.
    - *Source:* `FGW` Book 4 #11.

## C. Finding what is wrong

13. **Find the cause by removing one thing at a time.** Three one-shot renders (clear weather, shadow off, overlay off) found a seam in minutes.
    - *Source:* `PA` round 18.
14. **Check the test before the page.** A test that switched tabs in the wrong order looked like a broken page.
    - *Source:* the book's own tools rule T8.
15. **After a rename, search for the old word.** "Book 2" still showed in game messages after the rename.
    - *Source:* `FGW` planning #4.
16. **Re-read a file before editing it after anything else changed it.** An edit on a stale copy undoes someone's change.
    - *Source:* `FGW` planning #8.
17. **Print a sample of any generated text.** A generator once doubled a join and spaced every letter; nothing printed it back.
    - *Source:* `FGW` planning #2.
18. **A zero-error bar that hides errors is a bug.** A try/catch that hides an error must be reported, not passed.
    - *Source:* `FISH`; `FMZ` #20 (offline is not an error).

## D. Testing with pictures and numbers

19. **Compare pixels with and without the answer.** A geometry check missed a layering bug that pixels caught; the answer drawn over a bridge it passes under.
    - *Source:* `FMZ` #16, #17.
20. **Check what is drawn, not only the model.** Record each line as it is drawn and test against those.
    - For a puzzle set in words, solve it with separate code that reads only what the player sees.
    - *Source:* `FMZ` #12; Athena's world V3 (breakfast clues, checked by a separate solver).
21. **Compare a new screenshot with an old one of the same view.** The plane sat off-centre; a side-by-side showed it.
    - *Source:* `PA` round 2 fix.
22. **A positive control proves the detector works.** Run it on a known-bad input first.
    - *Source:* `VOICE` #18.
23. **Measure balance and top speed before tuning by feel.** See vol-1, section A.
    - *Source:* `PA` round 19, 26.
24. **Test touch with real touch events.** Mouse events miss pinch and scroll problems.
    - *Source:* the book's rule T12; `M3D` pinch on iPad.
25. **Give a flaky check one retry of the set-up, and print both numbers.**
    - *Source:* `FISH` working process.
26. **Use a test target bigger than the thing next to it.**
    - *Source:* `FISH` working process.
27. **Keep test scripts out of the repo.** They live in the scratchpad; the notes keep the method.
    - *Source:* `GC`; `M3D` small test models.

## E. Big pages and slow checks

28. **Bake the slow result once; check it against a fingerprint.** A 40 s replay becomes a cache that loads from `file://`.
    - *Source:* `PAPER` #9.
29. **Give a model its own host in tests.** Redirect a hosted model's files to local copies, and mark any rebuilt file as unverified.
    - *Source:* `VOICE` #8.
30. **A large response can break a test route.** A 92 MB body cannot go through the route call; answer with a redirect to a local server.
    - *Source:* `VOICE` #7.
31. **Run long checks in the background and wait on the log.** Polling a 37 MB bundle in the foreground stalls the shell.
    - *Source:* `M3D` requests and to-do.
32. **Time the generator after any bias change.** A capped restart budget brought one size from about 800 ms to about 100 ms.
    - *Source:* pool, "Generated puzzles" (Chinese Character Sudoku, 2026-11).

## F. Hosting and offline

33. **Pages for anything with a microphone, a database or downloads.** The artifact preview cannot do them.
    - *Source:* the book's rule H1.
34. **Offline is not an error.** Say "this device only" rather than adding an error each load.
    - *Source:* `FMZ` #20.
35. **Classic scripts, not modules, for files opened by double-click.** Modules do not load from `file://`.
    - *Source:* `M3D` round 1.
36. **Prefix storage keys per app.** Nursery and graduated pages share one origin, so storage carries over.
    - *Source:* the book's rule H8.
37. **A shared page must be self-contained unless the viewer serves sibling files.** A page that fetched its own data file worked from a local server and failed for readers on the published link. Test the published link.
    - *Source:* `FGW` Book 4 #12.
38. **Keep AI keys out of the browser.** Run model calls between sessions in the background.
    - *Source:* the book's rule H4.
39. **Measure a model's sound on a device.** Headless checks cannot judge sound; say so in the report.
    - *Source:* `VOICE` #17.
40. **Name what was not tested, every time.** Real iPad, real finger, sound, sign-in and print are on the list each time.
    - *Source:* the book's rule W2; `FISH` (device checks).

## G. Added 2026-12-31

41. **A command's enable check tests the thing it was asked to act on.** A check that looks at something else can offer the command when it cannot work.
    - *Source:* `Drawing-on-Vellum:ai/lessons.md`.
42. **Render each printed sheet to check its layout.** A text-width checker cannot measure layout.
    - *Source:* `Learning-to-Draw:04 AI/lessons.md`.
43. **Before closing an old pull request, compare its files with where the work moved.** Anything that never arrived is easy to lose once it is closed.
    - *Source:* `Index` 2026-12-31.

## H. Added 2027-01-01

44. **An archived version that shares a save with the new one keeps the fields and items it does not know. Patch it before freezing it.** V2 dropped unknown bag things and placed things, so opening it would have removed V3 rewards.
    - *Example:* Test old, then new, then old again: open with the new version, open with the archive, open with the new one, and check the new items are still there.
    - *Source:* Athena's world V3.
45. **For parallel agents, write one short contract file, a working stub for each part and a separate file set for each agent, then use an integrator and a separate reviewer.** Four builders worked at once with no clashes.
    - *Example:* A `CONTRACT.md` names what each part gives and takes; each stub already runs, so a builder replaces only its own files.
    - *Source:* Athena's world V3.
46. **Each device sends its running total per day and area as an upsert, not steps. Stop the clock after two minutes without a touch, keep counts only (never typed words), and show the off switch.** A repeated send of a total never counts twice; a repeated step does.
    - *Example:* The row is keyed by device, day and area; sending it again overwrites it with the same number.
    - *Source:* Athena's world V3.
47. **Read play time one person at a time, set no streaks or targets, and ask before concluding.** The number alone cannot tell enjoyment from being stuck.
    - *Example:* A long visit to one area is a reason to ask "was that fun, or hard?", not a score.
    - *Source:* Athena's world V3.
48. **When a drawing lives in a save, keep it as thinned strokes, not as an image.** Thinned whole-number points fit in the save and repaint at any size; an image does not belong there.
    - *Example:* Store each stroke as a short list of rounded points, and repaint from the list.
    - *Source:* Athena's world V3.
49. **Test saved data through a local http server, not from `file://`.** Headless Chromium on `file://` sometimes returned empty storage after a reload: 3 of 16 tries, against 0 of 16 over http. The cause is unknown.
    - *Example:* Serve the folder, save, reload, and read the value back.
    - *Source:* Athena's world V3.
50. **When the owner gives a standing permission, record it in the always-loaded preferences file.** Otherwise each new session asks again.
    - *Example:* Standing SQL access is recorded as preferences section 14, with what still needs asking.
    - *Source:* Athena's world V3.
