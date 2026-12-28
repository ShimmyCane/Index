// Shimmy Specs — decision coverage: does each answered question still show in the section text? No DOM.
// One row per answer in a book section:
//   in_text          the chosen option's words are in a paragraph that carries the question
//   edited_out       every paragraph that carries the question is hand edited, and none keeps the chosen words
//   switches_content the question has no bracket in the text; it only turns paragraphs on or off
//   not_in_text      the question has no bracket in any paragraph that is showing
// Open questions (no answer yet) are listed as open.
(function (root) {
  'use strict';
  var SS = root.SS = root.SS || {};

  // A question with no bracket can still shape the text: its options set drivers, or a condition names it.
  function switchesContent(tpl, q) {
    if (JSON.stringify(tpl.parts).indexOf('"' + q.id + '=') >= 0) return true;
    return q.options.some(function (o) { return o.sets && o.sets.length; });
  }

  function sectionCoverage(project, data, number) {
    var tpl = SS.recommend.templateFor(data, number);
    if (!tpl) return [];
    var answers = SS.recommend.choicesFor(project, number);
    var ctx = { drivers: SS.recommend.drivers(project, data), answers: answers };
    var draft = SS.draft.build(tpl, number, ctx, { edits: project.edits });
    var carriers = {};
    draft.parts.forEach(function (pt) {
      pt.articles.forEach(function (a) {
        a.paras.forEach(function (p) {
          p.chips.forEach(function (c) {
            if (!c.qid) return;
            (carriers[c.qid] = carriers[c.qid] || []).push({ article: a.num, mark: p.mark, para: p, chip: c });
          });
        });
      });
    });
    return tpl.questions.filter(function (q) {
      return SS.template.evalWhen(q.when, ctx);
    }).map(function (q) {
      var row = { section: number, qid: q.id, ask: q.ask, chosen: answers[q.id] || null, where: [] };
      var list = carriers[q.id] || [];
      if (!row.chosen) { row.status = 'open'; return row; }
      var opt = SS.template.findOption(q, row.chosen);
      var label = opt ? opt.label : row.chosen;
      var kept = list.filter(function (x) { return x.para.text.indexOf(label) >= 0; });
      row.where = kept.map(function (x) { return x.article + ' ' + x.mark; });
      if (kept.length) row.status = 'in_text';
      else if (list.length) row.status = 'edited_out';
      else row.status = switchesContent(tpl, q) ? 'switches_content' : 'not_in_text';
      var last = (project.decisions || []).filter(function (d) {
        return d.section === number && d.qid === q.id && d.kind === 'answer';
      }).pop();
      row.decision = last ? last.id : null;
      return row;
    });
  }

  // All book sections.
  function coverage(project, data) {
    var rows = [];
    Object.keys(project.sections || {}).forEach(function (num) {
      var st = project.sections[num].status;
      if (st !== 'accepted' && st !== 'added') return;
      rows = rows.concat(sectionCoverage(project, data, num));
    });
    return rows;
  }

  // A decision whose words a hand edit took out raises one review flag.
  function raiseFlags(project, data) {
    return coverage(project, data).filter(function (r) { return r.status === 'edited_out'; }).map(function (r) {
      return SS.flags.raise(project, {
        key: 'coverage|' + r.section + '|' + r.qid + '|' + r.chosen,
        level: 'review',
        section: r.section,
        source: r.section,
        qid: r.qid,
        kind: 'coverage',
        from: r.decision,
        note: 'The answer to "' + r.ask + '" is no longer in the text. A hand edit took it out.'
      });
    }).filter(Boolean);
  }

  SS.check = { coverage: coverage, sectionCoverage: sectionCoverage, raiseFlags: raiseFlags };
  if (typeof module !== 'undefined' && module.exports) module.exports = SS.check;
})(typeof window !== 'undefined' ? window : globalThis);
