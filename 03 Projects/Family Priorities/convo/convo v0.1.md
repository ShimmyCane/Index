# Family Priorities: convo v0.1

First round, before any build. Written 2026-12-21.

## What I found first

- This is a new nursery seed. It lives in the **Family** database and uses the one shared family login, like Family Habits.
- Family Habits already has the people: `family_members` (name, avatar, colour, role). "Who are you?" and "who else?" can read from it. Nothing needs copying.
- What to Cook already has a shopping list table (`wtc_shopping`: name, quantity, unit, ticked). Shopping here can be a view of that list instead of a second one.
- Family Habits is plain HTML and JavaScript with Supabase, no build step. A new seed here would follow the same stack.
- With **one shared login**, the database cannot tell the two of you apart. "Who are you?" is a setting on each device, and anything marked private is hidden on screen only, not locked. Question 4 is about that.
- Nothing about "Family Priorities" exists yet, so there is nothing to migrate.

## Questions

1. **Look and track:** This is a grown-up tool, not a kids' game. Which look?
   - Track A with the Family Habits look (Quicksand, pastel, bold borders, big touch targets) (suggested)
   - Track B: denser and more formal, more words and options on screen
   - Calmer than both: very little colour, plain lists

2. **Devices:** Where will you use it? Pick every one you will really use.
   - [multi] Phone (suggested)
   - [multi] iPad
   - [multi] Computer

3. **Who you are:** One shared login, then a setting for "Who are you?" and "Who do you plan with?", remembered on each device. The people come from the family roster. Is that right?
   - Yes. Pick any two people from the family roster, remembered per device (suggested)
   - Yes, but fixed to the two parents only
   - No, I want a separate login for each of us (more work, and then privacy is real)

4. **Private tasks:** Some things are yours alone (private work, gifts). With one login, what should "private" mean?
   - Everything is visible to both of you. No private tasks in version one (suggested)
   - A "hide from partner" switch that hides it on screen only. It is not locked, and anyone using the shared login could still see it.
   - Private tasks wait until we have separate logins

5. **Layout:** You on the right, your partner on the left, each showing a top five. On a phone that is two narrow columns.
   - Side by side on iPad and computer. On a phone, one column at a time with a swipe or a tab between "mine" and "theirs" (suggested)
   - Side by side everywhere, even on a phone, with smaller cards
   - One combined list in a chat style, your cards on the right and theirs on the left

6. **Swipe left, hand over:** A card swiped left goes to your partner and lands at the top of their list. What happens next on their side?
   - It shows "from you" at the top. They can reply with: Got it, Not now (pick a date), or Send back with a note (suggested)
   - It just appears at the top. No replies.
   - It needs to be accepted before it counts as theirs

7. **Swipe right, options:** Which options should open? Pick any.
   - [multi] Completed
   - [multi] Archive
   - [multi] Abandoned
   - [multi] Snooze until a date
   - [multi] Move to another list
   - [multi] Delete for good

8. **No nagging:** You want to communicate well without being nagged. Which of these are in, and which are out?
   - [multi] A small badge for "new from your partner", no sound, no pop-up (suggested)
   - [multi] A quiet once-a-day summary, only if you turn it on
   - [multi] The sender sees "waiting for a reply" after a few days. The receiver is not pinged. (suggested)
   - [multi] A reminder on a task that only its owner can set for themselves (suggested)
   - [multi] Phone push notifications

9. **Talking inside a task:** Your idea is chat-like. How much chat?
   - A short message thread inside each task (suggested)
   - Only a notes box on each task. The chat look is just the layout.
   - One running chat for everything, with tasks pinned in it

10. **What a task holds:** Pick everything you want on a task. Title is always there.
    - [multi] Notes (suggested)
    - [multi] Which list it belongs to (suggested)
    - [multi] Anticipated timeline: start and finish (suggested)
    - [multi] Anticipated hours (suggested)
    - [multi] Due date
    - [multi] Checklist of smaller steps
    - [multi] A link or a photo
    - [multi] A price, for things to buy
    - [multi] Who it is for (you, partner, a child, the house)

11. **Top five, and order:** How is the top five chosen?
    - By your own drag order only. Whatever you hand over goes to the top. The first five are the top five (suggested)
    - By a priority number you set (1 to 5), then by due date
    - By drag order, but a due date can pull a task up on its own

12. **Many lists, quick switching:** You named home daily living, home garden, home repair, professional, private, children, purchases, gifts and shopping. How should they work?
    - They are tags on one pool of tasks. A row of tabs filters them, and the default "Top of mind" view mixes all lists (suggested)
    - They are separate lists. You pick one and see only that list.
    - Top of mind first, and each list is a page you open on purpose

13. **Shopping and gifts:** Shopping already exists in What to Cook.
    - Show the What to Cook shopping list here as a view, and keep one list only (suggested)
    - Make a separate shopping list here and link them later
    - Leave shopping out of version one. Gifts are a list per person, added later.

14. **Children's things:** Items about the children (a form, a dentist visit) are for the two of you to plan, not for the children to use. Right?
    - Right. Children do not use this app. They are a list and a "for" tag (suggested)
    - Later a child may get their own column

15. **Calendar:** When it links to a calendar, which one?
    - Not in version one. Just keep real dates so it can link later (suggested)
    - Google Calendar
    - Apple Calendar
    - Something else

16. **Repeating things:** This is for new things, not repeating ones. When something turns out to repeat, what then?
    - Nothing. It stays here. Repeating things go in Family Habits by hand (suggested)
    - A "make this a habit" button that sends it to Family Habits, later

17. **Finished things:** Completed, archived and abandoned tasks.
    - Keep them all, with the reason and the date. Hidden by default, and a "Done" view to look back. A 30-day undo (suggested)
    - Keep them 90 days and then clear them
    - Keep only completed ones

18. **Name and database:** Planned: the project is "Family Priorities", its tables start with `fp_` in the Family database, and they are registered in the app registry in the same step. Is that right?
    - Yes (suggested)
    - Different name: write it in the box

19. **First build:** What is the smallest first build that would already be useful? Pick what must be in it.
    - [multi] Two columns with the top five, and "Who are you?" (suggested)
    - [multi] Swipe left to hand over, swipe right for options (suggested)
    - [multi] Drag to reorder (suggested)
    - [multi] Task detail with timeline and hours (suggested)
    - [multi] Lists and tabs
    - [multi] Chat thread in a task
    - [multi] Shopping
    - [multi] Calendar

## Answers
(Written in `convo v0.2.md`. This file is not edited after the answers come in.)
