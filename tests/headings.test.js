// Heading outline: one h1, no skipped levels, every section heading translated, in all five languages.
// Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { LANGS, WIDTHS, launch, close, openPage, switchLang } = require('./helpers');

before(launch);
after(close);

for (const width of WIDTHS) {
  test(`heading hierarchy at ${width}px in every language`, async () => {
    const { ctx, page } = await openPage(width);
    try {
      for (const lang of LANGS) {
        await switchLang(page, lang);
        const hs = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
          .map(h => ({ level: +h.tagName[1], text: h.textContent.trim(), key: h.dataset.i18n || null })));
        const dict = await page.evaluate(l => {
          // I18N is a top-level const in the page script, reachable by name.
          // eslint-disable-next-line no-undef
          return I18N[l];
        }, lang);
        const where = `${lang} @ ${width}px`;
        assert.equal(hs.filter(h => h.level === 1).length, 1, `${where}: exactly one h1`);
        assert.equal(hs[0].level, 1, `${where}: first heading is h1`);
        const name = await page.evaluate(() => document.title.split(' — ')[0]);
        assert.equal(hs[0].text, name, `${where}: h1 is the candidate name from <title>`);
        for (let i = 1; i < hs.length; i++) {
          assert.ok(hs[i].level <= hs[i - 1].level + 1,
            `${where}: level skip ${hs[i - 1].level} -> ${hs[i].level} before "${hs[i].text}"`);
        }
        for (const h of hs.slice(1)) {
          assert.ok(h.text.length > 0, `${where}: empty heading`);
          assert.ok(h.key && dict[h.key] !== undefined, `${where}: heading "${h.text}" has no ${lang} translation`);
        }
        assert.deepEqual(hs.map(h => h.level), [1, 2, 2, 2, 2, 2, 2, 2, 2, 2], `${where}: outline`);
      }
    } finally { await ctx.close(); }
  });
}
