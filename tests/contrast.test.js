// Colour contrast (WCAG 2.x AA, axe-core `color-contrast`) at both layout widths and in all five languages.
// Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { AXE, LANGS, WIDTHS, contrast, launch, close, openPage, switchLang } = require('./helpers');

before(launch);
after(close);

test('contract examples: text colour tokens reach WCAG AA 4.5:1', () => {
  // Example A (typical): date pill `.exp-when`, 11px text on --violet-soft.
  assert.ok(contrast('#7a5cff', '#f0ecff') < 4.5, 'old --violet must fail on --violet-soft');
  assert.ok(contrast('#5b3ee6', '#f0ecff') >= 4.5);
  // Example B (boundary): `.main h2`, 14px bold on white. 14px bold is not
  // "large text" (needs >= 18.66px bold), so 4.5:1 applies; old value is 4.37.
  assert.ok(contrast('#7a5cff', '#ffffff') < 4.5);
  assert.ok(contrast('#5b3ee6', '#ffffff') >= 4.5);
  // Remaining pill colours.
  assert.ok(contrast('#0e7490', '#e0f7fb') >= 4.5, '.tag.cyan');
  assert.ok(contrast('#15803d', '#dcfce7') >= 4.5, '.l-lvl.native / .qual-pill');
});

for (const width of WIDTHS) {
  test(`no color-contrast violations at ${width}px in any language`, async () => {
    const { ctx, page } = await openPage(width);
    try {
      for (const lang of LANGS) {
        await switchLang(page, lang);
        await page.addScriptTag({ content: AXE });
        const nodes = await page.evaluate(async () => {
          const r = await axe.run(document, { runOnly: ['color-contrast'] });
          return r.violations.flatMap(v => v.nodes.map(n => n.target.join(' ')));
        });
        assert.deepEqual(nodes, [], `${lang} @ ${width}px: ${nodes.length} contrast violations`);
      }
    } finally { await ctx.close(); }
  });
}

test('layout unchanged: section titles keep their visual style at both widths', async () => {
  for (const width of WIDTHS) {
    const { ctx, page } = await openPage(width);
    try {
      const s = await page.evaluate(() => {
        const cs = sel => getComputedStyle(document.querySelector(sel));
        return {
          side: cs('.side [data-i18n="sd_skills"]').fontSize,
          main: cs('.main [data-i18n="m_exp"]').fontSize,
          name: cs('.head-name').fontSize,
          cols: cs('.cv-body').gridTemplateColumns.split(' ').length,
        };
      });
      assert.deepEqual(s, { side: '11px', main: '14px', name: '38px', cols: width > 760 ? 2 : 1 });
    } finally { await ctx.close(); }
  }
});
