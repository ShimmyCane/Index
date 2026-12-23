# Splats for the sheet

A splat is a 3-D scan made of many small soft dots. You can put one on a sheet as a still picture, taken from the
angle you choose, and trace from it.

## How to add one

1. Put the file in this folder (`splats/`). Accepted: `.ply`, `.splat`, `.spz`, `.ksplat`, `.sog`.
2. Keep it under 25 MB. Bigger files are slow on an iPad.
3. Add one line to `splats/list.js`, inside the list:
   `{ id: 'my-thing', name: 'My thing', file: 'my-thing.ply', note: 'A short note for the owner.' }`
   - `id` is short, with letters, numbers, `-` or `_` only. It cannot change once a picture uses it.
   - `file` is the name of the file in this folder.
4. Reload the page. The new splat is in the list under "Pick a splat".

## Never add

- A real room, person, child, house or client. This repository is public, so anything here can be seen by anyone.
- A scan of anything private. Make your own sample, or use an object you own and are happy to share.

The sample `birdfeeder.splat` is made by `tools/make_sample_splat.js` from the parts in `js/model.js`. Its
`birdfeeder.splat.js` copy lets the sample open from a file on the computer as well as from the web.
