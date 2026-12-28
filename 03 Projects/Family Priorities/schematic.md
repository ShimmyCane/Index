# Family Priorities

Track: A (touch targets, ⚙️ drawer, offline first), with a **quiet look**: off-white, grey ink, one accent, plain lists, few words (convo v0.2, question 1).

Purpose: a shared task list for two partners. Each sees their own top five and the other's at a glance. A task is handed over by swipe and has to be accepted, instead of being nagged about.

Status: 0.1.7 (2026-12-25) adds the Calendar tab and the notes-for-improvement box. MVP 0.1.0 built (2026-12-21). Works on the device without sign-in; database applied to the Family project 2026-12-21 (tested first, then verified read-only). Decisions are in `convo/convo v0.2.md`. Read that first.

## What it is, and is not
- For new things the two of you want from each other. **Not** for repeating chores (Family Habits).
- One shared family login. "Who are you?" and "Who do you plan with?" are settings on each device, taken from the `family_members` roster. Everything is visible to both. No private tasks.
- Phone first. Side by side columns on iPad and computer.
- No push, no sound, no reminders. Only a small badge for "new from your partner".
- Calendar and What to Cook linking: later. Dates are stored so they can link.

## Screens
1. **Top of mind** (home). Partner's column on the left, mine on the right (chat style). Each shows its top five. On a phone one column at a time, with a "Mine | <partner>" tab bar. ⚙️ "Show full lists" turns the top five into the whole list.
2. **Lists.** A grid of lists with counts, plus "Shopping". Opening one shows that list's tasks, in the same two columns.
3. **Task card.** Title, list chip, due date, relative priority, a "from <name>" marker when pending. Tap opens the detail. Swipe left = hand over. Swipe right = options sheet. A ⋯ button does the same as swipe right (desktop and keyboard). A ⇄ button does the same as swipe left. A ☰ handle drags to reorder.
4. **Options sheet** (swipe right): Completed, Abandoned, Snooze until a date, Move to another list, Delete for good. Completed and Abandoned ask for an optional reason.
5. **Task detail** (sheet): title, notes, list, start and finish, anticipated hours, relative priority (1 to 5), due date, price, "for" tag. A message thread under it (me on the right, partner on the left). If the task is pending for me: Accept, or Send back with a note.
6. **Done.** Completed and abandoned tasks, newest first, with reason and date, plus a "Snoozed" group. Reopen button.
6b. **Calendar** (0.1.7). A month grid, weeks starting Monday. Filters, remembered on the device: whose (**Mine** or **All family**) and what (**Events**, **Due dates**, or **All items** = both). An event runs from its start date to its end date (or one day); a due date is one day. Only open and handed-over tasks show. Tap a day for its items; tap an item for its detail sheet. The reading of the filters was taken from the request; change it if it is not what was meant.
7. **Shopping.** Add, tick, clear ticked.
8. **⚙️ drawer** (lower right): Who are you, Planning with, Show full lists, Due-date window (days, default 3), sign in or out, Show errors (errors appear at the bottom only when on), database check, version and build.

## Ordering rule
For one person's list, `store.ordered(owner)` returns open and pending tasks, snoozed ones removed, in this order:
1. Tasks that are `pending` (handed to this person, not yet accepted), by `handoffAt` newest first.
2. Open tasks due within the window (overdue included), by due date, then sort key.
3. All other open tasks by sort key (lower first).
A hand-over sets the sort key to one less than the recipient's lowest. Drag reorder rewrites sort keys 1 to n for the owner's whole list.
The top five are the first five of this list.

## Data (Family project `twvqvutrcobedvuhnzxq`, prefix `fp_`, app slug `family-priorities`)
All tables: RLS on, `anon` revoked, signed-in family login full access (same pattern as Family Habits), registered in `app_table_registry` in the same migration.

| Table | Columns |
|---|---|
| `fp_lists` | id uuid pk, name text not null unique, emoji text, display_order int, created_at |
| `fp_tasks` | id uuid pk, title text not null, notes text, list_id uuid null fk fp_lists on delete set null, owner text not null fk family_members(name) on update cascade, created_by text not null fk family_members(name), status text check in ('open','pending','completed','abandoned') default 'open', handoff_from text null fk family_members(name), handoff_at timestamptz null, sort_key double precision not null default 0, due_date date, start_date date, end_date date, est_hours numeric(6,2) check >= 0, priority smallint check between 1 and 5, price numeric(10,2) check >= 0, for_tag text, snoozed_until date, closed_reason text, closed_at timestamptz, created_at, updated_at (trigger keeps it current) |
| `fp_messages` | id uuid pk, task_id uuid not null fk fp_tasks on delete cascade, author text not null fk family_members(name), body text not null check length 1 to 2000, created_at |
| `fp_shopping` | id uuid pk, name text not null, quantity text, ticked boolean default false, added_by text, created_at |

