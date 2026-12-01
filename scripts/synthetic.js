// Builds a synthetic copy of the CV for demos and for sharing test output:
// every contact value, the name, the photo and the sensitive "Additional"
// lines are replaced with fictitious data. The real values are read from the
// source page at run time and are never printed.
//
//   npm run demo:synthetic                 # index.html -> .demo/index.html
//   node scripts/synthetic.js <src> <dir>  # any revision, e.g. the audit base
//
// Then: CV_PAGE=.demo/index.html npm test
const fs = require('node:fs');
const path = require('node:path');
const qr = require('./qr');

const ROOT = path.join(__dirname, '..');
const src = path.resolve(process.argv[2] || path.join(ROOT, 'index.html'));
const outDir = path.resolve(process.argv[3] || path.join(ROOT, '.demo'));

const FAKE = {
  name: 'Jan Przykładowy', initials: 'JP',
  email: 'kandydat@example.com', phone: '+48000000000', phoneShown: '+48 000 000 000',
  site: 'example.org', github: 'github.com/example-candidate', linkedin: 'www.linkedin.com/in/example-candidate/',
};

async function main() {
  let html = fs.readFileSync(src, 'utf8');
  const grab = (re, what) => {
    const m = html.match(re);
    const v = m && m.slice(1).find(g => g !== undefined);
    if (!v) throw new Error(`${what} not found in source page`);
    return v;
  };
  const real = {
    email: grab(/href="mailto:([^"]+)"/, 'e-mail link'),
    phone: grab(/href="tel:([^"]+)"/, 'phone link'),
    site: grab(/<a class="head-qr" href="https:\/\/([^"/]+)/, 'portfolio link'),
    githubUser: grab(/github\.com\/([A-Za-z0-9-]+)"/, 'GitHub link'),
    linkedin: grab(/(www\.linkedin\.com\/in\/[^"]+)"/, 'LinkedIn link'),
    name: grab(/<h1 class="head-name">([^<]+)<\/h1>|<div class="head-name">([^<]+)<\/div>/, 'name'),
  };
  const shownPhone = real.phone.replace(/^(\+\d{2})(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4');
  // Handle shown as link text, e.g. "name-surname" from ".../in/name-surname-1a2b3c/".
  const handle = decodeURIComponent(real.linkedin.split('/in/')[1]).replace(/-[0-9a-f]{6,}\/?$/, '').replace(/\/$/, '');
  const swaps = [
    [real.email, FAKE.email], [real.phone, FAKE.phone], [shownPhone, FAKE.phoneShown],
    [real.linkedin, FAKE.linkedin], [handle, 'example-candidate'],
    [real.site, FAKE.site], [`github.com/${real.githubUser}`, FAKE.github], [`@${real.githubUser}`, '@example-candidate'],
    [real.name, FAKE.name], ['>PJ<', `>${FAKE.initials}<`], ['src="pawel.png"', 'src="synthetic-photo-missing.png"'],
  ];
  for (const [from, to] of swaps) {
    if (!from) throw new Error(`empty value for replacement "${to}"`);
    html = html.split(from).join(to);
  }
  // Sensitive personal lines ("Additional" block): replace in markup and in every I18N dictionary.
  html = html.replace(/(data-i18n="ex[123]">)[^<]*/g, '$1Synthetic line');
  html = html.replace(/\bex([123]):"[^"]*"/g, 'ex$1:"Synthetic line $1"');

  const out = path.join(outDir, 'index.html');
  // Check before writing anything: no real value may survive (values are not printed).
  const lower = html.toLowerCase();
  const nameParts = real.name.toLowerCase().split(/\s+/).filter(w => w.length > 2).map((w, i) => [`name part ${i + 1}`, w]);
  const leaks = [...Object.entries({ ...real, shownPhone, handle }), ...nameParts]
    .filter(([, v]) => lower.includes(String(v).toLowerCase())).map(([k]) => k);
  if (leaks.length) throw new Error(`synthetic copy would still contain: ${leaks.join(', ')}; nothing written`);
  return qr.render(qr.portfolioUrl(src).replace(real.site, FAKE.site)).then(svg => {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(out, html);
    fs.writeFileSync(path.join(outDir, 'qr-portfolio.svg'), svg);
    console.log(`wrote ${path.relative(ROOT, out)} (synthetic contacts, name, photo and personal lines)`);
  });
}
main().catch(e => { console.error(e.message); process.exit(1); });
