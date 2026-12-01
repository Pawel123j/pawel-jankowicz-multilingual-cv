// Text read back from the printed PDF must list the positions newest first,
// each as one uninterrupted run: role, date, company. Text is read in content-
// stream order (what pdf.js, `pdftotext -raw` and copy-paste give), which
// Chromium writes in DOM order. Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { LANGS, launch, close, openPage, switchLang } = require('./helpers');

before(launch);
after(close);

async function pdfText(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), disableFontFace: true, isEvalSupported: false }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const { items } = await (await doc.getPage(i)).getTextContent();
    for (const it of items) text += it.str + (it.hasEOL ? '\n' : '');
    text += '\n';
  }
  await doc.destroy();
  return text.replace(/[ \t]+/g, ' ');
}

// Role, date and company of each position as rendered on screen, in DOM order.
function readPositions(page) {
  return page.$$eval('[data-i18n="m_exp"] ~ .exp-item', items => items.map(it => ({
    role: it.querySelector('.exp-role').textContent.trim(),
    date: it.querySelector('.exp-when').textContent.trim(),
    company: it.querySelector('.exp-where').textContent.trim(),
  })));
}

// Returns the index of each position in the PDF text, or throws with a reason.
// Text is compared as letters and digits only (NFKC): PDF text runs may split
// words, unfold ligatures or drop dashes that the fallback font cannot map.
const norm = s => s.normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '');

function locate(text, positions) {
  const flat = norm(text);
  return positions.map(p => {
    const [role, date, company] = [p.role, p.date, p.company].map(norm);
    const r = flat.indexOf(role);
    assert.ok(r >= 0, `role "${p.role}" not found in PDF text`);
    const c = flat.indexOf(company, r);
    assert.ok(c >= 0, `company "${p.company}" not found after its role`);
    const between = flat.slice(r + role.length, c).replace(date, '');
    assert.equal(between, '', `"${p.role}": unrelated text between role and company`);
    return r;
  });
}

async function printPdf(page) {
  return page.pdf({ preferCSSPageSize: true, printBackground: true });
}

test('PDF text lists positions newest first, each role-date-company unbroken', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    for (const lang of LANGS) {
      await switchLang(page, lang);
      const positions = await readPositions(page);
      assert.equal(positions.length, 2, `${lang}: two positions on the page`);
      // Newest first, checked on the start years independently of the PDF.
      const years = positions.map(p => +p.date.match(/\d{4}/)[0]);
      assert.deepEqual(years, [...years].sort((a, b) => b - a), `${lang}: page order is newest first`);
      const at = locate(await pdfText(await printPdf(page)), positions);
      assert.ok(at[0] < at[1], `${lang}: PDF text order ${JSON.stringify(at)} differs from page order`);
    }
  } finally { await ctx.close(); }
});

test('the check fails when the printed order is reversed (synthetic swap)', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    const positions = await readPositions(page);
    // Synthetic mutation: move the older entry above the newer one before printing.
    await page.evaluate(() => {
      const [newer, older] = document.querySelectorAll('[data-i18n="m_exp"] ~ .exp-item');
      newer.before(older);
    });
    const at = locate(await pdfText(await printPdf(page)), positions);
    assert.ok(at[0] > at[1], 'swapped DOM order must show up as swapped PDF order');
  } finally { await ctx.close(); }
});
