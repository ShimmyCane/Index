# Family Priorities: version log

| Version | Build | Tint (`--paper`) | What changed |
|---|---|---|---|
| 0.1.7 | 2026-12-25-1 | #efeee9 | New Calendar tab: a month grid with dots (orange = due date, green = event from start to end). Filters: Mine or All family; Events, Due dates or All items. Tap a day for its items; tap an item to open it. New "Notes for improvement" box in ⚙️: saved on this device, and to the family database (`gen_notes`, project Family Priorities) when signed in, with the screen it was written on. Mark done or reopen. |
| 0.1.6 | 2026-12-22-2 | #f0efea | New setting "Reorder partner's list" in ⚙️, off by default. Your partner's list is locked (no drag, handle hidden) until it is turned on. Your own list can always be reordered. |
| 0.1.5 | 2026-12-22-1 | #f1f0eb | On a phone the whole app is 90% of the screen width, centred (about 10% narrower). Tablets and computers unchanged. |
| 0.1.4 | 2026-12-21-5 | #f2f1ec | Pinch zoom is off (for iPhone focus zoom). "Add task" is now one text box, like a message: a task on the first line and a date or priority on the next line or at the end (tomorrow, 3 d, fri, 12/23, a trailing ** for priority 5). "More options" opens the full form. |
| 0.1.3 | 2026-12-21-4 | #f3f2ed | Every text field is at least 17 px, so iPhone Safari should not zoom in when a field is tapped (a safeguard for fields added later too). |
| 0.1.2 | 2026-12-21-3 | #f4f3ee | Fits a 375 px phone with no overflow (checked at 320 px too); larger text and 48 px controls; the message thread looks like a messaging app (your messages on the right, partner's on the left). "Add to calendar" in each task's options downloads an .ics file for Apple Calendar. Answers from convo v0.3 applied: Apple, priority 1 to 5, sent-back badge. |
| 0.1.1 | 2026-12-21-2 | #f5f4ef | Priority shows as "Priority 5" on the card; the detail label says 1 to 5, 5 is highest. List editor on the Lists tab: a New list tile, Edit on each list (rename, emoji, delete; its tasks move to No list). Cimarron list added to the database. |
| 0.1.0 | 2026-12-21-1 | #f6f5f1 | First build. Two columns with the top five, hand over by swipe with accept or send back, swipe right for options, drag to reorder, task detail with a message thread, lists, Done, shopping, ⚙️ drawer. Works on the device without sign-in; family database tables applied 2026-12-21, see `database.json`. |
