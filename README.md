# Paweł Jankowicz — multilingual CV

A single static page (`index.html` + `pawel.png`) with a five-language switcher
(PL, EN, FR, DE, ES) and a print/PDF layout. There is no build step: open
`index.html` in a browser, or use **Print → Save as PDF** for an A4 copy.

## Tests

The tests drive the page in headless Chromium through its public UI (the
language bar) and block every non-local request, so they run offline.

```bash
npm install
npm test
```

Requirements: Node.js 18+ and a Chromium that Playwright can launch
(`npx playwright install chromium` if none is installed).

## Accessibility contract

Checked at two viewport widths — 1280 px (two-column layout) and 375 px
(single-column layout, `max-width: 760px`) — in all five languages:

- **Colour contrast** (`tests/contrast.test.js`): axe-core `color-contrast`
  reports no violations. Text on light backgrounds uses the `--violet-ink`,
  `--cyan-ink` and `--green-ink` tokens, which reach at least 4.5:1 (WCAG AA);
  `--violet`, `--cyan` and `--green` are kept for borders, dots and gradients only.
- **Heading outline** (`tests/headings.test.js`): exactly one `h1` (the
  candidate's name, never translated), followed only by `h2` section titles —
  four in the sidebar, five in the main column — with no skipped levels. Every
  `h2` has a `data-i18n` key present in the active language's `I18N` dictionary.
