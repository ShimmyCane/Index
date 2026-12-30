// Build a worksheet: put the fonts inside the HTML, then print it to a Letter PDF.
// Run from anywhere:  node "03 Projects/Science Pool/tools/build.js" garlic
// A second page in the same topic:  ... build.js garlic plan   (src/plan.html)
// Needs Playwright with Chromium.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const topic = process.argv[2] || 'garlic';
const name = process.argv[3] || 'worksheet';
const dir = path.join(root, topic);

const face = w => `@font-face{font-family:Andika;font-weight:${w};src:url(data:font/woff2;base64,${
  fs.readFileSync(path.join(root, 'fonts', `andika-latin-${w}-normal.woff2`)).toString('base64')}) format('woff2')}`;

const out = path.join(dir, `${topic}_${name}.html`);
fs.writeFileSync(out, fs.readFileSync(path.join(dir, 'src', `${name}.html`), 'utf8')
  .replace('/*FONTS*/', () => face(400) + face(700))
  .replace('</body>', '<a class="noprint" href="../index.html" style="position:fixed;left:14px;bottom:14px;font:700 18px Andika,sans-serif;padding:12px 18px;border:3px solid #2b2a33;border-radius:16px;background:#fff2c4;box-shadow:0 4px 0 #2b2a33;color:#2b2a33;text-decoration:none">&larr; Science Pool</a>\n</body>'));

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 850, height: 1100 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + out);
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.fonts.ready);
  // Report how much room is left on each page (negative = content is cut off).
  const room = await page.$$eval('.page', ps => ps.map(p => {
    const foot = p.querySelector('.foot').getBoundingClientRect().top;
    const kids = [...p.children].filter(c => !c.classList.contains('foot'));
    return Math.round(foot - Math.max(...kids.map(c => c.getBoundingClientRect().top + c.scrollHeight || c.getBoundingClientRect().bottom)));
  }));
  console.log('room left per page (px):', room.join(' '));
  await page.pdf({ path: path.join(dir, `${topic}_${name}.pdf`), preferCSSPageSize: true, printBackground: true });
  await browser.close();
  if (errors.length) { console.error(errors); process.exit(1); }
})();
