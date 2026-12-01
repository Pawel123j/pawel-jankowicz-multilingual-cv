// Employment and education dates must name the same months and years in
// every translation. Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { LANGS, launch, close, openPage, switchLang } = require('./helpers');

before(launch);
after(close);

// Month names per language, written out here independently of the page's I18N.
const MONTHS = {
  pl: ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'],
  en: ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  de: ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
};
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

// Turns a rendered date label into language-neutral tokens: "YYYY-MM" for a
// month + year, "YYYY" for a bare year. Words that are not dates are ignored.
function normalise(label, lang) {
  const out = [];
  const words = label.toLowerCase().split(/[\s–—-]+/).filter(w => w && w !== 'de');
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const m = MONTHS[lang].indexOf(w);
    const r = ROMAN.indexOf(w.toUpperCase());
    const month = m >= 0 ? m : r;
    if (month >= 0 && /^\d{4}$/.test(words[i + 1] || '')) {
      out.push(`${words[i + 1]}-${String(month + 1).padStart(2, '0')}`);
      i++;
    } else if (/^\d{4}$/.test(w)) {
      out.push(w);
    }
  }
  return out;
}

test('normaliser distinguishes a matching from a shifted date', () => {
  assert.deepEqual(normalise('grudzień 2023 – sierpień 2026', 'pl'), ['2023-12', '2026-08']);
  assert.deepEqual(normalise('diciembre de 2023 – agosto de 2026', 'es'), ['2023-12', '2026-08']);
  assert.notDeepEqual(normalise('December 2023 – July 2026', 'en'), ['2023-12', '2026-08']);
  assert.deepEqual(normalise('IX 2019', 'fr'), ['2019-09']);
  assert.deepEqual(normalise('present · 3rd sem', 'en'), []);
});

test('every .exp-when date resolves to the same months in all five languages', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    const seen = {};
    for (const lang of LANGS) {
      await switchLang(page, lang);
      const labels = await page.$$eval('.exp-when', els => els.map(e => e.textContent.trim()));
      seen[lang] = labels.map(l => normalise(l, lang));
      // Every label that contains a 4-digit year must yield at least one token,
      // so an untranslated or misspelt month cannot be skipped silently.
      labels.forEach((l, i) => {
        if (/\d{4}/.test(l)) assert.ok(seen[lang][i].length, `${lang}: unparsed date "${l}"`);
      });
    }
    for (const lang of LANGS) assert.deepEqual(seen[lang], seen.pl, `${lang} dates differ from pl`);
    // The Pekao role: December 2023 to August 2026.
    assert.deepEqual(seen.pl[0], ['2023-12', '2026-08']);
  } finally { await ctx.close(); }
});
