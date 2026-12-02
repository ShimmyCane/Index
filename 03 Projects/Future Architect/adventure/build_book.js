// Builds adventure/book.html from paths.js: a numbered choose-your-own-adventure book, one section per page.
// Run: node "03 Projects/Future Architect/adventure/build_book.js"   (run check.js first; this does not re-check)
// Pages are numbered in order within the book: stage by stage, in the order written in paths.js. Numbers are not reused.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const src = path.join(__dirname, "paths.js");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(src, "utf8"), sandbox, { filename: src });
const ADV = sandbox.window.FA_ADVENTURE;

const STAGE_NAMES = {
  S0: "Stage 0: Now",
  S1: "Stage 1: The Tool",
  S2: "Stage 2: The Sector",
  S3: "Stage 3: Execution"
};
const STAGE_LINES = {
  S0: "AI drafts and researches. People still lead.",
  S1: "A powerful tool others use. The architect still leads.",
  S2: "AI absorbs parts of whole sectors. Contractors design. Developers envision everything.",
  S3: "Developers have robots at their leisure to build the idea."
};
const KIND_LABEL = {
  "start": "Start",
  "page": "",
  "knot": "A knot: the roads meet here",
  "end:life": "Ending: a life",
  "end:early": "Ending: an early end",
  "end:trap": "Ending: a trap",
  "end:small": "Ending: a small life"
};
const FX_NAMES = { trust: "trust", safety: "safety", fairness: "fairness", weeks: "weeks" };

// Number the pages: stages in order, nodes in the order written.
const number = {};
let n = 0;
const order = [];
Object.keys(ADV).forEach(stage => {
  const nodes = Object.keys(ADV[stage].nodes);
  // The start page comes first in each stage.
  const start = ADV[stage].start;
  const rest = nodes.filter(id => id !== start);
  [start].concat(rest).forEach(id => {
    n += 1;
    number[stage + ":" + id] = n;
    order.push({ stage, id, num: n });
  });
});
const numOf = (stage, id) => number[stage + ":" + id];

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function needsText(needs) {
  return Object.keys(needs || {}).map(k => FX_NAMES[k] + " " + needs[k]).join(", ");
}
function fxText(fx) {
  return Object.keys(fx || {}).map(k => {
    const v = fx[k];
    return FX_NAMES[k] + " " + (v > 0 ? "+" : "") + v;
  }).join(", ");
}

const sections = order.map(({ stage, id, num }) => {
  const node = ADV[stage].nodes[id];
  const isStart = id === ADV[stage].start;
  const isEnd = node.kind.indexOf("end:") === 0;
  const kindLabel = isStart ? "" : (KIND_LABEL[node.kind] || "");
  const choices = (node.choices || []).map(c => {
    const target = numOf(stage, c.to);
    const bits = [];
    if (c.needs && Object.keys(c.needs).length) bits.push("needs " + needsText(c.needs));
    if (c.fx && Object.keys(c.fx).length) bits.push(fxText(c.fx));
    const note = bits.length ? ` <span class="meta">(${esc(bits.join("; "))})</span>` : "";
    return `<li><a href="#p${target}">${esc(c.label)}</a> <span class="turn">turn to ${target}</span>${note}</li>`;
  }).join("\n");
  const ending = isEnd ? `<p class="lesson"><strong>What this path shows.</strong> ${esc(node.lesson || "")}</p>` : "";
  const choiceBlock = isEnd ? "" : `<ol class="choices">\n${choices}\n</ol>`;
  const head = isStart ? `<p class="stage">${esc(STAGE_NAMES[stage])}. ${esc(STAGE_LINES[stage])}</p>` : "";
  return `<section class="page ${esc(node.kind.replace(":", "-"))}" id="p${num}">
  ${head}
  <h2><span class="num">${num}</span> ${esc(node.title)}</h2>
  ${kindLabel ? `<p class="kind">${esc(kindLabel)}</p>` : ""}
  <p>${esc(node.text)}</p>
  ${ending}
  ${choiceBlock}
</section>`;
}).join("\n\n");