Seed `fp_lists` (idempotent): Home: daily living 🏠, Home: garden 🌱, Home: repair 🔧, Work 💼, Children 🧒, Purchases 🛍️, Gifts 🎁.

## Files
```
index.html          the page; script links all carry the same ?v= value
css/app.css
js/config.js        window.FP_CONFIG = { url, key, version, build }   (publishable key only)
js/store.js         window.FP.store   data layer (contract below)
js/app.js           window.FP.app     shell, router, top of mind, lists, done, settings drawer
js/gestures.js      window.FP.gestures  swipe left/right and drag reorder
js/detail.js        window.FP.detail    task detail sheet and thread
js/shopping.js      window.FP.shopping  shopping page
js/calview.js        window.FP.calview   the Calendar screen (0.1.7)
js/notes.js          window.FP.notes     the notes-for-improvement box in ⚙️ (0.1.7)
supabase/           test_001_fp.sql, 001_fp.sql, verify_001_fp.sql
database.json, version log.md, todo.md
```
Script order in `index.html`: config, store, gestures, detail, shopping, calendar (ICS), calview, notes, quickadd, app. Plain ES5-style JavaScript like English Class (var, function, no modules, no build step, no libraries, no CDN). Plain `fetch` against `/rest/v1` and `/auth/v1`, like `js/app.js` in `ShimmyCane/English-Class` (see its `headers`, `dbGet`, `dbPost`, `signIn` and `refreshSession`). Built with DOM calls, never `innerHTML` on user text.

## Build contract: `window.FP.store`
All data objects use camelCase. The store converts to and from the snake_case columns. IDs are strings. Dates are `YYYY-MM-DD` strings or `null`; timestamps are ISO strings. Methods that change data apply to the in-memory state at once (optimistic), save the cache to localStorage, then write to the database when signed in and online, and return a Promise that resolves to the changed object. Read methods are synchronous and read the in-memory state.

Shapes:
```
Member { name, avatar, color, role }
List   { id, name, emoji, displayOrder }
Task   { id, title, notes, listId, owner, createdBy, status, handoffFrom, handoffAt, sortKey,
         dueDate, startDate, endDate, estHours, priority, price, forTag, snoozedUntil,
         closedReason, closedAt, createdAt, updatedAt }
Message{ id, taskId, author, body, createdAt }
Item   { id, name, quantity, ticked, addedBy, createdAt }
```
Modes: `'device'` (not signed in; everything in localStorage, ids start `loc-`), `'live'` (signed in, database is the truth, cache in localStorage), `'offline'` (signed in but the network failed; changes queue and flush when back). `?demo=1` in the URL starts device mode with synthetic demo data (people "Alex" and "Sam", a few tasks) for tests and screenshots.

