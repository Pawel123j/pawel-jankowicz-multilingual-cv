// Contact data in the HTML and in a PDF printed offline must match: same
// link targets, same contact-bar text, and the portfolio QR code present and
// pointing at its link. Contact values are read from the page, not hardcoded.
// Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PAGE_FILE, LANGS, launch, close, openPage, switchLang } = require('./helpers');
const qr = require('../scripts/qr');

before(launch);
after(close);

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
// Failure messages go to terminals and CI logs: show a link's scheme and a
// short hash, never the address or number itself.
const redact = u => `${u.split(':')[0]}:#${require('node:crypto').createHash('sha256').update(u).digest('hex').slice(0, 8)}`;
const norm = s => s.normalize('NFKC').replace(/[^\p{L}\p{N}@.+]+/gu, '');

async function readPdf(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), disableFontFace: true, isEvalSupported: false }).promise;
  const links = [];
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const pg = await doc.getPage(i);
    for (const a of await pg.getAnnotations()) if (a.url) links.push(a.url);
    text += (await pg.getTextContent()).items.map(it => it.str).join('');
  }
  await doc.destroy();
  return { links, text };
}

// Absolute form of every printed link, as the PDF stores it.
const htmlLinks = page => page.$$eval('a[href]', as => as
  .filter(a => getComputedStyle(a).display !== 'none').map(a => a.href));

test('every language: PDF links and contact text match the HTML', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    for (const lang of LANGS) {
      await switchLang(page, lang);
      const expected = (await htmlLinks(page)).sort();
      assert.equal(new Set(expected).size, 5, `${lang}: five link targets (portfolio, email, phone, GitHub, LinkedIn)`);
      const bar = await page.$$eval('.contact-bar > a, .contact-bar > span', els => els.map(e => e.textContent.trim()));
      const pdf = await readPdf(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
      // A link wrapped over two lines gives one annotation per line, so compare targets as sets.
      assert.deepEqual([...new Set(pdf.links)].sort().map(redact), [...new Set(expected)].map(redact), `${lang}: PDF link targets (redacted)`);
      const flat = norm(pdf.text);
      for (const t of bar) assert.ok(flat.includes(norm(t)), `${lang}: contact "${t.split(' ')[0]}…" missing from PDF text`);
    }
  } finally { await ctx.close(); }
});

test('portfolio QR code is a local file that renders offline', async () => {
  const { ctx, page } = await openPage(1280);
  const hosts = new Set();
  page.on('request', r => { if (!r.url().startsWith('file:')) hosts.add(new URL(r.url()).host); });
  try {
    await page.reload();
    const img = await page.$eval('.head-qr img', i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }));
    assert.deepEqual(img, { src: 'qr-portfolio.svg', ok: true });
    await page.emulateMedia({ media: 'print' });
    assert.ok(await page.$eval('.head-qr img', i => i.getBoundingClientRect().width > 0), 'QR visible in print');
    assert.deepEqual([...hosts].filter(h => !FONT_HOSTS.includes(h)), [], 'no third-party request besides web fonts');
  } finally { await ctx.close(); }
});

test('qr-portfolio.svg encodes the href of the header QR link', async () => {
  const committed = fs.readFileSync(path.join(path.dirname(PAGE_FILE), 'qr-portfolio.svg'), 'utf8');
  assert.equal(committed, await qr.render(qr.portfolioUrl(PAGE_FILE)), 'qr-portfolio.svg is stale: run `npm run qr`');
  assert.notEqual(committed, await qr.render('https://example.invalid/'), 'a different URL must give a different code');
});
