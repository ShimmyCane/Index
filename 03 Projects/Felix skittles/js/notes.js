/* Notes for improvement, saved on this device (02 Refs/Skills/feedback_loop.md). */
(function () {
  'use strict';
  var KEY = 'fsk_notes', notes = [];
  var $ = function (id) { return document.getElementById(id); };
  try { notes = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { notes = []; window.FSKApp.logError('Notes could not be read: ' + e.message); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch (e) { $('msg').textContent = 'The note could not be saved.'; window.FSKApp.logError('Note not saved: ' + e.message); } }
  function render() {
    var all = $('noteFilter').value === 'all', list = $('noteList');
    list.textContent = '';
    notes.filter(function (n) { return all || n.status === 'open'; })
      .sort(function (a, b) { return a.at < b.at ? 1 : -1; })
      .forEach(function (n) {
        var li = document.createElement('li');
        li.textContent = (n.status === 'done' ? '✅ ' : '📝 ') + n.where.label + ' · ' + new Date(n.at).toLocaleString() + '\n' + n.text;
        list.appendChild(li);
      });
  }
  $('noteSave').addEventListener('click', function () {
    var box = $('noteText'), text = box.value.trim();
    if (!text) return;
    notes.push({ id: 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(),
      status: 'open', text: text, where: window.FSKApp.where(), version: window.FSKApp.version });
    box.value = ''; save(); render();
  });
  $('noteFilter').addEventListener('change', render);
  $('noteCopy').addEventListener('click', function () {
    var out = JSON.stringify(notes, null, 2);
    function show() { window.prompt('Copy the notes:', out); }
    if (navigator.clipboard) navigator.clipboard.writeText(out).catch(show); else show();
  });
  render();
})();
