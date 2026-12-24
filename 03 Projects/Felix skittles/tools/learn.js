/* Learn candy colours from photos.
 *   node tools/learn.js read  <folder>   read each photo; writes <name>.guess.json and a ringed <name>.read.png to check
 *   node tools/learn.js learn <folder>   learn from every photo that has <name>.json, score it, write js/learned.js
 * Keep the photos outside the repo, or in private/. Only colour numbers are saved (tools/samples.json).
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');
const F = require('../js/core.js'), M = require('../js/model.js'), T = require('./fit.js');
const SAMPLES = path.join(__dirname, 'samples.json'), LEARNED = path.join(__dirname, '..', 'js', 'learned.js');

// Decode in the browser so a photo is turned and shrunk exactly as the page does it (app.js, loadPhoto).
async function decode(page, file) {
  const url = 'data:image/' + (/png$/i.test(file) ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(file).toString('base64');
  const out = await page.evaluate(async url => {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode.apply(null, d.subarray(i, i + 32768));
    return { w: c.width, h: c.height, data: btoa(s), png: c.toDataURL('image/png') };
  }, url);
  return { w: out.w, h: out.h, data: new Uint8ClampedArray(Buffer.from(out.data, 'base64')), png: out.png };
}
async function ringed(page, pic, found, d, file) {
  const png = await page.evaluate(async ([url, found, d, ui]) => {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.font = 'bold 18px sans-serif'; g.textAlign = 'center';
    found.forEach((f, i) => {
      const x = f.x * c.width, y = f.y * c.width, r = d * c.width / 2 * 1.15;
      g.lineWidth = 4; g.strokeStyle = ui[f.colour]; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
      g.fillStyle = '#fff'; g.fillRect(x - 24, y - r - 22, 48, 20); g.fillStyle = '#000'; g.fillText((i + 1) + ' ' + f.colour[0].toUpperCase() + (f.colour === 'green' ? 'n' : ''), x, y - r - 6);
    });
    return c.toDataURL('image/png').split(',')[1];
  }, [pic.png, found, d, Object.fromEntries(F.COLOURS.map(c => [c.id, c.ui]))]);
  fs.writeFileSync(file, Buffer.from(png, 'base64'));
}
const learnedModel = () => { try { return JSON.parse(fs.readFileSync(LEARNED, 'utf8').replace(/^[\s\S]*?FSK_LEARNED = /, '').replace(/;\s*$/, '')); } catch (e) { return null; } };
const line = s => `${s.right} right, ${s.wrong.length} wrong${s.wrong.length ? ' (' + s.wrong.join(', ') + ')' : ''}, ${s.missed.length} missed, ${s.extra} extra`;

async function main(mode, folder) {
  if (!['read', 'learn'].includes(mode) || !folder) throw new Error('Use: node tools/learn.js read|learn <folder of photos>');
  const photos = fs.readdirSync(folder).filter(f => /\.(jpe?g|png|webp)$/i.test(f) && !/\.read\.png$/.test(f)).sort();
  const skipped = fs.readdirSync(folder).filter(f => /\.(heic|heif)$/i.test(f));
  if (skipped.length) console.log('Not read (HEIC, convert to JPEG first): ' + skipped.join(', '));
  const browser = await chromium.launch(), page = await browser.newPage();
  const model = learnedModel(), labelled = [];
  for (const name of photos) {
    const base = path.join(folder, name.replace(/\.[^.]+$/, '')), pic = await decode(page, path.join(folder, name));
    if (mode === 'read') {
      const got = F.findCandies(pic.data, pic.w, pic.h, model && M.picker(model, M.gains(pic.data))), d = got.d || 0.075;
      const round = v => Math.round(v * 10000) / 10000;
      fs.writeFileSync(base + '.guess.json', JSON.stringify({ d: round(d), candies: got.candies.map(c => [c.colour, round(c.x), round(c.y)]) }));
      await ringed(page, pic, got.candies, d, base + '.read.png');
      console.log(name + ': found ' + got.candies.length + (model ? ' (learned colours)' : ' (fixed rules)'));
    } else if (fs.existsSync(base + '.json')) {
      const answer = JSON.parse(fs.readFileSync(base + '.json', 'utf8'));
      // The key is made from the picture, so learning the same photo twice does not count it twice.
      const key = crypto.createHash('sha1').update(pic.data).digest('hex').slice(0, 12);
      labelled.push({ name, pic, answer, key });
    }
  }
  await browser.close();
  if (mode === 'read') return;
  if (!labelled.length) throw new Error('No photo has an answer file (<name>.json) in ' + folder);

  const store = fs.existsSync(SAMPLES) ? JSON.parse(fs.readFileSync(SAMPLES, 'utf8')) : {};
  for (const p of labelled) store[p.key] = T.sample(p.pic.data, p.pic.w, p.pic.h, p.answer);
  fs.writeFileSync(SAMPLES, JSON.stringify(store));
  const total = { rules: 0, learned: 0, candies: 0 };
  for (const p of labelled) {
    const others = Object.keys(store).filter(k => k !== p.key).map(k => store[k]);   // never scored on itself
    const rules = T.score(F.findCandies(p.pic.data, p.pic.w, p.pic.h).candies, p.answer);
    total.rules += rules.right; total.candies += p.answer.candies.length;
    console.log(p.name + '\n  fixed rules: ' + line(rules));
    if (others.length) {
      const s = T.score(F.findCandies(p.pic.data, p.pic.w, p.pic.h, M.picker(T.fit(others), M.gains(p.pic.data))).candies, p.answer);
      total.learned += s.right; console.log('  learned:     ' + line(s));
    }
  }
  const many = Object.keys(store).length > 1;
  console.log(`\nRight colour and place: fixed rules ${total.rules}/${total.candies}` + (many ? `, learned ${total.learned}/${total.candies} (each photo scored without itself)` : '. Add a second photo to score the learning.'));
  fs.writeFileSync(LEARNED, '/* Made by tools/learn.js from ' + Object.keys(store).length + ' photos. Do not edit. */\nwindow.FSK_LEARNED = ' + JSON.stringify(T.fit(Object.values(store))) + ';\n');
}
main(process.argv[2], process.argv[3]).catch(e => { console.error(e.message); process.exit(1); });
