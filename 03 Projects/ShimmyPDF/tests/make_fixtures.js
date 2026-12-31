// Made-up PDFs only. Run: node tests/make_fixtures.js
// plan-a.pdf and plan-b.pdf: a small plan and its revision. Known changes in B: a dimension 12'-0" -> 14'-0",
// an added wall, a removed door, a schedule cell HM -> WD, one note reworded, a new issue date (minor).
const fs = require('fs'), path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('../vendor/pdflib/pdf-lib.min.js');
const out = path.join(__dirname, 'fixtures');
async function plan(rev) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  const p = doc.addPage([792, 612]), ink = rgb(0, 0, 0);
  const line = (x1, y1, x2, y2, w) => p.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: w || 1.5, color: ink });
  const text = (s, x, y, size) => p.drawText(s, { x, y, size: size || 10, font, color: ink });
  line(72, 200, 360, 200, 4); line(360, 200, 360, 460, 4); line(360, 460, 72, 460, 4); line(72, 460, 72, 200, 4);
  if (rev === 'b') line(216, 200, 216, 340, 4);
  if (rev === 'a') { line(130, 200, 130, 254); for (let i = 0; i < 9; i++) { const a = i * Math.PI / 18, c = (i + 1) * Math.PI / 18; line(130 + 54 * Math.sin(a), 200 + 54 * Math.cos(a), 130 + 54 * Math.sin(c), 200 + 54 * Math.cos(c), 0.6); } }
  line(72, 490, 288, 490, 0.6); text(rev === 'a' ? "12'-0\"" : "14'-0\"", 165, 494);
  text('A101  FLOOR PLAN', 72, 150, 16); text('SCALE: 1/4" = 1\'-0"', 72, 132);
  text(rev === 'a' ? 'NOTE: PROVIDE SEALANT AT ALL JOINTS.' : 'NOTE: PROVIDE FIRESTOPPING AT ALL JOINTS.', 72, 110);
  text('DOOR SCHEDULE', 460, 450, 11);
  [['NO.', 'WIDTH', 'MATL'], ['101', "3'-0\"", rev === 'a' ? 'HM' : 'WD'], ['102', "2'-8\"", 'WD']].forEach((row, r) => {
    row.forEach((cell, c) => text(cell, 466 + c * 70, 428 - r * 18)); line(460, 422 - r * 18, 670, 422 - r * 18, 0.5);
  });
  text(rev === 'a' ? 'ISSUED 01/05' : 'ISSUED 02/09', 660, 36, 8);
  return doc.save();
}
async function report() {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 3; i++) {
    const p = doc.addPage([612, 792]);
    p.drawText('Sample report, page ' + i, { x: 72, y: 720, size: 18, font });
    for (let l = 0; l < 8; l++) p.drawText(`Paragraph line ${l + 1}: made-up text for testing.`, { x: 72, y: 680 - l * 16, size: 11, font });
    p.drawRectangle({ x: 72, y: 300, width: 200, height: 140, borderColor: rgb(0, 0, 0), borderWidth: 1 });
    p.drawText('Figure ' + i, { x: 72, y: 284, size: 10, font });
  }
  return doc.save();
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  for (const [name, bytes] of [['plan-a', await plan('a')], ['plan-b', await plan('b')], ['report', await report()]]) fs.writeFileSync(path.join(out, name + '.pdf'), bytes);
  console.log('fixtures written');
})();
