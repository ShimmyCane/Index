// Checker for paths.js. Walks every reachable (page, stats) state from each stage's start.
// Run: node "03 Projects/Future Architect/adventure/check.js"   (exit 1 on any FAIL)
// Method from Felix Gear Wars Book 4 (tools/cyoa/LESSONS.md): walk readers, not pages; check every knot; no dead choices.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const file = path.join(__dirname, "paths.js");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox, { filename: file });
const ADV = sandbox.window.FA_ADVENTURE;
const STATS = ["trust", "safety", "fairness"];
const START = { trust: 3, safety: 3, fairness: 3 };
const fails = [], warns = [];
const reach = {}; // stage -> Set of node ids reached
const endingsReached = {}; // stage -> Set of ending ids
const stateCount = {};

function clamp(v) { return Math.max(0, Math.min(5, v)); }
function meets(stats, needs) { return Object.keys(needs || {}).every(k => stats[k] >= needs[k]); }
function apply(stats, fx) {
  const s = Object.assign({}, stats);
  STATS.forEach(k => { if (fx && fx[k]) s[k] = clamp(s[k] + fx[k]); });
  return s;
}

// Static checks: targets and kinds.
Object.keys(ADV).forEach(stage => {
  const def = ADV[stage];
  if (!def.nodes[def.start]) fails.push(`${stage}: start "${def.start}" is missing`);
  Object.keys(def.nodes).forEach(id => {
    const n = def.nodes[id];
    const isEnd = n.kind && n.kind.startsWith("end:");
    const choices = n.choices || [];
    if (isEnd && choices.length) fails.push(`${id}: an ending has choices`);
    if (!isEnd && choices.length < 1) fails.push(`${id}: a ${n.kind} has no choices (dead end)`);
    if (!isEnd && choices.length === 1 && n.kind !== "start") warns.push(`${id}: only one choice`);
    if (isEnd && !n.lesson) warns.push(`${id}: ending has no lesson line`);
    choices.forEach((c, i) => {
      if (!def.nodes[c.to]) fails.push(`${id} choice ${i + 1}: target "${c.to}" does not exist`);
    });
  });
});

// Walk each stage.
Object.keys(ADV).forEach(stage => {
  const def = ADV[stage];
  reach[stage] = new Set();
  endingsReached[stage] = new Set();
  stateCount[stage] = 0;
  const seen = new Set();
  const queue = [{ node: def.start, stats: START }];
  const choiceTaken = {}; // node#index -> true when some reachable state takes it (needs met)
  const knotOpen = {}; // knot id -> true when some reachable state at the knot has an open choice
  while (queue.length) {
    const { node, stats } = queue.shift();
    const key = node + "|" + JSON.stringify(stats);
    if (seen.has(key)) continue;
    seen.add(key);
    stateCount[stage]++;
    reach[stage].add(node);
    const n = def.nodes[node];
    if (!n) continue;
    if (n.kind && n.kind.startsWith("end:")) { endingsReached[stage].add(node); continue; }
    const open = (n.choices || []).filter(c => meets(stats, c.needs));
    if (n.kind === "knot") { if (open.length) knotOpen[node] = true; else fails.push(`${node}: knot with no open choice for stats ${JSON.stringify(stats)}`); }
    (n.choices || []).forEach((c, i) => {
      if (!meets(stats, c.needs)) return;
      choiceTaken[node + "#" + i] = true;
      queue.push({ node: c.to, stats: apply(stats, c.fx) });
    });
  }
  // Unreachable nodes and dead choices.
  Object.keys(def.nodes).forEach(id => {
    if (!reach[stage].has(id)) fails.push(`${id}: unreachable from ${def.start}`);
    const n = def.nodes[id];
    (n.choices || []).forEach((c, i) => {
      if (reach[stage].has(id) && !choiceTaken[id + "#" + i]) fails.push(`${id} choice ${i + 1} ("${c.label}"): can never be taken`);
    });
  });
  const endings = [...endingsReached[stage]];
  const kinds = new Set(endings.map(id => def.nodes[id].kind));
  if (endings.length < 3) warns.push(`${stage}: only ${endings.length} endings reachable (want 3 or more)`);
  if (kinds.size < 2) warns.push(`${stage}: endings of only ${kinds.size} kind(s)`);
});

// Report.
console.log("Future Architect adventure check");
Object.keys(ADV).forEach(stage => {
  const nodes = Object.keys(ADV[stage].nodes);
  const ends = [...endingsReached[stage]];
  const kinds = {};
  ends.forEach(id => { const k = ADV[stage].nodes[id].kind; kinds[k] = (kinds[k] || 0) + 1; });
  console.log(`  ${stage}: ${nodes.length} pages, ${stateCount[stage]} reader states walked, ${ends.length} endings reached ${JSON.stringify(kinds)}`);
});
const total = Object.keys(ADV).reduce((a, s) => a + Object.keys(ADV[s].nodes).length, 0);
console.log(`  total pages: ${total}`);
warns.forEach(w => console.log("  WARN  " + w));
fails.forEach(f => console.log("  FAIL  " + f));
console.log(fails.length ? `FAILED: ${fails.length} problem(s)` : "OK: no failures");
process.exit(fails.length ? 1 : 0);
