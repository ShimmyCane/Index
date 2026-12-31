/* Notes for improvement, in ⚙️. Kept on this device (feedback loop, stage 2); "Copy notes" puts them on the clipboard.
   Each note records the page and tool in use, so the tester does not type that. */
(function () {
  'use strict';
  const h = SP.ui.h, KEY = 'notes';
  const all = () => SP.pref(KEY) || [];
  const where = () => {
    const i = SP.store.pages().findIndex((p) => p.id === SP.viewer.current()), tool = SP.viewer.tool();
    return { page: i < 0 ? '' : String(i + 1), item: tool ? tool.id : '', label: (i < 0 ? 'no file' : 'page ' + (i + 1)) + (tool ? ', ' + tool.label : '') };
  };
  SP.ui.setting({ title: 'Notes for improvement', mount(part) {
    const text = h('textarea', { id: 'noteText', rows: 3, placeholder: 'What would make this better?', style: 'width:100%' });
    const show = h('select', { id: 'noteFilter', 'aria-label': 'Which notes' }, h('option', { value: 'open' }, 'Open'), h('option', { value: 'all' }, 'All'));
    const list = h('ul', { id: 'noteList', style: 'padding-left:18px' });
    const draw = () => {
      list.textContent = '';
      all().filter((n) => show.value === 'all' || n.status === 'open').reverse().forEach((n) => list.append(h('li', null,
        `${n.where.label} · ${new Date(n.at).toLocaleString()}: ${n.text} `,
        h('button', { type: 'button', onclick: () => { SP.pref(KEY, all().map((x) => (x.id === n.id ? Object.assign({}, x, { status: x.status === 'done' ? 'open' : 'done' }) : x))); draw(); } }, n.status === 'done' ? 'Reopen' : 'Done'))));
    };
    const save = h('button', { type: 'button', id: 'noteSave', onclick: () => {
      if (!text.value.trim()) return;
      SP.pref(KEY, all().concat({ id: SP.uid('n-'), at: new Date().toISOString(), status: 'open', text: text.value.trim(), where: where(), version: SP.BUILD }));
      text.value = ''; draw();
      if (!all().length) SP.ui.toast('This browser did not keep the note. Copy your text before closing.');
    } }, 'Save note');
    const copy = h('button', { type: 'button', id: 'noteCopy', onclick: () => {
      const out = JSON.stringify(all(), null, 2);
      navigator.clipboard.writeText(out).then(() => SP.ui.toast('Notes copied.'), () => window.prompt('Copy the notes:', out));
    } }, 'Copy notes');
    show.addEventListener('change', draw);
    part.append(text, h('div', null, save, ' ', copy, ' ', show), list);
    draw();
  } });
})();
