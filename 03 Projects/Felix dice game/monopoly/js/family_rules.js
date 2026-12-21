/* Felix family rules: state, storage and the page wiring for family_rules.html.
   Classic script (no modules). Other pages read the same key through window.FelixFamilyRules.
   Storage key: felix_family_rules  ->  { enabled: bool, rules: { id: bool }, maxRounds: int }
   Amounts in the rule text are placeholders (占位); the game reads its own numbers from state.rules. */
(function () {
  'use strict';

  var KEY = 'felix_family_rules';
  var RULE_IDS = ['freeParkingFixed', 'freeParkingPot', 'halfRichest', 'halfPoorest', 'keepPlaying'];
  var DEFAULT_ROUNDS = 100;   // placeholder round cap for "一直玩下去"
  var MIN_ROUNDS = 1;
  var MAX_ROUNDS = 9999;

  function defaults() {
    var rules = {};
    RULE_IDS.forEach(function (id) { rules[id] = false; });
    return { enabled: false, rules: rules, maxRounds: DEFAULT_ROUNDS };
  }

  // Clean any raw object into the full shape. Rules 1 and 2 are "pick one or neither".
  function normalize(raw) {
    var out = defaults();
    if (!raw || typeof raw !== 'object') return out;
    out.enabled = raw.enabled === true;
    var r = (raw.rules && typeof raw.rules === 'object') ? raw.rules : {};
    RULE_IDS.forEach(function (id) { out.rules[id] = r[id] === true; });
    if (out.rules.freeParkingFixed && out.rules.freeParkingPot) {
      out.rules.freeParkingPot = false;
    }
    var n = Math.round(Number(raw.maxRounds));
    if (isFinite(n) && n >= MIN_ROUNDS && n <= MAX_ROUNDS) out.maxRounds = n;
    return out;
  }

  function load() {
    try {
      var s = localStorage.getItem(KEY);
      return s ? normalize(JSON.parse(s)) : defaults();
    } catch (err) {
      return defaults();
    }
  }

  function save(state) {
    var clean = normalize(state);
    try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch (err) { /* storage full or blocked */ }
    return clean;
  }

  function summary() {
    return '家庭规则：' + (load().enabled ? '开' : '关');
  }

  window.FelixFamilyRules = {
    KEY: KEY,
    RULE_IDS: RULE_IDS.slice(),
    defaults: defaults,
    load: load,
    save: save,
    summary: summary
  };

  // ---- page wiring (only runs on family_rules.html) ----
  function wirePage() {
    var root = document.getElementById('family-rules-page');
    if (!root) return;

    var master = document.getElementById('fr-master');
    var masterText = document.getElementById('fr-master-text');
    var rounds = document.getElementById('fr-rounds');
    var boxes = {};
    RULE_IDS.forEach(function (id) { boxes[id] = document.getElementById('rule-' + id); });

    var state = load();

    function paint() {
      master.setAttribute('aria-checked', state.enabled ? 'true' : 'false');
      masterText.textContent = state.enabled ? '开' : '关';
      root.classList.toggle('is-off', !state.enabled);
      RULE_IDS.forEach(function (id) {
        if (boxes[id]) boxes[id].checked = state.rules[id] === true;
      });
      if (document.activeElement !== rounds) rounds.value = String(state.maxRounds);
    }

    function update(mutate) {
      var next = normalize(state);
      mutate(next);
      state = save(next);
      paint();
    }

    master.addEventListener('click', function () {
      update(function (s) { s.enabled = !s.enabled; });
    });

    RULE_IDS.forEach(function (id) {
      var box = boxes[id];
      if (!box) return;
      box.addEventListener('change', function () {
        update(function (s) {
          s.rules[id] = box.checked;
          // Rules 1 and 2 are mutually exclusive: ticking one unticks the other.
          if (box.checked && id === 'freeParkingFixed') s.rules.freeParkingPot = false;
          if (box.checked && id === 'freeParkingPot') s.rules.freeParkingFixed = false;
        });
      });
    });

    rounds.addEventListener('input', function () {
      var n = Math.round(Number(rounds.value));
      if (isFinite(n) && n >= MIN_ROUNDS && n <= MAX_ROUNDS) {
        update(function (s) { s.maxRounds = n; });
      }
    });
    rounds.addEventListener('change', function () {
      update(function () { /* re-normalise a bad value back to the saved one */ });
    });

    paint();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wirePage);
  } else {
    wirePage();
  }
})();
