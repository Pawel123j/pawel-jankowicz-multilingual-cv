// Keyboard language switching: focus stays on the button that was activated,
// stays visible, and that button reports itself as the pressed one.
// Run with `npm test`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, close, openPage } = require('./helpers');

before(launch);
after(close);

async function focusState(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    return {
      focused: a.dataset.lang || a.tagName,
      visible: a.matches(':focus-visible'),
      htmlLang: document.documentElement.lang,
      pressed: Object.fromEntries([...document.querySelectorAll('.lang-bar button')]
        .map(b => [b.dataset.lang, b.getAttribute('aria-pressed')])),
    };
  });
}
const pressedOnly = lang => Object.fromEntries(['pl', 'en', 'fr', 'de', 'es']
  .map(l => [l, l === lang ? 'true' : 'false']));

test('Tab + Enter / Space switch language and keep focus on that button', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    await page.keyboard.press('Tab'); // PL, the first focusable element
    assert.deepEqual(await focusState(page),
      { focused: 'pl', visible: true, htmlLang: 'pl', pressed: pressedOnly('pl') }, 'initial');
    await page.keyboard.press('Tab'); // EN
    await page.keyboard.press('Enter');
    assert.deepEqual(await focusState(page),
      { focused: 'en', visible: true, htmlLang: 'en', pressed: pressedOnly('en') }, 'after Enter on EN');
    await page.keyboard.press('Tab'); // FR
    await page.keyboard.press('Space');
    assert.deepEqual(await focusState(page),
      { focused: 'fr', visible: true, htmlLang: 'fr', pressed: pressedOnly('fr') }, 'after Space on FR');
    await page.keyboard.press('Enter'); // boundary: activate the language already active
    assert.deepEqual(await focusState(page),
      { focused: 'fr', visible: true, htmlLang: 'fr', pressed: pressedOnly('fr') }, 'Enter on active FR');
  } finally { await ctx.close(); }
});

test('mouse clicks and the saved language set the same pressed state', async () => {
  const { ctx, page } = await openPage(1280);
  try {
    await page.click('.lang-bar button[data-lang="de"]');
    assert.deepEqual((await focusState(page)).pressed, pressedOnly('de'), 'after click on DE');
    await page.reload(); // restored from localStorage
    assert.deepEqual((await focusState(page)).pressed, pressedOnly('de'), 'after reload');
  } finally { await ctx.close(); }
});

test('initial markup marks PL as pressed before the script runs', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const buttons = [...html.matchAll(/<button data-lang="(\w+)"[^>]*>/g)]
    .map(m => [m[1], (m[0].match(/aria-pressed="(\w+)"/) || [])[1] || null]);
  assert.deepEqual(Object.fromEntries(buttons), pressedOnly('pl'));
});
