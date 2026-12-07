// Shared Playwright harness for the index.html tests.
// Every non-file:// request (Google Fonts, QR image API)
// is aborted, so the page is tested offline with fallback fonts.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
// CV_PAGE points the tests at another copy of the page, e.g. the synthetic demo
// sample from `npm run demo:synthetic`; default is the real index.html.
const PAGE_FILE = path.resolve(ROOT, process.env.CV_PAGE || 'index.html');
const PAGE_URL = 'file://' + PAGE_FILE;
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const LANGS = ['pl', 'en', 'fr', 'de', 'es'];
const WIDTHS = [1280, 375]; // two-column desktop layout and single-column (<=760px) layout

// WCAG 2.x relative luminance / contrast ratio, computed independently of axe.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

let browser;
async function launch() { browser = await chromium.launch(); }
async function close() { await browser.close(); }

// Loads the page the way a visitor does: the public file, no private hooks.
// `query` is an optional search string such as '?lang=en' (a shared language link).
async function openPage(width, query = '') {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage();
  await page.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await page.goto(PAGE_URL + query);
  return { ctx, page };
}

// Switches language through the public UI (the language bar buttons).
async function switchLang(page, lang) {
  await page.click(`.lang-bar button[data-lang="${lang}"]`);
  require('node:assert/strict').equal(await page.evaluate(() => document.documentElement.lang), lang);
}

module.exports = { PAGE_FILE, PAGE_URL, AXE, LANGS, WIDTHS, contrast, launch, close, openPage, switchLang };
