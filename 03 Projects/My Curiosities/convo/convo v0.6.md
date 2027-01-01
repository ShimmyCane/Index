# My Curiosities: convo v0.6

Date: 2027-01-01

Round 6, on the five family apps. Follows convo v0.5.

## What I found first

- All five apps are archived as V1, cleaned up and waiting in draft pull requests. Nothing is merged or live.
- Habits #21, Allowances #7, Family Priorities #1, Better Parenting #4, Compass #1.
- Tests ran with stand-in databases. Nothing was tried on a real phone or with a live sign-in.
- No SQL has been applied.

## Questions

1. **Merging:** Which draft pull requests will you merge, and when?
   - Habits and Allowances now, then try them on the family's devices. The others after that. (suggested)
   - All five now.
   - Walk me through the changes first.
2. **Interest fix:** If one child's interest rounds to zero, the live job pays nobody that month. Apply the fix (allowance_interest_skip_zero.sql)?
   - I will paste it into the SQL editor myself. (suggested)
   - You apply it for me.
   - Leave it for now.
3. **Old ticks:** Applying the weekly snapshot table (to-do T15) would stop some past ticks counting, because they fall before their task's start week. I count 50, the agent counted 80. What should happen to them?
   - Change the script so every tick keeps counting, then I apply it. (suggested)
   - Apply it as it is. Those old weeks can change.
   - Do not apply T15 yet.
4. **Password hint:** The public Habits sign-in box still shows a hint about the password.
   - Remove the hint, and I will change the password. (suggested)
   - Remove the hint only.
   - Keep it.
5. **One login:** Every device uses the same login, so a child's signed-in device can edit allowances and rewards. How should this work?
   - Children get their own login that can tick tasks and look, but not change money. (suggested)
   - Keep one login. The children never use a signed-in device on their own.
   - Keep one login. I trust them with it.
6. **Grace period:** The "Streak Grace Period" setting in Habits does nothing.
   - Remove it. (suggested)
   - Make it work.
   - Leave it.
7. **Monthly targets:** A "so many days a month" task in Habits is scored as if the number were per week.
   - Score it over the month.
   - We do not use monthly tasks, so remove the choice. (suggested)
   - Leave it.
8. **Sunday extra credit:** Weekly rewards lock the first time the app is opened on Sunday, so ticks later that day earn no extra credit.
   - Lock after Sunday has ended. (suggested)
   - Keep it, so rewards can be handed out on Sunday.
9. **Withdrawals:** Allowances can show withdrawal requests, but nothing can create or approve one.
   - Remove the feature. We record withdrawals directly. (suggested)
   - Build it: the child asks, a parent approves.
   - Leave it hidden for later.
10. **Old allowance project:** The Supabase project that Allowances used before the move is still there, as far as the notes say.
    - Back it up, then pause it. (suggested)
    - It is already done.
    - Keep it running.
11. **Unsent edits:** In Family Priorities, edits that have not been sent now stay on the device after sign-out, until the same person signs in again.
    - That is right. (suggested)
    - Warn me at sign-out and let me discard them.
12. **Clearing practice:** In Better Parenting, "Clear" removes the practice record on this device only, and the next sync brings it back.
    - Clear should remove it everywhere.
    - Hide it on all devices, but keep the history in the database. (suggested)
    - Leave it.
13. **Headspace apps:** Better Parenting, Family Priorities and Compass are not fully rolled out. What do you want from them next?
    - Nothing new. I use them for a while and then tell you. (suggested)
    - Help me roll out Family Priorities first.
    - Help me roll out Better Parenting first.
    - Help me roll out Compass first.
14. **Daily use:** What annoys you or the children in Habits or Allowances? Write anything in the box below.
    - Nothing comes to mind.
