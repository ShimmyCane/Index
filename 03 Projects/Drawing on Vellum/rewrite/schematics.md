# Schematics: now, and 2.1.0

## 1.7.0: how it is built

```mermaid
flowchart TB
  html["index.html · 186 buttons once running, most written by hand"] --> app
  app["app.js · 2,766 lines, about 170 functions, 28 shared variables, 111 listeners"]
  app -->|"passes 10 to 25 hooks to each"| ui["cadui · chest · layers · bench · insert · prints · keys · help · shield"]
  app --> rules["Rules without a screen: model · derive · ink · cad · lens · numbers · marks · frame · overlay"]
  app --> data["store · cloud (saving and syncing itself is inside app.js)"]
  ui -.->|"call back into app.js"| app
```

| Measured | 1.7.0 |
|---|---|
| Scripts | 40 files, 11,300 lines |
| `app.js` | A quarter of all the code. It holds the data, painting, touch, saving, syncing, panels and every button |
| Longest functions | `wire` 216 lines, `paintBoard` 143, `start` 109, `panels` 79, `doSync` 64 |
| Adding one command | Up to five places: `index.html`, `wire()`, `keys.js`, `command()`, `help.js` |
| Fields in `rect` | About 40, read and written directly from everywhere |

**Sound already, and kept:** the rule files are pure and tested; the operation log; device-first saving; one function for each conversion; 50 test files.

## 2.1.0: layers

A layer may use the ones below it, never the ones above. A script checks this.

```mermaid
flowchart TB
  start["start.js · puts it together"] --> features
  features["features/ · prints · pictures · cuts · lenses · stacks · animation · tests · AI · notes"] --> ui
  ui["ui/ · bars · panels · settings · help · keys, all made from the command list"] --> tools
  tools["tools/ · one file per tool: down, move, up, cancel"] --> board
  board["board/ · camera · hit · paint · picture sizes · 3-D"] --> state
  state["state/ · the open project, selection, history, commands"] --> data
  data["data/ · device · cloud · sync · files · backup"] --> core
  core["core/ · model, views, numbers, CAD and paper rules; no screen, no network"]
```

### One list of commands
Each command is written once. Buttons, keys, the toolchest, tutorial words and tests all read that entry.

```js
V.command({
  id: 'sheet.cut.section', name: 'New section', icon: 'section', keys: [],
  help: 'Makes a sheet that cuts through the model.',
  when: (now) => now.sheet && now.sheet.canCut,
  run: (now) => now.doc.newSection(now.sheet),
});
```

### One way to change a drawing

```mermaid
sequenceDiagram
  participant P as Pencil, key or voice
  participant C as Command or tool
  participant D as Document (state/)
  participant S as Saving (data/)
  participant B as Board and panels
  P->>C: asks
  C->>D: change("add line", sheet, edit)
  D->>D: keep the step for Undo
  D-->>B: "sheet A changed": repaint only that
  D-->>S: "sheet A changed": device in 1 s, database after 3 s
```

### One shape for a feature

```js
V.feature({
  id: 'prints',
  commands: [...], tools: [...],
  bar: (now) => ...,            // what the one context bar shows
  paint: { under, over },       // where it draws on a sheet
  files: (sheet) => [...],      // picture files to save and to delete
  load: ['vendor/pdfjs/...'],   // fetched the first time it is used
});
```

## The saved data does not change

`core/sheet.js` is the only file that knows the saved names. The rest of the code uses clear ones.

| In the code | Saved as | Rule |
|---|---|---|
| `sheet.number` | `letter` | Same column |
| `sheet.liesOn` | `rect.on` | Same field |
| `sheet.page` | `rect.leaf` | Same field |
| `sheet.cut`, `sheet.lenses`, `sheet.set` | `rect.cut`, `rect.lenses`, `rect.set` | Same fields |
| anything not known | kept as it is | Older and newer versions rely on this |

```mermaid
erDiagram
  vl_boards ||--o{ vl_sheets : "has"
  vl_boards ||--|| vl_models : "same id"
  vl_models ||--o{ vl_ops : "log, never deleted"
  vl_sheets ||--o{ vl_media : "pictures and recordings at sheet/id"
  vl_sheets ||--o{ vl_notes : "about"
```

`vl_notes.sheet_id` is a plain reference, and `vl_media` stands for the private bucket `vl-media`.

## The screen (if the suggestions are taken)

```
┌ ←  Project ▾                    🔍 Find   ● Saved ┐
│                                                ┌──┐
│                                                │▤ │ Sheets
│              the table, full width             │📄│ This sheet
│                                                │🧊│ Model
│                                                │🤝│ AI
│                                                └──┘
│        ┌ one context bar: what is picked ┐
│        └ Pencil Move Erase Talk Undo Fit Tools ┘   ⚙ │
└───────────────────────────────────────────────────┘
```
