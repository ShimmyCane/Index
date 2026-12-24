# 2.1.0: the contract

For everyone building it. Read this, then `js/core/*.js` and `js/state/*.js` in full (about 1,300 lines): they are the foundation and belong to the lead. The archive in `v1.7.0/` is the reference for how a thing should feel. Never edit it.

## Rules
1. **Write new code.** Read 1.7.0 for behaviour and for maths that is hard to get right; do not carry over its structure (hooks passed around, shared variables, one long wire-up).
2. **Layers.** `core` < `data`, `state` < `board` < `tools` < `ui` < `features`. A file uses only its own layer and those below. Upward: events (`doc.on`, `session.on`) or a method on `app` at run time.
3. **Classic scripts** on `window.VL`, no build, no modules. The page must work from `file://` and from GitHub Pages under a sub-path.
4. **Sizes:** file 400 lines, function 60, line 180 characters. `node tools/check_architecture.js` must pass.
5. **Only your own files.** Script tags: only inside your marked block in `index.html`. Styles: only your own css file. Need a change to the foundation, or to someone else's file? Say so in your report, or message the lead if it blocks you. Do not work round it. **Do not commit, push or touch the database.**
6. **Every change to a drawing** goes through `app.doc.change('Plain name', (tx) => ...)`. Never alter a record. A drag uses `{ join: key }`, so it is one step of Undo. Sheets that lie together: `app.setSheet(...)`.
7. **Every action is a `V.command`,** every held tool a `V.tool`: name, icon, help words (one or two plain sentences). No button is wired by hand to a function. That is what makes Undo, keys, tutorial mode, search and the usage tracker work for all of them.
8. **Plain words** on screen, short, sentence case, no exclamation marks. Errors go to `app.fail(err)` in words a person can act on.
9. **iPad and Pencil first.** Touch targets 44 px or more. Pointer events. No hover-only actions. Two fingers always pan and zoom. Works at 390, 820 and 1366 px wide with no sideways scroll.
10. **Colours and sizes** come from the variables in `css/base.css`. Light only.
11. **Tests.** Pure rules: `tests/test_<name>.js` with `node:test`. The page: `tests/smoke_<name>.js` using `tests/page.js`, which fails on any console error. Look at a screenshot of what you made before you call it done.
12. The repo is public: no real project data, names or pictures in files, tests or screenshots. Private data for testing the import is in the folder the lead names; it is never copied into the repo.

## Records (see `core/records.js`)
Ids: `V.uid('s')`. Units: inches. On a sheet `u` goes right and `v` goes **down**. Model: x right on the plan, y up the plan, z up.

**Sheet:** `{ id, project, number, name, kind, x, y, w, h, z, window: { u0, v0, w, h } }` and, when used:

| Field | What |
|---|---|
| `folded`, `archived`, `opacity` (0.05 to 1), `locked` | As named |
| `liesOn` | The **bottom** sheet of the stack it is in. `order`: its place after a drag |
| `placed` | The window was set by hand, so it is not refitted when the model grows |
| `paper` `vellum`/`mylar`/`trace`, `grid` (inches), `model` (show the model under the drawing) | Look |
| `cut` | `{ at, depth, flip, line: { a, b } }`, see `core/views.js` |
| `copyOf` | A live copy: shows that sheet's items under its own |
| `lenses` | `[{ on, u, v, rx, ry, fit }]`: the bubbles this detail shows in |
| `set` | On `kind: 'prints'`: `{ name, at, pages: [{ id, w, h, k }] }`. `w`, `h` paper inches, `k` model inches for each |
| `page` | A trace: the page id it belongs to. `snip`: `{ from, page, box }` |
| `camera` | A 3-D view: `{ theta, phi, radius, pan: [x, y, z] }`. `version`, `pinned` |
| `link` | A window into another project: `{ project, sheet, mode: 'link' or 'copy', at }` |
| `wear` | `{ rubbed, moved, ghosts: [[[u, v]...]] }` |
| `scaled` (percent), `note`, `definedBy` | As named |

