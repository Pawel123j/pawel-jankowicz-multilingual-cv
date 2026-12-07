// Shareable language links: index.html?lang=<code>. A supported code wins over
// the language saved by an earlier visit; a missing or unsupported value keeps
// the old behaviour (saved choice, else PL). Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { LANGS, launch, close, openPage, switchLang } = require('./helpers');

before(launch);
after(close);

// Observable state, read only from the DOM, the address and storage.
async function state(page) {
  return page.evaluate(() => {
    const el = document.querySelector('[data-i18n="m_exp"]');
    // eslint-disable-next-line no-undef
    const contentLang = Object.keys(I18N).find(l => I18N[l].m_exp === el.innerHTML) || null;
    return {
      htmlLang: document.documentElement.lang,
      contentLang,
      active: [...document.querySelectorAll('.lang-bar button.active')].map(b => b.dataset.lang),
      pressed: [...document.querySelectorAll('.lang-bar button[aria-pressed="true"]')].map(b => b.dataset.lang),
      urlLang: new URLSearchParams(location.search).get('lang'),
      stored: localStorage.getItem('pj_cv_lang'),
    };
  });
}

// Opens `query` in a browser profile that already has `saved` stored (null: nothing
// stored), the way a returning visitor opens a link someone sent them.
async function openLink(query, saved) {
  const { ctx, page } = await openPage(1280);
  await page.evaluate(v => (v === null ? localStorage.clear() : localStorage.setItem('pj_cv_lang', v)), saved);
  await page.goto(page.url().split('?')[0] + query);
  return { ctx, page };
}

const other = lang => LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
const view = (lang, urlLang, stored) => ({ htmlLang: lang, contentLang: lang, active: [lang], pressed: [lang], urlLang, stored });

for (const lang of LANGS) {
  test(`?lang=${lang} wins over a different saved choice and survives a reload`, async () => {
    const saved = other(lang);
    const { ctx, page } = await openLink(`?lang=${lang}`, saved);
    try {
      assert.deepEqual(await state(page), view(lang, lang, saved), 'opened from the link; own preference untouched');
      await page.reload();
      assert.deepEqual(await state(page), view(lang, lang, saved), 'after reload');
    } finally { await ctx.close(); }
  });
}

test('?lang= on a first visit (nothing saved) selects that language', async () => {
  const { ctx, page } = await openLink('?lang=de', null);
  try {
    assert.deepEqual(await state(page), view('de', 'de', null));
  } finally { await ctx.close(); }
});

// Unsupported or empty values: same result as opening the page without the parameter.
for (const bad of ['it', 'EN', '', 'toString', '%20en']) {
  const query = `?lang=${bad}`;
  test(`${JSON.stringify(query)} falls back to the saved choice, then to pl`, async () => {
    const expectUrl = new URLSearchParams(query).get('lang');
    let { ctx, page } = await openLink(query, 'fr');
    try {
      assert.deepEqual(await state(page), view('fr', expectUrl, 'fr'), 'saved fr is used');
    } finally { await ctx.close(); }
    ({ ctx, page } = await openLink(query, null));
    try {
      assert.deepEqual(await state(page), view('pl', expectUrl, 'pl'), 'nothing saved: pl');
    } finally { await ctx.close(); }
  });
}

test('without the parameter the saved choice is used, as before', async () => {
  const { ctx, page } = await openLink('', 'es');
  try {
    assert.deepEqual(await state(page), view('es', null, 'es'));
  } finally { await ctx.close(); }
});

test('manual switch on a ?lang= link updates the link, the saved choice and survives a reload', async () => {
  const { ctx, page } = await openLink('?lang=en', 'pl');
  try {
    for (const lang of ['de', 'fr', 'es', 'pl', 'en']) {
      await switchLang(page, lang);
      assert.deepEqual(await state(page), view(lang, lang, lang), `after clicking ${lang}`);
    }
    await switchLang(page, 'fr');
    await page.reload();
    assert.deepEqual(await state(page), view('fr', 'fr', 'fr'), 'reload keeps the manual choice');
  } finally { await ctx.close(); }
});

test('manual switch without the parameter does not add one to the address', async () => {
  const { ctx, page } = await openLink('', null);
  try {
    await switchLang(page, 'de');
    assert.deepEqual(await state(page), view('de', null, 'de'));
    await page.reload();
    assert.deepEqual(await state(page), view('de', null, 'de'), 'after reload');
  } finally { await ctx.close(); }
});

// Letters and digits only, upper case: headings print with text-transform:uppercase
// and letter-spacing, and PDF text runs may split words.
const letters = s => s.normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '').toUpperCase();

// Text of a printed PDF (pdf.js, content-stream order), as letters().
async function pdfLetters(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), disableFontFace: true, isEvalSupported: false }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    for (const it of (await (await doc.getPage(i)).getTextContent()).items) text += it.str;
  }
  const pages = doc.numPages;
  await doc.destroy();
  return { pages, text: letters(text) };
}

test('a ?lang= link prints the linked language on two A4 pages', async () => {
  const result = {};
  for (const lang of LANGS) {
    const { ctx, page } = await openLink(`?lang=${lang}`, other(lang));
    try {
      // eslint-disable-next-line no-undef
      const titles = await page.evaluate(() => Object.fromEntries(Object.keys(I18N).map(l => [l, I18N[l].m_exp])));
      const { pages, text } = await pdfLetters(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
      result[lang] = { pages, headings: LANGS.filter(l => text.includes(letters(titles[l]))) };
    } finally { await ctx.close(); }
  }
  assert.deepEqual(result, Object.fromEntries(LANGS.map(l => [l, { pages: 2, headings: [l] }])));
});
