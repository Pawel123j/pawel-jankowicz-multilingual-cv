#!/usr/bin/env bash
# Three-minute demo on synthetic data only: colour contrast before/after and
# the contact-data boundary (HTML vs offline PDF). Needs a git checkout with
# history (for the audit base a3256d3) and `npm ci` + a Playwright Chromium.
#   npm run demo
set -u
cd "$(dirname "$0")/.."
step(){ printf '\n[%3ss] %s\n' $(( $(date +%s) - T0 )) "$1"; }
T0=$(date +%s)
step "1. Synthetic copies: current page and audit base a3256d3"
npm run -s demo:synthetic
tmp=$(mktemp -d) && git show a3256d3:index.html > "$tmp/index.html" && node scripts/synthetic.js "$tmp/index.html" .demo-base && rm -rf "$tmp"
step "2. Base: contrast at 1280 and 375 px (expect 34 violations)"
CV_PAGE=.demo-base/index.html node --test tests/contrast.test.js 2>&1 | grep -E '^(ok|not ok)|contrast violations$' | head -4
step "3. Now: same check (expect 4 pass, 0 fail)"
CV_PAGE=.demo/index.html node --test tests/contrast.test.js 2>&1 | grep -E '^# (pass|fail)'
step "4. Boundary - contact data HTML vs offline PDF: base, then now"
CV_PAGE=.demo-base/index.html node --test tests/contacts.test.js 2>&1 | grep -E '^(ok|not ok)'
CV_PAGE=.demo/index.html node --test tests/contacts.test.js 2>&1 | grep -E '^# (pass|fail)'
step "done"
