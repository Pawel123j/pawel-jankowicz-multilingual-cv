// <html lang> must name the language the visible content is rendered in,
// after a click on the language bar and after restoring the saved choice.
// Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { LANGS, launch, close, openPage, switchLang } = require('./helpers');

before(launch);
after(close);

// Observable state, read only from the DOM and the page's translation table.
async function state(page) {
  return page.evaluate(() => {
    const el = document.querySelector('[data-i18n="m_exp"]');
    // I18N is a top-level const in the page script, reachable by name.
    // eslint-disable-next-line no-undef
    const contentLang = Object.keys(I18N).find(l => I18N[l].m_exp === el.innerHTML) || null;
    return {
      htmlLang: document.documentElement.lang,
      contentLang,
      active: [...document.querySelectorAll('.lang-bar button.active')].map(b => b.dataset.lang),
    };
  });
}

// Opens the page with a value already in localStorage, as left by a previous
// visit (or by an older/newer version of the page).
async function openWithSaved(saved) {
  const { ctx, page } = await openPage(1280);
  await page.evaluate(v => localStorage.setItem('pj_cv_lang', v), saved);
  await page.reload();
  return { ctx, page };
}

test('html lang follows every switch on the language bar', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    assert.deepEqual(await state(page), { htmlLang: 'pl', contentLang: 'pl', active: ['pl'] }, 'first visit');
    // en -> de -> pl -> es -> fr: each switch must replace the previous language.
    for (const lang of ['en', 'de', 'pl', 'es', 'fr']) {
      await switchLang(page, lang);
      assert.deepEqual(await state(page), { htmlLang: lang, contentLang: lang, active: [lang] }, `after ${lang}`);
    }
  } finally { await ctx.close(); }
});

for (const saved of LANGS) {
  test(`saved supported language "${saved}" is restored on reload`, async () => {
    const { ctx, page } = await openWithSaved(saved);
    try {
      assert.deepEqual(await state(page), { htmlLang: saved, contentLang: saved, active: [saved] });
    } finally { await ctx.close(); }
  });
}

for (const saved of ['it', 'EN', '', 'toString']) {
  test(`saved unsupported value ${JSON.stringify(saved)} falls back to pl, html lang included`, async () => {
    const { ctx, page } = await openWithSaved(saved);
    try {
      assert.deepEqual(await state(page), { htmlLang: 'pl', contentLang: 'pl', active: ['pl'] });
      assert.equal(await page.evaluate(() => localStorage.getItem('pj_cv_lang')), 'pl', 'stored value is normalised');
    } finally { await ctx.close(); }
  });
}
