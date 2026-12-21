# Family Priorities: to do

## From the 2026-12-21 notes (not yet built)
1. **Fit a narrow iPhone with no zoom.** Make everything fit at 375 px. Raise the text size and cut the width of the panels, cards and sheets. Make the task messages look like a messaging app. Check on a real iPhone that typing in a task and in a new task does not zoom the page. (Chromium shows all fields at 16 px already, so the cause is not yet confirmed.)
2. **Call out priority.** Priority runs 1 to 5, and 5 is highest. Say so on the detail sheet and on the card ("Priority 5"). Ordering does not use priority yet.
3. **Tagline.** Agree the wording with Jimmy and Ying before adding one under the title.
4. **Cimarron list.** Add a list named "Cimarron". Not yet done: the Supabase connector was removed from the session, so the list has to be added by hand (SQL in the convo or from the app once signed in).
5. **List editor.** On the Lists tab, add a "New list" tile, and let each list be renamed, given an emoji, or deleted (its tasks move to "No list"). Needs `updateList` and `removeList` in `js/store.js`.

## Still open from the plan
6. Calendar (convo v0.2, "Calendar: how it could work"). Waiting on which calendar and whether a subscription feed is enough.
7. Link shopping to What to Cook (`wtc_shopping`) once the separate list has been used for a while.
8. Real-device check on a phone (swipe, drag, typing). Live sign-in check with the family login, using the app's own sign-in (the database is live now).
9. Ask whether relative priority should be 1 to 5 or Low, Normal, High. (Answer so far: 1 to 5, 5 highest, see item 2.)

Not planned: private tasks, reminders, notifications, repeat tasks (Family Habits).
