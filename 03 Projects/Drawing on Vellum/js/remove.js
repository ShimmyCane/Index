/* Drawing on Vellum: archive and delete. Nothing is ever removed from the database's tables: a sheet carries its
   state in rect ({ archived, archAt, deleted }), a project in vl_boards.view. A deleted thing keeps only that
   mark (a tombstone), so another device's old copy learns of it instead of bringing it back. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const deleted = (s) => !!(s && s.rect && s.rect.deleted);
  const archived = (s) => !!(s && s.rect && s.rect.archived && !s.rect.deleted);
  const hidden = (s) => deleted(s) || archived(s);
  const shown = (sheets) => sheets.filter((s) => !hidden(s));
  // Deleted wins from either side; otherwise the later archive or restore wins.
  function mergeFlags(mine, theirs) {
    const out = Object.assign({}, mine), t = theirs || {};
    if (t.deleted) out.deleted = true;
    if ((t.archAt || '') > (out.archAt || '')) Object.assign(out, { archived: !!t.archived, archAt: t.archAt });
    return out;
  }
  // The bucket files of a sheet's pictures: the same path as a recording (<sheet>/<id>). A removed picture's file went
  // at its removal's sync (see dropFiles), so only the pictures still on the sheet are listed here.
  const pictureFiles = (rect) => ((rect && rect.pics) || []).map((p) => p.id)
    .concat((((rect && rect.set) || {}).pages || []).flatMap((p) => [p.id, `${p.id}-s`, `${p.id}-t`]));      // the pages of a print set
  // Empty a sheet. Its letter stays, so it is not used again. Returns every recording and picture file that has to go.
  function wipe(s) {
    const takes = [...new Set((s.purge || []).concat((s.takes || []).map((k) => k.id), pictureFiles(s.rect), s.dropFiles || []))];
    if (s.dropFiles && s.dropFiles.length) s.purge = [...new Set((s.purge || []).concat(s.dropFiles))];   // a removed picture still in the bucket
    s.dropFiles = [];
    s.rect = Object.assign({}, s.rect, { deleted: true });
    delete s.rect.pics;
    delete s.rect.set;
    delete s.rect.snip;
    for (const k of ['gone', 'back', 'wear', 'test', 'paper']) delete s.rect[k];
    Object.assign(s, { strokes: [], speech: [], takes: [], note: '', reply: '', package: null, preview: null, thumb: null, def: null, status: 'draft', partial: false });
    return takes;
  }
  // The whole row, so nothing of the drawing is left behind.
  const tombstoneRow = (s, updated_at) => ({
    id: s.id, letter: s.letter || null, kind: s.kind, def: null, name: s.name, rect: s.rect, win: s.win,
    strokes: [], speech: [], takes: [], note: '', package: null, preview: null, status: 'draft', reply: '', made_at: null, updated_at,
  });
  const visibleProjects = (list) => (list || []).filter((p) => !p.archived && !p.deleted);
  Object.assign(V, { pictureFiles, sheetDeleted: deleted, sheetArchived: archived, sheetHidden: hidden, shownSheets: shown, mergeFlags, wipe, tombstoneRow, visibleProjects });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