**Item:** `{ id, sheet, kind, z, ... }`. Kinds: `ink` (`straight`: corners are kept), `picture` (in `core/items.js`); `line {a,b}`, `poly {pts,closed}`, `rect {at,w,h,angle}`, `circle {c,r}`, `arc {c,r,from,to}`, `text {at,text,h,width,align,leader:[[u,v]...],bold,caps}` (h is the height of a capital, `caps` shows it in capitals), `dim {mode:'ortho'|'aligned'|'angular',orient,a,b,at,vertex,h}`, `hatch {pts,pattern,angle,spacing,weight,bare}`, `measure {a,b}`, `cutline {a,b,flip,section}` (in `core/drafting.js`). `back: true` marks shading on the back. `leader` runs from the tip to the words.

**Media:** `{ id, sheet, kind: 'picture'|'page'|'recording', mime, path, sent }`, the file under `id` on the device and at `path` in the bucket. A print page has three: `<page>-t` (320 px), `<page>-s` (1200), `<page>` (up to 4500). `shared: true`: the file belongs to 1.7.0 too, so it is never deleted.

**Words:** `{ id, sheet, text, at (ms), take, items: [ids], from, to }`. **Ops:** as in `core/model.js`, with `sheet` for `sheet_id`.

## Who builds what

| | Files | Gives |
|---|---|---|
| **Lead** | `core/{records,units,sheets,views,items,model,numbers}`, `state/`, `start.js`, `index.html`, `css/base.css`, `features/{ai,talk}.js`, docs | The foundation |
| **A. Saving** | `data/`, `core/import_17.js`, `features/{projects,backup,cloudfiles,linked}.js`, `css/files.css` | `app.data` |
| **B. Board** | `board/`, `features/{prints,view3d}.js`, `vendor/`, `css/board.css` | `app.board` |
| **C. Drafting** | `tools/`, `core/{drafting,hatches,snap,select,dxf}.js`, `features/{sections,lenses,stacks}.js`, `core/{lens,stacks}.js`, `css/tools.css` | The tools |
| **D. Screen** | `ui/`, `features/{help,keys,usage,find,notes,sheet,pictures}.js`, `css/ui.css` | `app.ui` |

### `app.data` = `V.createData(app)` (A)
- `start()`: device storage, the signed-in session, usage (`app.usage.open(deviceId, rows)`), then `openProject(last)` or the example.
- `projects()` list of `{ id, name, archived, updated }`; `openProject(id)`, `newProject(name)`, `rename(id, name)`, `archive(id, on)`, `remove(id)`; `readProject(id)` → `{ project, records }` without opening it (for linked windows).
- `signedIn()`, `signIn(email, password)`, `signOut()`, `syncNow()`, `on('status' | 'projects' | 'signed', fn)`, `status()` → `{ level: 'saved' | 'local' | 'issue', text, waiting }`.
- `media.put(blob, { id?, sheet, kind })` → record (inside its own `doc.change`, or pass `tx`), `media.get(id)` → Blob from the device or the bucket, `media.remove(tx, id)`.
- `prefs.get(key)`, `prefs.set(key, value)`: this device only. `keys.list/save` for shortcut profiles, `notes.all()`.
- `cloud.sketches()`, `cloud.sketch(id)`: the read-only detail library.
- Saves to the device within a second of a change, to the database 3 s after a pause and never later than a minute. Pull: rows with `synced_at` after the last seen, less one minute. Push: only changed records, tables in the order of `TABLES`, 500 at a time. A visitor who is not signed in never causes a request.
- Its own IndexedDB, `vl.drawing-on-vellum.2`. It reads 1.7.0's (`vl.drawing-on-vellum`) and never writes to it. The session key `vl.session` is shared, so signing in once is enough.