const starts = Object.keys(ADV).map(stage => {
  return `<li><a href="#p${numOf(stage, ADV[stage].start)}">${esc(STAGE_NAMES[stage])}</a>: start on page ${numOf(stage, ADV[stage].start)}. ${esc(STAGE_LINES[stage])}</li>`;
}).join("\n");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Future Architect: a choose your own adventure</title>
<meta name="description" content="A choose your own adventure through the future of architecture: four stages, numbered pages, a stat sheet, and endings of several kinds.">
<style>
  :root { --paper: #f7f4ec; --ink: #1d1b18; --soft: #5a554c; --rule: #1d1b18; --accent: #8a2f1d; --card: #ffffff; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --paper: #1a1916; --ink: #f1ede2; --soft: #b5ae9d; --rule: #f1ede2; --accent: #e0a48f; --card: #23211d; } }
  :root[data-theme="dark"] { --paper: #1a1916; --ink: #f1ede2; --soft: #b5ae9d; --rule: #f1ede2; --accent: #e0a48f; --card: #23211d; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font: 17px/1.6 Georgia, "Times New Roman", serif; color-scheme: light; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); padding-block: 16px 48px; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) body { color-scheme: dark; } }
  main { max-width: 720px; margin: 0 auto; }
  h1 { font-size: 2rem; margin: 0 0 6px; text-wrap: balance; }
  h2 { font-size: 1.25rem; margin: 0 0 6px; text-wrap: balance; }
  .num { display: inline-block; min-width: 2.2em; color: var(--accent); font-variant-numeric: tabular-nums; }
  .front { border-bottom: 2px solid var(--rule); padding-bottom: 14px; margin-bottom: 18px; }
  .sheet { border: 1.5px solid var(--rule); border-radius: 6px; padding: 12px 14px; background: var(--card); margin: 12px 0; }
  .sheet table { width: 100%; border-collapse: collapse; }
  .sheet td { border-bottom: 1px solid var(--soft); padding: 6px 4px; }
  .sheet td.box { width: 2.5em; text-align: center; }
  .page { border-top: 1px solid var(--soft); padding: 18px 0 14px; }
  .stage { font-style: italic; color: var(--soft); margin: 0 0 6px; }
  .kind { font-size: 0.85rem; letter-spacing: 0.05em; text-transform: uppercase; color: var(--accent); margin: 0 0 6px; }
  .choices { padding-left: 1.4em; }
  .choices li { margin: 6px 0; }
  .choices a { color: var(--accent); }
  .turn { color: var(--soft); font-size: 0.9rem; }
  .meta { color: var(--soft); font-size: 0.9rem; }
  .lesson { border-left: 3px solid var(--accent); padding-left: 10px; color: var(--soft); }
  a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  nav ol { padding-left: 1.4em; }
  nav li { margin: 6px 0; }
  @media print { .front nav { display: none; } .page { break-inside: avoid; } .choices a { color: var(--ink); text-decoration: none; } body { background: #fff; color: #000; } }
</style>
</head>
<body>
<main>
  <header class="front">
    <h1>Future Architect</h1>
    <p>A choose your own adventure through the future of architecture. You are an architect, in one of four stages of AI capability. Each choice takes you to another numbered page. Some choices need a skill you have built up. Some pages end the story.</p>
    <div class="sheet">
      <strong>Your sheet</strong> (start at 3 in each measure; the most is 5)
      <table>
        <tr><td>Trust</td><td class="box">&nbsp;</td><td>Safety</td><td class="box">&nbsp;</td></tr>
        <tr><td>Fairness</td><td class="box">&nbsp;</td><td>Weeks spent</td><td class="box">&nbsp;</td></tr>
      </table>
      <p class="meta">Each choice says what it changes. Write the change on your sheet and keep the total between 0 and 5. A choice that needs a measure can only be taken if your sheet has at least that much.</p>
    </div>
    <nav>
      <strong>Begin:</strong>
      <ol>
${starts}
      </ol>
    </nav>
  </header>

${sections}

  <footer class="meta">Generated from paths.js and checked by check.js. The checker walks every route through every stage; this book shows the same routes, numbered.</footer>
</main>
</body>
</html>
`;

const out = path.join(__dirname, "book.html");
fs.writeFileSync(out, html, "utf8");
console.log(`wrote ${out}: ${order.length} numbered pages across ${Object.keys(ADV).length} stages`);
