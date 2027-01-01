#!/usr/bin/env python3
"""Build a self-contained answer form (HTML) from a convo file.

Usage: python3 convo_html.py "03 Projects/<Project>/convo/convo v0.1.md" [--force]
Writes the .html next to the convo file. Used by /convo-applet when a round has
5 or more questions, or with --force for a complex shorter round. The user fills in the form, presses "Copy answers", and
pastes the text back into the chat. The convo file is the record; this page
only collects answers. No network, no libraries, no database.

Convo format it reads:
  ## What I found first      bullets            -> context
  ## Questions
  N. **Title:** question text
     - option                 (single choice)
     - [multi] option         (any [multi] option makes it pick-many)
     - add "(suggested)" at the end of an option to mark it
"""
import html, json, pathlib, re, sys

MIN_QUESTIONS = 5

def parse(text):
    title = re.search(r"^# (.+)$", text, re.M).group(1).strip()
    ctx_m = re.search(r"^## What I found.*?\n(.*?)(?=^## )", text, re.M | re.S)
    ctx = [l[2:].strip() for l in (ctx_m.group(1).splitlines() if ctx_m else []) if l.startswith("- ")]
    q_m = re.search(r"^## Questions\s*\n(.*?)(?=^## |\Z)", text, re.M | re.S)
    qs, cur = [], None
    for line in (q_m.group(1).splitlines() if q_m else []):
        m = re.match(r"^(\d+)\.\s+\*\*(.+?)\*\*:?\s*(.*)$", line)
        if m:
            cur = {"n": int(m.group(1)), "title": m.group(2).rstrip(":"), "text": m.group(3).strip(), "options": [], "multi": False, "suggested": []}
            qs.append(cur)
        elif cur and re.match(r"^\s+- ", line):
            o = re.sub(r"^\s+- ", "", line).strip()
            if o.startswith("[multi]"):
                cur["multi"] = True
                o = o[7:].strip()
            if o.endswith("(suggested)"):
                o = o[: -len("(suggested)")].strip()
                cur["suggested"].append(o)
            cur["options"].append(o)
        elif cur and line.strip() and not line.startswith("#"):
            cur["text"] = (cur["text"] + " " + line.strip()).strip()
    return title, ctx, qs