### `app.board` = `V.createBoard(app)` (B)
- `camera()` `{ x, y, zoom }`, `look(camera, { ease })`, `fit(sheets | null)`, `zoomBy(k, at)`, `full(sheet | null)`.
- `frame(sheet)` → its place on screen `{ x, y, w, h, bar, body: { x, y, w, h } }`; `toSheet(sheet, x, y)` → `[u, v]`; `toScreen(sheet, u, v)` → `[x, y]`; `px(sheet)` inches on one screen pixel; `hit(x, y)` → `{ sheet, part: 'bar' | 'fold' | 'body' } | null`. Screen numbers are CSS pixels from the board's upper left; `el` is its element.
- `draft(list | null, { sheet, hide: [ids] })`: items shown while a tool works, not saved. `mark(fn | null)`: `fn(ctx, helpers)` paints over everything (handles, snap marks, a box). `redraw()`.
- `paintItem(ctx, item, { win, box, px })`, `picture(sheet, width)` → canvas (for lists and find).
- Turns pointers into gestures for the tool in hand: see `tools/tool.js`. Pan, pinch, wheel, dragging a sheet by its bar, tap to choose a sheet, double tap to come close are the board's own.
- Paints: table, paper (with wear), model under a drawing, items, live copies, lenses, prints, 3-D stills, a feature's `paint` hooks `under(ctx, sheet, how)`, `over(ctx, sheet, how)`, `table(ctx, how)`.

**Added while building.** `app.board`: `paintSheet(ctx, sheet, box, { win, bare, behind })`. three.js loads when a 3-D view first needs it. A feature may also have: `paint.stamp(sheet)` (a key that changes when what it paints does), `onto(app, sheet, p)` (a touch here belongs on another sheet, as in an open bubble), `grab(app, p, { sheet, part, touch, pen, tool })` (takes the gesture before anything else), `twice(app, sheet, at)` (a double tap). `session.mode` is null, `'talking'`, `'window'` or `'snip'`. `app.data`: `startOver`, `openExample`, `examples`, `add`, `exists`, `from17.list/bring`, `ready()`, `on('ready')`. `app.ui`: `room()`, `pop`, `copy`, `pref`, `keep`, `phone`, `control`. A tool's `key(app, e)` is asked before any shortcut.

### A tool (C), `tools/tool.js`
```js
V.tool({ id: 'rect', name: 'Rectangle', icon: 'rect', group: 'draft', keys: [], help: '...',
  on: 'drawing',                       // 'drawing', 'any', 'table'
  down(g), move(g), up(g), cancel(g),  // g: one gesture, see the file
  tap(g),                              // a touch that did not move
  hover(g), key(app, e), start(app), stop(app),
  options: (app) => [...] });          // its choices, shown on the picked bar: see ui below
```
`g` = `{ app, sheet, p: [u, v, pressure], raw, first, at: [x, y], px, pen, shift, alt, time, points }`. `p` is snapped when snap is on and the tool has `snap: true`; `raw` is not. `g.data` is the tool's own scratch.

### `app.ui` = `V.createUI(app)` (D)
- `start()` builds everything from the command, tool and feature lists.
- `toast(text)`, `fail(err)` (kept in the list behind "Show errors"), `ask({ text, yes, no, more })` → Promise, `prompt({ text, value, hint })` → Promise of text or null, `menu(at, items)`, `dialog({ title, make })`, `pickFile({ accept, many })` → Promise of files, `icon(name)` → SVG element, `el(tag, attrs, ...kids)`.
- **Tools down the side.** Left edge by default, right in settings: Pencil, Move, Erase, Talk, Undo, Fit, and Tools, which opens the chest with every tool and command in groups. Up to ten of the person's own tools under them.
- **The picked bar** at the bottom middle: one bar, from `app.picked()`, the commands whose `on` fits it, and the options of the tool in hand. Options: `{ kind: 'choice' | 'colour' | 'number' | 'length' | 'text' | 'toggle' | 'button' | 'slider', id, name, value, choices, set }`. A command may have `options(app)` too.
- **The strip** on the other edge: an icon for each panel (`feature.panel`), one open at a time, none at first. ⚙️ stays in the lower right on the strip and covers nothing.
- **A phone** (under 600 px wide): look, flip prints, talk, leave a note. Commands with `phone: true`. No drawing tools.
- `V.panel` fields: `{ icon, name, order, make(app, el) }` returning `refresh()`, called when the document, session or data changes while it is open.

Icon names are drawn by D in `ui/icons.js` (24 by 24, one stroke style). Use a clear name; D draws every name that commands and tools ask for, and a test lists any that are missing.

## Left out of 2.1.0
Rain and sag, skating and the other animations, splats. Notes of them in imported data are kept in the record and not shown. Printing to PDF was not picked. The link to V0.12 stays in ⚙️, next to one for V1.7.0.
