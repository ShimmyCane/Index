# Family Priorities: convo v0.2

Answers to convo v0.1, pasted from the answer form on 2026-12-21. v0.1 is unchanged. Claude's readings follow each answer that needed one.

## Answers
1. **Look and track:** Calmer than both: very little colour, plain lists. (Differs from the suggestion, which was Track A family look.)
   - *Claude reads this as:* Track A's touch targets and ⚙️ drawer, but a quiet palette (off-white, grey ink, one accent), no cartoon styling, few words.
2. **Devices:** Phone.
3. **Who you are:** Yes. Pick any two people from the family roster, remembered per device.
4. **Private tasks:** Everything is visible to both. No private tasks in version one.
5. **Layout:** Side by side on iPad and computer. On a phone, one column at a time with a swipe or a tab between "mine" and "theirs".
   - In his words: "Have toggle inside setting to expand list."
   - *Claude reads this as:* a ⚙️ setting "Show full lists" that turns each column from the top five into the whole list.
6. **Swipe left, hand over:** It needs to be accepted before it counts as theirs. (Differs from the suggestion.)
   - *Claude reads this as:* a handed-over task lands at the top of the partner's list marked "from <name>", still pending. The partner taps Accept, or Send back with a note. Until accepted it stays the sender's responsibility.
7. **Swipe right, options:** Completed, Abandoned, Snooze until a date, Move to another list, Delete for good. (No Archive: Completed and Abandoned already keep the history.)
8. **No nagging:** A small badge for "new from your partner", no sound, no pop-up. Nothing else: no "waiting for reply" on the sender's side, no reminders in version one.
9. **Talking inside a task:** A short message thread inside each task.
   - In his words: "Oh I like this. It's like a small Slack room inside each task for tracking."
10. **What a task holds:** Notes, which list, anticipated timeline (start and finish), anticipated hours, a price.
    - In his words: "Relative priority."
    - *Claude reads this as:* a 1 to 5 relative-priority field on each task, shown on the card and in the detail. It does not change the order by itself (question 11 sets the order). Due date was not picked, but question 11 needs one, so it is included.
11. **Top five, and order:** By drag order, but a due date can pull a task up on its own.
    - *Claude reads this as:* tasks due within a window (default 3 days, including overdue) float above the rest, soonest first; everything else follows the drag order. The window is a ⚙️ setting.
12. **Many lists:** Top of mind first, and each list is a page you open on purpose.
13. **Shopping and gifts:** A separate shopping list here, linked later. (Differs from the suggestion, which was a view of What to Cook's list.)
14. **Children's things:** Right. Children do not use this app. They are a list and a "for" tag.
    - Also asked: "We use calendar for scheduling. Will you be able to automatically update calendar from a webpage, or would it need a scheduled sync?" See *Calendar: how it could work* below.
15. **Calendar:** Not in version one. Keep real dates so it can link later.
16. **Repeating things:** Nothing. It stays here. Repeating things go in Family Habits by hand.
    - Note: the Family Habits repo is for building better habits.
17. **Finished things:** Keep them all, with the reason and the date. Hidden by default, a "Done" view to look back, a 30-day undo.
18. **Name and database:** Yes. Family Priorities, `fp_` tables in the Family database, registered in the same step.
19. **First build:** Not sure yet. In his words: "Build it all, with parallel agents."
    - *Claude reads this as:* build everything in v0.1's question 19 except Calendar (question 15 put it after version one). Shopping is included, as its own list (question 13).

## Calendar: how it could work
A web page cannot quietly write into your calendar by itself. Three real options, from simplest:
1. **"Add to calendar" per task** (an `.ics` file). One tap, no sign-in, works for Google and Apple. Nothing is automatic.
2. **A subscription feed.** A small Supabase Edge Function publishes your tasks' dates as one calendar URL. Both calendars subscribe once and refresh it on their own schedule (Google can take many hours). No Google login needed. It is one-way: tasks to calendar.
3. **A real sync with Google Calendar.** A scheduled function (Supabase can run one every few minutes) or the page itself, using a Google login you authorise once. This is the only one that is near-instant and can write both ways. It needs a Google Cloud project and a stored refresh token, and it is the most to maintain.

So yes: a scheduled sync is the automatic route, and the page alone is not enough. I suggest option 1 first (cheap, no setup), then option 2 if you want it hands-off. Which calendar do you use, Google or Apple? That decides option 3. Not built in this round.

## Build in this round
Everything in v0.1 question 19 except Calendar: two columns and the top five with "Who are you?", swipe to hand over (with accept or send back), swipe right for options, drag to reorder, task detail (timeline, hours, price, relative priority), lists, the message thread in each task, shopping. Quiet look, phone first, works on the device when not signed in.

## Open questions for next round
1. Calendar: which one, and is a subscription feed enough?
2. Relative priority: is 1 to 5 right, or Low, Normal, High?
3. When a task is sent back, should the sender be badged? (Built: yes, as "sent back".)
