# Paweł Jankowicz — multilingual CV

A single static page (`index.html`, `pawel.png`, `qr-portfolio.svg`) with a five-language switcher
(PL, EN, FR, DE, ES) and a print/PDF layout. There is no build step: open
`index.html` in a browser, or use **Print → Save as PDF** for an A4 copy.

## Shareable language links

Add `?lang=` to the address to open the CV in a given language, e.g.
`index.html?lang=en` (codes: `pl`, `en`, `fr`, `de`, `es`, lower case).

- A supported code wins over the language saved by an earlier visit. Opening
  such a link does not overwrite the visitor's own saved choice.
- A missing, empty or unsupported value (`?lang=it`, `?lang=EN`) is ignored:
  the page uses the saved choice, else Polish, exactly as without the parameter.
- Clicking a language button on a `?lang=` page saves that choice and updates
  the parameter in the address bar, so a reload or a copied link shows the
  language now on screen. Without the parameter the address is left unchanged.
- Print → Save as PDF prints the language on screen, so a `?lang=` link gives
  that language's two-page A4 PDF.

## Tests

The tests drive the page in headless Chromium through its public UI (the
language bar) and block every non-local request, web fonts included, so they
run offline with fallback fonts.

Requirements: Node.js 20 or newer (required by Playwright 1.63 and pdf.js 4.10;
see `engines` in `package.json`) and npm. No other system tools or services.

From a clean checkout:

```bash
npm ci
npx playwright install chromium
npm test
```

- `npm ci` installs the pinned dev dependencies from `package-lock.json`.
- `npx playwright install chromium` downloads the matching Chromium (about
  115 MiB, once per machine). Skip it if Playwright already has a browser;
  on a bare Linux host use `npx playwright install --with-deps chromium`.
- `npm test` runs every `tests/*.test.js` file and exits with 0 when all pass.

To check one path first, e.g. colour contrast at both widths:

```bash
node --test tests/contrast.test.js
```

Expected summary: `# pass 4` and `# fail 0` (exit code 0).

## Demos and shared test output: use the synthetic copy

The page is a public personal document. For a demo, a screen recording or a
test log you share, run the tests against a synthetic copy instead:

```bash
npm run demo:synthetic
```

```bash
CV_PAGE=.demo/index.html npm test
```

`scripts/synthetic.js` writes `.demo/index.html` and its QR code (git-ignored).
It replaces the e-mail, phone, portfolio, GitHub and LinkedIn values, the name,
the photo and the three "Additional" lines with fictitious data. It exits with
an error if any real value is left; it never prints the values. It also takes a
source and an output directory, e.g. for an older revision:
`node scripts/synthetic.js <page.html> <dir>`.

`npm run demo` runs the three-minute demo on synthetic copies only. It shows
colour contrast at the audit base `a3256d3` (34 violations at 1280 and 375 px)
and now (0), then the contact-data check (HTML vs offline PDF) at both
revisions.

What the tests read and write:

- **Read:** only the page under test and its local assets. Every
  non-`file://` request is aborted.
- **Write:** nothing. PDFs are generated in memory; `npm run qr` writes only
  `qr-portfolio.svg`.
- **Failure messages:** they never contain contact values; link targets are
  shown as scheme plus a short hash, e.g. `mailto:#1a2b3c4d`.
- **Credentials:** none are needed. The only network access is the one-time
  `npx playwright install`.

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
- **Document language** (`tests/lang.test.js`): after every click on the
  language bar and after a reload, `<html lang>` equals the code of the
  language the content is rendered in, and exactly that button is active.
  The choice is saved in `localStorage` (`pj_cv_lang`); a saved value that is
  not one of `pl`, `en`, `fr`, `de`, `es` (codes are case-sensitive) falls back
  to `pl` for the content, `<html lang>`, the active button and the stored value.
- **Dates across translations** (`tests/dates.test.js`): every `.exp-when`
  label resolves to the same months and years (e.g. Pekao `2023-12 → 2026-08`)
  in all five languages; month names are parsed with a table kept in the test,
  independent of the page's `I18N`.
- **A4 print** (`tests/print.test.js`): **Print → Save as PDF** (A4, margins
  none, backgrounds on) gives exactly two pages in every language, with the
  footer on page 2; print-only rules keep each entry title with its first
  bullet and never split a bullet, certificate, skill or language row. The
  screen layout is unaffected. Headroom is small: the German view, the tallest,
  takes about two more one-line bullets before a third page appears.
- **Position order in PDF text** (`tests/pdf-text.test.js`): text read back
  from the printed PDF with pdf.js (content-stream order, as copy-paste and
  `pdftotext -raw` give it) lists the positions newest first, each as role →
  date → company with nothing in between. Poppler's layout mode
  (`pdftotext` without `-raw`) is a column-guessing heuristic and is not part
  of the contract: on page 2 it mixes sidebar skill chips into the Linkart entry.
- **Shareable language links** (`tests/url-lang.test.js`): for each of the
  five codes, `?lang=` overrides a different saved language (content,
  `<html lang>`, active button, `aria-pressed`) before and after a reload,
  without changing the stored value; unsupported values (`it`, `EN`, empty,
  `toString`, ` en`) behave like no parameter; a manual switch on a `?lang=`
  page updates both the stored value and the address and survives a reload;
  a `?lang=` page prints that language's section titles on two A4 pages.
- **Keyboard focus on language change** (`tests/focus.test.js`): the language
  buttons are reachable with Tab and activated with Enter or Space; focus stays
  on the activated button and stays visible, and every button carries
  `aria-pressed` (`true` only for the active language), from the initial markup
  on and after clicks, keys or a restored saved choice.
- **Contact data in HTML and PDF** (`tests/contacts.test.js`): a PDF printed
  offline has the same link targets as the page (portfolio, e-mail, phone,
  GitHub, LinkedIn) and every contact-bar entry as text, in all five
  languages. The header QR code is the local file `qr-portfolio.svg`, so it
  prints offline and no third-party service is called; the only external
  requests are the Google Fonts. After changing the `a.head-qr` link, run
  `npm run qr` to regenerate the QR code (the test fails while it is stale).
