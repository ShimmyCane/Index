# English Class: convo v0.11

Jimmy: the upper right corner should show the profile of who is learning. The page should be tailored to age groups and start easier: get to know each other, a few quick questions, and a short blurb about what the page does. Too much information is on the page. Focus attention from a teaching point of view.

## Built (build 2026-12-11-6)
- **Upper right:** a profile chip showing the learner's name and age band. Tapping it opens the settings where the family member is chosen.
- **First view (only until someone is set up):** one blurb about what the page does and that answers stay on the device; then "Hi! What is your name?"; then "How old are you?" (4 to 13 or older); then three quick questions (stories, how reading feels, what to get better at). The "All parts" list is hidden until then, so the screen has one job.
- **After set-up:** one greeting and one Start button for the reading. The parts are folded under "All parts".
- **Age bands:** little (6 and under), early (7 to 9), older (10 to 12), adult (13 and over). The reading start is open for older and adult. For little and early learners the page says the reading for that age is being prepared; it does not show adult texts.
- **Settings:** "Get to know someone new" starts the set-up again for the same person. The profile is kept on the device per person.
- Device note shortened to "This device only." or "Signed in: saved to the family database."

## Checked
- Browser test at 390 and 768 px: set-up, reload, profile chip, a 11-year-old's start, panel opens, no horizontal scroll, no page errors.
- Smoke test: no errors.

## Limits and next
- Reading content for little and early learners does not exist yet. It needs its own source pull and review, not adult texts simplified by hand.
- The three quick questions are saved but do not yet change the lesson.
- The family profile (signed in) takes the name from the family list; the age band for a family member is still set on the device.

## Build 2026-12-11-7
- The reading panel now uses the twelve checked passages (`js/passages.js`). Previous and Next move between them; the choice is kept on the device. Each passage names its source and says it is public domain.
- Each question's answer note shows the answer and the sentence to look at. The answer stays hidden until the learner asks for it.
- Saved intake answers are keyed by the new question ids.
