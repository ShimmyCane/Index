#!/usr/bin/env node
/* Drafting — adds one generation to runs.json (the run log).
   Usage: node tools/log_run.js '{"detail":"Bed test","library_id":"...","version":"V5","output":"plan/bed-test-v5.html","iterations":5,"complexity":{"level":3,"items":21,"entities":82,"hatch_cells":35,"notes":"..."},"lessons":["..."],"status":"reviewed"}'
   The date is set to today (UTC) unless "date" is given. Checks the required fields and appends in date order. */
'use strict';
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'runs.json');
const REQUIRED = ['detail', 'version', 'output', 'iterations', 'complexity'];

function fail(msg) { console.error('log_run: ' + msg); process.exit(1); }

const arg = process.argv[2];
if (!arg) fail('pass one JSON object (see the header of this file)');
let entry;
try { entry = JSON.parse(arg); } catch (e) { fail('not valid JSON: ' + e.message); }
for (const k of REQUIRED) if (entry[k] === undefined) fail('missing field: ' + k);
if (!Number.isInteger(entry.iterations) || entry.iterations < 1) fail('iterations must be a whole number of 1 or more');
if (!entry.complexity || !Number.isInteger(entry.complexity.level) || entry.complexity.level < 1 || entry.complexity.level > 5) {
  fail('complexity.level must be 1 to 5');
}
entry.date = entry.date || new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) fail('date must be YYYY-MM-DD');
entry.lessons = entry.lessons || [];
entry.status = entry.status || 'draft';

const runs = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { runs: [] };
runs.runs.push(entry);
runs.runs.sort((a, b) => (a.date + a.version).localeCompare(b.date + b.version));
fs.writeFileSync(FILE, JSON.stringify(runs, null, 2) + '\n');
console.log(`logged ${entry.date} ${entry.detail} ${entry.version} (${runs.runs.length} runs in total)`);
