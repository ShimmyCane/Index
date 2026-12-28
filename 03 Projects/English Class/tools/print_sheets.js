// Make books/*-sheets.pdf from the sheet pages, and fail if a side overflows. Needs Playwright.
// Usage: node tools/print_sheets.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const dir = path.join(__dirname, '..', 'books');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 711, height: 946 } });
  let bad = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('-sheets.html'))) {
    await page.goto('file://' + path.join(dir, f));
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.fonts.ready);
    const over = await page.$$eval('.side', (s) => s.map((x) => x.scrollHeight - x.clientHeight));
    await page.pdf({ path: path.join(dir, f.replace('.html', '.pdf')), preferCSSPageSize: true });
    console.log(f, 'overflow', over.join(','));
    if (over.some((n) => n > 6)) bad++;
  }
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