API:
```
init() -> Promise            restore the session from the refresh token, load members, lists, tasks, messages, shopping, start 20 s polling while the page is visible
mode() -> 'device'|'live'|'offline';  user() -> {email}|null
signIn(email, password) -> Promise;  signOut()
members() -> Member[]                (device mode without roster: Alex and Sam)
me() -> name|null; partner() -> name|null; setMe(name); setPartner(name)    (localStorage per device; defaults: first two parents, me unset until chosen)
setting(key) / setSetting(key, value)    keys: showAll (false), dueWindowDays (3), showErrors (false)
lists() -> List[];  addList(name, emoji) -> Promise
tasks() -> Task[]                    everything
task(id) -> Task|null
ordered(owner, listId?) -> Task[]    the ordering rule above; optional list filter; includes pending
topFive(owner) -> Task[]             first five of ordered(owner)
counts() -> { listId: openCount, none: openCount }
addTask(partial) -> Promise<Task>    partial {title, listId?, owner? (default me), ...}; createdBy = me; sort key = top of owner's list
updateTask(id, patch) -> Promise<Task>   patch uses camelCase fields
reorder(owner, orderedIds) -> Promise
handOver(id) -> Promise<Task>        owner becomes the other person (partner if owner is me, else me); status 'pending'; handoffFrom = old owner; handoffAt = now; sortKey top of the new owner's list
accept(id) -> Promise<Task>          status 'open', handoff fields cleared
sendBack(id, note) -> Promise<Task>  owner = handoffFrom; status 'open'; sort key top; adds a message "Sent back: <note>"; marks sentBack for the badge
complete(id, reason) / abandon(id, reason) -> Promise<Task>     status, closedReason, closedAt
snooze(id, dateStr) -> Promise<Task>   snoozedUntil = date; hidden from ordered() until that date
moveToList(id, listId) -> Promise<Task>
remove(id) -> Promise                delete for good (UI must confirm)
reopen(id) -> Promise<Task>          back to 'open', top of its owner's list, closed fields cleared
done() -> Task[]                     completed and abandoned, newest closedAt first
snoozed() -> Task[]                  open tasks with a future snoozedUntil
messages(taskId) -> Message[]  (sync, from cache);  loadMessages(taskId) -> Promise<Message[]>
addMessage(taskId, body) -> Promise<Message>   author = me
unread(taskId) -> number             messages by the other person newer than this device's last read time for the task
markRead(taskId)
badge() -> { pending: n, messages: n, sentBack: n, total: n }    for ME: tasks pending for me, unread messages on my tasks, tasks sent back to me and not yet seen
shopping() -> Item[];  addItem(name, quantity) -> Promise; tickItem(id, bool) -> Promise; removeItem(id) -> Promise; clearTicked() -> Promise
on(event, fn) / off(event, fn)       events: 'change' (any data change, including polling), 'status' (mode, sign-in, online), 'error' (Error with .where)
check() -> Promise<{ok, detail:[{table, ok, rows|error}]}>   database check for the ⚙️ drawer
version() -> {version, build}
```

## Build contract: UI modules
- `FP.gestures.attach(cardEl, { onLeft(), onRight(), onTap() })` makes a card swipeable (pointer events, 56 px to commit, a peek of the action colour and label while dragging, vertical scrolling still works, a reduced-motion-safe snap back). `FP.gestures.sortable(containerEl, { handleSelector, onReorder(orderedIds) })` drag reorders children that carry `data-id`, by pointer, with the handle only (so scrolling is not hijacked). Both must also work with a mouse and be operable from the ⋯ and ⇄ buttons.
- `FP.detail.open(taskId)`, `FP.detail.close()`, `FP.detail.openNew(listId?)` (a new task sheet). The sheet calls `FP.store` itself.
- `FP.shopping.render(containerEl)` fills the container and re-renders on the store's `'change'` event.
- `FP.app.start()` is called on DOMContentLoaded by `index.html`.

## Look
Off-white page (`--paper`), grey-ink text, one calm accent (a muted blue-green), 1.5 px hairline borders, 12 px radius, no shadows beyond a faint one, system font. Touch targets 48 px or more. Text short. Collapsible panels only where useful. The ⚙️ is a floating button lower right (`04 AI/Skills/settings_gear.md`). Errors appear at the bottom, only when "Show errors" is on. `--paper` tint changes with every build (`02 Refs/Workflow/before merge checklist.md`).

## Lessons to apply
Candidates are in `04 AI/Family Priorities/brief.md`: W1, W7, W12, W21, S3, S4, S11, S14, F11 (adjusted: quiet look, not the family look).

## Notes for improvement (0.1.7)
- Table: `gen_notes` (existing, shared, Family project). No new table. Fields: `identifier` (FP-…, never changed), `project` = `Family Priorities`, `sub_project` = the screen, `description` = the text, `item` = where in the app (for example "Calendar" or "Lists · Work"), `identifiers` = `{author_name, screen, build}`, `status` (open or done), `version`, `noted_at`. The family login may insert, read and update status (existing policies).
- Device cache: key `notes` in localStorage. A note made offline stays unsynced and is sent on "Refresh from database" or when the ⚙️ drawer opens while signed in.
- Store methods: `notes()`, `addNote(text, where, screen)`, `setNoteStatus(id, status)`, `loadNotes()`.

## Not in this build
Calendar link, What to Cook link, private tasks, reminders, notifications, repeat tasks, separate logins.
