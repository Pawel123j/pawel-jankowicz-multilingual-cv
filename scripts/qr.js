// Regenerates qr-portfolio.svg from the href of the header QR link in
// index.html, so the QR code is a local file (no third-party request, works in
// an offline PDF). Run with `npm run qr` after changing that href.
const fs = require('node:fs');
const path = require('node:path');
const QRCode = require('qrcode');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'qr-portfolio.svg');
const OPTIONS = { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#000000', light: '#ffffff' } };

function portfolioUrl(pageFile = path.join(ROOT, 'index.html')) {
  const html = fs.readFileSync(pageFile, 'utf8');
  const m = html.match(/<a class="head-qr" href="([^"]+)"/);
  if (!m) throw new Error('header QR link (a.head-qr) not found in index.html');
  return m[1];
}

async function render(url = portfolioUrl()) {
  return QRCode.toString(url, OPTIONS);
}

if (require.main === module) {
  render().then(svg => { fs.writeFileSync(OUT, svg); console.log(`wrote ${path.relative(ROOT, OUT)} for ${portfolioUrl()}`); });
}

module.exports = { render, portfolioUrl, OUT };
