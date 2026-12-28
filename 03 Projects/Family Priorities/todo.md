# Family Priorities: to do

## From the 2026-12-21 notes (not yet built)
1. ~~**Fit a narrow iPhone with no zoom.**~~ Built in 0.1.2 and checked in headless Chromium at 375 and 320 px (no overflow, inputs 17 px). Still to check on a real iPhone: zoom on focus, typing in a task and a new task. (Chromium showed all fields at 16 px already, so the zoom cause is not yet confirmed.)
2. ~~**Call out priority.**~~ Done in 0.1.1: the card says "Priority 5" and the detail label says "1 to 5, 5 is highest". Ordering still does not use priority.
3. **Tagline.** Agree the wording with Jimmy and Ying before adding one under the title.
4. ~~**Cimarron list.**~~ Done 2026-12-21: added to `fp_lists` in the Family project (display order 8, no emoji).
5. ~~**List editor.**~~ Done in 0.1.1: "New list" tile, Edit on each list (rename, emoji, delete; its tasks move to "No list"). Tested in a headless browser at 375 px; not yet on a real phone.

## 0.1.7 (2026-12-25)
10. ~~Calendar view with filters (Mine or All family; Events, Due dates, All items).~~ Built in 0.1.7 (`js/calview.js`). Checked headless at 375 px with demo data and a test event.
11. ~~Notes for improvement box in ⚙️.~~ Built in 0.1.7 (`js/notes.js`, `gen_notes`). Checked headless with a saved note. The live write and the view from the other device are not yet checked.

## Still open from the plan
6. ~~Calendar.~~ Apple (convo v0.3). Option 1 is built in 0.1.2: "Add to calendar" downloads an .ics file per task. Still open: option 2, a subscription feed that Apple Calendar can subscribe to (needs an Edge Function), and a check that Apple Calendar imports the file.
7. Link shopping to What to Cook (`wtc_shopping`) once the separate list has been used for a while.
8. Real-device check on a phone (swipe, drag, typing). Live sign-in check with the family login, using the app's own sign-in (the database is live now).
9. ~~Relative priority.~~ Answered 2026-12-21 (convo v0.3): keep 1 to 5, 5 highest. Shown on the card and in the detail.

Not planned: private tasks, reminders, notifications, repeat tasks (Family Habits).

To check on a real phone for 0.1.7: the Calendar filters and the day list; saving a note while signed in, and that it shows in the other person's ⚙️ panel.
