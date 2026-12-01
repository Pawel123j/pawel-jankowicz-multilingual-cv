// A4 print: every language, including the longest translation, prints on
// exactly two pages with the footer on page 2 and no entry split from its
// title. Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { LANGS, launch, close, openPage, switchLang } = require('./helpers');

before(launch);
after(close);

const A4_PAGES = 2;

// Number of pages in a Chromium-generated PDF (one /Type /Page object each).
function pageCount(pdf) {
  return (pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) || []).length;
}

// Same output as the "Pobierz PDF / Drukuj" button + "Save as PDF": the page's
// own @page rule (A4, margin 0) with backgrounds.
async function printPdf(page) {
  return page.pdf({ preferCSSPageSize: true, printBackground: true });
}

test(`every language prints on exactly ${A4_PAGES} A4 pages`, async () => {
  const { ctx, page } = await openPage(1280);
  try {
    const pages = {};
    for (const lang of LANGS) {
      await switchLang(page, lang);
      pages[lang] = pageCount(await printPdf(page));
    }
    assert.deepEqual(pages, Object.fromEntries(LANGS.map(l => [l, A4_PAGES])));
  } finally { await ctx.close(); }
});

test('print rules keep entries, bullets and titles together', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    await page.emulateMedia({ media: 'print' });
    const s = await page.evaluate(() => {
      const cs = sel => getComputedStyle(document.querySelector(sel));
      return {
        expHead: cs('.exp-head').breakAfter,
        expWhere: cs('.exp-where').breakAfter,
        mainH2: cs('.main h2').breakAfter,
        sideH2: cs('.side h2').breakAfter,
        li: cs('.exp-list li').breakInside,
        cert: cs('.cert-grid .ci').breakInside,
        footer: cs('.cv-footer').breakBefore,
      };
    });
    assert.deepEqual(s, {
      expHead: 'avoid', expWhere: 'avoid', mainH2: 'avoid', sideH2: 'avoid',
      li: 'avoid', cert: 'avoid', footer: 'avoid',
    });
  } finally { await ctx.close(); }
});

test('screen layout is not affected by the print rules', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    const s = await page.evaluate(() => ({
      header: getComputedStyle(document.querySelector('.cv-header')).padding,
      section: getComputedStyle(document.querySelector('.main section')).marginBottom,
      li: getComputedStyle(document.querySelector('.exp-list li')).breakInside,
    }));
    assert.deepEqual(s, { header: '32px 40px', section: '22px', li: 'auto' });
  } finally { await ctx.close(); }
});