PAGE = r"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>__TITLE__ (answer form)</title>
<style>
:root{--ink:#2f2d3d;--paper:#fffdf7;--sun:#ffe9a8;--mint:#c9efd9;--line:#2f2d3d}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:18px/1.45 system-ui,sans-serif}
main{max-width:780px;margin:0 auto;padding:18px 14px 150px}
h1{font-size:1.45rem;margin:.2em 0}.sub{color:#555;margin:0 0 12px}
.ctx{border:2.5px solid var(--line);border-radius:16px;background:#fff;padding:8px 14px;margin:12px 0}
.ctx summary{font-weight:700;min-height:44px;display:flex;align-items:center;cursor:pointer}.ctx li{margin:.3em 0;font-size:.92rem}
.q{border:2.5px solid var(--line);border-radius:18px;background:#fff;padding:14px;margin:16px 0;box-shadow:0 4px 0 var(--line)}
.q h2{font-size:1.05rem;margin:0 0 4px}.q p{margin:0 0 8px}
.opt{display:flex;gap:12px;align-items:flex-start;min-height:52px;padding:10px 12px;border:2.5px solid var(--line);border-radius:14px;margin:8px 0;cursor:pointer;background:var(--paper)}
.opt:has(input:checked){background:var(--sun)}
.opt input{width:24px;height:24px;margin-top:2px;flex:none}
.tag{font-size:.72rem;background:var(--mint);border:2px solid var(--line);border-radius:99px;padding:0 8px;margin-left:6px;white-space:nowrap}
textarea{width:100%;min-height:60px;margin-top:8px;padding:10px;border:2.5px solid var(--line);border-radius:14px;font:inherit;background:#fff}
.bar{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:2.5px solid var(--line);padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap}
button{font:inherit;font-weight:700;min-height:52px;padding:0 20px;border:2.5px solid var(--line);border-radius:14px;background:var(--sun);color:var(--ink);box-shadow:0 4px 0 var(--line);cursor:pointer}
button.alt{background:#fff}#st{font-size:.9rem;min-width:140px}
</style></head><body><main>
<h1 id="h"></h1>
<p class="sub">Answer what you can. Leave the rest. Tap <b>Copy answers</b> at the bottom, then paste into the chat. Your answers are saved on this device as you go.</p>
<div id="ctx"></div><div id="qs"></div>
</main>
<div class="bar"><span id="st"></span><button id="copy" type="button">Copy answers</button><button class="alt" id="clear" type="button">Clear</button></div>
<script>
var DATA = __DATA__;
var KEY = 'convo-answers:' + DATA.title;
var saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
function $(s) { return document.querySelector(s); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
$('#h').textContent = DATA.title;
if (DATA.context.length) $('#ctx').innerHTML = '<details class="ctx"><summary>What I found first</summary><ul>' + DATA.context.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></details>';
$('#qs').innerHTML = DATA.questions.map(function (q) {
  var t = q.multi ? 'checkbox' : 'radio';
  var opts = q.options.map(function (o) {
    var s = q.suggested.indexOf(o) >= 0 ? '<span class="tag">suggested</span>' : '';
    return '<label class="opt"><input type="' + t + '" name="q' + q.n + '" value="' + esc(o) + '"><span>' + esc(o) + s + '</span></label>';
  }).join('');
  return '<section class="q" data-n="' + q.n + '"><h2>' + q.n + '. ' + esc(q.title) + '</h2><p>' + esc(q.text) + '</p>' + opts +
    '<textarea placeholder="Other, in my own words (optional)"></textarea></section>';
}).join('');
function read() {
  var out = {};
  document.querySelectorAll('.q').forEach(function (s) {
    out[s.dataset.n] = { picks: [].map.call(s.querySelectorAll('input:checked'), function (i) { return i.value; }), note: s.querySelector('textarea').value.trim() };
  });
  return out;
}
document.querySelectorAll('.q').forEach(function (s) {
  var v = saved[s.dataset.n] || { picks: [], note: '' };
  s.querySelectorAll('input').forEach(function (i) { i.checked = v.picks.indexOf(i.value) >= 0; });
  s.querySelector('textarea').value = v.note || '';
});
function status() {
  var r = read(), n = Object.keys(r).filter(function (k) { return r[k].picks.length || r[k].note; }).length;
  $('#st').textContent = n + ' of ' + DATA.questions.length + ' answered';
}
document.addEventListener('input', function () { try { localStorage.setItem(KEY, JSON.stringify(read())); } catch (e) {} status(); });
function answers() {
  var r = read();
  return 'ANSWERS to ' + DATA.title + '\n\n' + DATA.questions.map(function (q) {
    var v = r[q.n], a = v.picks.length ? v.picks.join('; ') : 'Not sure yet';
    return q.n + '. ' + q.title + '\n   - Answer: ' + a + (v.note ? '\n   - In my words: ' + v.note : '');
  }).join('\n\n');
}
$('#copy').onclick = function () {
  var t = answers();
  function ok() { $('#st').textContent = 'Copied. Paste it into the chat.'; }
  function fallback() { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { $('#st').textContent = 'Select the text and copy it.'; } }
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, fallback); else fallback();
};
$('#clear').onclick = function () { if (confirm('Clear all answers on this page?')) { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); } };
status();
</script></body></html>
"""

def main(path, force=False):
    p = pathlib.Path(path)
    title, ctx, qs = parse(p.read_text())
    if not qs or (len(qs) < MIN_QUESTIONS and not force):
        print(f"{len(qs)} questions: fewer than {MIN_QUESTIONS}, ask in chat instead. No page written.")
        return
    data = json.dumps({"title": title, "context": ctx, "questions": qs}, ensure_ascii=False).replace("</", "<\\/")
    out = p.with_suffix(".html")
    out.write_text(PAGE.replace("__TITLE__", html.escape(title)).replace("__DATA__", data))
    print(f"wrote {out} ({len(qs)} questions)")

if __name__ == "__main__":
    main(sys.argv[1], "--force" in sys.argv[2:])
