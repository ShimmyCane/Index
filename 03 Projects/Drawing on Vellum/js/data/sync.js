/* Drawing on Vellum: keeps this device and the database the same. First what is new comes down, then what waits here goes
   up. Nothing is ever cleared because it is missing on one side; only a record marked deleted takes one away.

     round     pull (if a minute has passed), push records, send files, push what those changed, tidy the bucket
     when      3 s after the last change, never later than a minute after the first; each minute while the page is looked
               at; when the connection comes back; when asked
     a failure no connection: all of it waits and is tried again, 5 s at first and then less often, up to a minute.
               one bad row: it is found, set aside with the reason, and the rest go on; tried again every ten minutes

   o: { device, cloud, take(table, records), files: { send, tidy }, flush, pulled(), told(), now, wait, stop }                      */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('../core/records.js');
  const { TABLES, toRow, fromRow } = V.records, NAMES = Object.keys(TABLES);
  const QUIET = 3000, EVERY = 60000, OVERLAP = 60000, AGAIN = 600000, MOST = 500, BYTES = 1500000;

  // Rows in lots of 500 at most and about 1.5 MB, so one request is never too big to arrive.
  function lots(entries) {
    const out = [];
    let lot = [], size = 0;
    for (const e of entries) {
      const n = JSON.stringify(e.record).length;
      if (lot.length && (lot.length >= MOST || size + n > BYTES)) { out.push(lot); lot = []; size = 0; }
      lot.push(e); size += n;
    }
    return lot.length ? out.concat([lot]) : out;
  }

  V.createSync = function (o) {
    const now = o.now || (() => Date.now()), wait = o.wait || ((fn, ms) => setTimeout(fn, ms)), stop = o.stop || clearTimeout;
    const { device, cloud } = o;
    const state = { error: '', refused: [], since: 0, at: 0, pulled: false, busy: false };
    let timer = 0, due = Infinity, tries = 0, running = null, more = false, lastPull = 0;

    // ---------- down ----------
    async function pull() {
      for (const table of NAMES) {
        const seen = await device.pref(`cursor:${table}`), from = seen ? new Date(Date.parse(seen) - OVERLAP).toISOString() : '';
        await cloud.changes(TABLES[table].name, from, async (rows, last) => {
          await o.take(table, rows.map((r) => fromRow(table, r)));
          if (last && !(seen && Date.parse(last) < Date.parse(seen))) await device.setPref(`cursor:${table}`, last);
        });
      }
      lastPull = now();
      if (o.pulled) await o.pulled();
      if (!state.pulled) { state.pulled = true; await device.setPref('pulled', true); }
    }

    // ---------- up ----------
    // One lot. If the database refuses it, halves are tried, until the row it will not have is alone.
    async function put(table, entries, bad) {
      try {
        await cloud.upsert(TABLES[table].name, entries.map((e) => toRow(table, e.record)));
        await device.sent(entries);
      } catch (err) {
        if (err.why !== 'refused') throw err;
        const whole = [401, 403, 404].includes(err.status);      // not this row: the table itself is closed to us
        if (whole || entries.length === 1) {
          bad.push({ table, count: entries.length, why: err.message });
          await device.refused(entries, err.message, now());
          if (whole) throw Object.assign(err, { whole });
          return;
        }
        const half = entries.length >> 1;
        await put(table, entries.slice(0, half), bad);
        await put(table, entries.slice(half), bad);
      }
    }
    async function push(all) {
      const list = await device.waiting(), bad = [];
      const ready = (e) => all || !e.refused || now() - e.refused.at > AGAIN;
      // A deleted sheet or project goes last: who sees it gone has seen what was deleted with it, so what is left is new work.
      const last = (e) => ['sheets', 'projects'].includes(e.table) && !!e.record.deleted;
      for (const [table, late] of NAMES.map((t) => [t, false]).concat([['sheets', true], ['projects', true]])) {
        const mine = list.filter((e) => e.table === table && last(e) === late);
        for (const e of mine) if (!ready(e)) bad.push({ table, count: 1, why: e.refused.why });
        for (const lot of lots(mine.filter(ready))) {
          try { await put(table, lot, bad); } catch (err) { if (!err.whole) throw err; break; }
        }
      }
      state.refused = bad;
    }

    async function round(all) {
      const began = now();
      if (o.flush) await o.flush();
      if (all || !state.pulled || now() - lastPull >= EVERY - 5000) await pull();
      await push(all);
      if (o.files && await o.files.send()) { if (o.flush) await o.flush(); await push(false); }
      if (o.files) await o.files.tidy();
      Object.assign(state, { error: '', at: now() });
      if (state.since <= began) state.since = 0;
      tries = 0;
    }
    // One round at a time. Asked for again meanwhile, one more follows.
    function run(all) {
      if (running) { more = true; return all ? running.then(() => run(all)) : running; }
      stop(timer); due = Infinity;
      if (!cloud.signedIn()) return Promise.resolve(false);
      state.busy = true;
      o.told();
      running = round(all).then(() => true, (err) => {
        tries++;
        state.error = err.message || String(err);
        if (!err.why && o.fail) o.fail(err);         // not the connection: a fault worth seeing
        return false;
      }).then(async (fine) => {
        running = null; state.busy = false;
        const left = await Promise.resolve(device.count()).catch(() => 0);
        if (!fine) at(Math.min(EVERY, 5000 * 2 ** (tries - 1))); else if (more || (state.since && left)) at(QUIET);
        more = false;
        o.told();
        return fine;
      });
      return running;
    }
    function at(ms) {
      const t = now() + ms;
      if (t >= due) return;
      stop(timer);
      due = t;
      timer = wait(() => { due = Infinity; run(false); }, ms);
    }
    return {
      state, run,
      // Something here changed and is on the device now.
      changed() {
        if (!cloud.signedIn()) return;
        if (!state.since) state.since = now();
        if (tries) { at(EVERY); return; }              // not getting through: the next try is already set
        stop(timer); due = Infinity;
        at(Math.max(0, Math.min(QUIET, state.since + EVERY - now())));
      },
      soon: () => { tries = 0; stop(timer); due = Infinity; at(0); },
      tick() { if (cloud.signedIn() && !tries && now() - lastPull >= EVERY - 5000) return run(false); return Promise.resolve(false); },
      // Read everything again from the start, after signing in. What is here stays, and what is only here goes up.
      async fresh() { for (const t of NAMES) await device.setPref(`cursor:${t}`, undefined); state.pulled = false; lastPull = 0; tries = 0; },
      async load() { state.pulled = !!(await device.pref('pulled')); },
      halt() { stop(timer); due = Infinity; Object.assign(state, { error: '', refused: [], since: 0 }); },
    };
  };
  V.syncRules = { QUIET, EVERY, OVERLAP, MOST, lots };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
