// repo-wide rules no compiler checks: secrets, the private-email rule, the deploy hardening in CLAUDE.md, and files
// that must change together. run by scripts/check-pr.mjs (or `npm run check:repo`). exits 1 on any failure; warnings
// don't fail. ported from ckauth's scripts/check-repo.js on 11 nov 2026 and cut down to what a static site needs.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const failures = [];
const warnings = [];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
const read = (file) => readFileSync(file, 'utf8');

// every file git would commit: tracked, plus untracked files that aren't ignored (before the first commit, that's all)
const files = [...new Set([...git('ls-files'), ...git('ls-files', '--others', '--exclude-standard')])];

// what this branch changed. compared with origin/main when it exists: a local main nobody pulled lags behind.
// before the first commit there is no base, so everything counts as changed
const changed = (() => {
  const has = (ref) => {
    try {
      git('rev-parse', '--verify', '--quiet', ref);
      return true;
    } catch {
      return false;
    }
  };
  if (!has('HEAD')) return new Set(files);
  const base = git('merge-base', 'HEAD', has('origin/main') ? 'origin/main' : 'main')[0];
  return new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')]);
})();
const changedUnder = (prefix) => [...changed].some((file) => file.startsWith(prefix));

// binary files and lockfiles hold nothing a person wrote
const text = files.filter((f) => !/\.(png|jpe?g|webp|avif|ico|woff2?|pdf)$|package-lock\.json$/.test(f));

// 1. secrets: the shapes of keys this project could plausibly touch (vps, ci, a future cdn)
const secretPatterns = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{8,}/, 'Resend API key'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, 'JWT'],
  [/\b(CLOUDFLARE|CF)_API_TOKEN\s*=\s*\S{20,}/, 'Cloudflare API token'],
];
for (const file of text) {
  read(file)
    .split('\n')
    .forEach((line, i) => {
      for (const [pattern, name] of secretPatterns) {
        if (pattern.test(line)) failures.push(`${file}:${i + 1}: possible ${name}`);
      }
    });
}

// 2. local-only files never get committed (CLAUDE.local.md is in .git/info/exclude; a slip would publish it)
for (const file of files) {
  if (/(^|\/)CLAUDE\.local\.md$|(^|\/)\.env($|\.)|^\.tweets\//.test(file)) failures.push(`${file} must stay local, never committed`);
}

// 3. the only email address in the repo is the public one in src/data/site.ts. an allow-list, not a block-list:
// the private address must never be written down here, not even to block it
const publicEmail = read('src/data/site.ts').match(/email: '([^']+)'/)?.[1];
if (!publicEmail) failures.push("src/data/site.ts: couldn't find site.email");
const allowedEmails = new Set([publicEmail, 'noreply@anthropic.com']);
for (const file of text) {
  for (const [address] of read(file).matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[a-z]{2,}/g)) {
    // `name@version` in a script url (react@18.3.1) isn't an email
    if (!allowedEmails.has(address) && !/@\d/.test(address)) failures.push(`${file}: email address ${address} (only site.email may appear)`);
  }
}

// 4. one package manager: the site uses npm (ckauth uses pnpm; a second lockfile means two dependency trees)
for (const lock of ['pnpm-lock.yaml', 'yarn.lock', 'bun.lockb']) {
  if (files.includes(lock)) failures.push(`${lock} is committed; this repo uses npm (package-lock.json)`);
}

// 5. deploy hardening (CLAUDE.md → Production). each line here guards a decision, so loosening one is a failure
const edge = read('deploy/chiragdev.caddy');
const csp = edge.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? '';
if (!csp) failures.push('deploy/chiragdev.caddy: no Content-Security-Policy');
for (const weak of ["'unsafe-inline'", "'unsafe-eval'", 'data:', '*']) {
  if (csp.split(/[\s;]+/).includes(weak)) failures.push(`deploy/chiragdev.caddy: the CSP allows ${weak}`);
}
if (!csp.includes("require-trusted-types-for 'script'")) failures.push('deploy/chiragdev.caddy: the CSP lost Trusted Types');
// includeSubDomains would force https on every *.chiragdev.com for a year; it waits until every subdomain is https-only
if (/Strict-Transport-Security "[^"]*includeSubDomains/i.test(edge)) failures.push('deploy/chiragdev.caddy: HSTS has includeSubDomains (deferred, see CLAUDE.md)');

const compose = read('deploy/compose.yml');
for (const [pattern, rule] of [
  [/^\s*read_only: true/m, 'read_only: true'],
  [/cap_drop: \[ALL\]/, 'cap_drop: [ALL]'],
  [/no-new-privileges:true/, 'no-new-privileges'],
  [/^\s*user: "\d+:\d+"/m, 'a non-root user'],
  [/memory: \d+M/, 'a memory limit'],
]) {
  if (!pattern.test(compose)) failures.push(`deploy/compose.yml: lost ${rule}`);
}
// cap_add exists only so the caddy binary can start (deploy/compose.yml explains); any other capability is a loosening
for (const [, caps] of compose.matchAll(/cap_add:\s*\[([^\]]*)\]/g)) {
  const extra = caps.split(',').map((c) => c.trim()).filter((c) => c && c !== 'NET_BIND_SERVICE');
  if (extra.length) failures.push(`deploy/compose.yml: cap_add has ${extra.join(', ')} (only NET_BIND_SERVICE is allowed)`);
}
if (/cap_add:\s*$/m.test(compose)) failures.push('deploy/compose.yml: cap_add as a block list; write it as [NET_BIND_SERVICE] so the check can read it');
// the edge caddy reaches the container over the `edge` network; a published port would bypass its headers
if (/^\s*ports:/m.test(compose)) failures.push('deploy/compose.yml publishes a port (the edge proxy must be the only way in)');

// 6. stale names: the ckauth repo was renamed (github redirects, but links should say what's true)
for (const file of text.filter((f) => f.startsWith('src/') || f.startsWith('public/'))) {
  if (/github\.com\/chiragdev1\/Authentication\b/.test(read(file))) failures.push(`${file}: links the old repo name; it's chiragdev1/ckauth`);
}

// 7. files that change together: when the first changes and the second doesn't, warn (it may be fine, so not a failure)
// each entry: [path or prefix that changed, path that should change with it, why]
// kept short on purpose: a warning that fires on every change gets ignored, so `src/` → DEVLOG.md isn't here (/ship-pr writes it)
const couplings = [
  // the logo is drawn twice: on the page, and into the favicons and og.png. both ways, since either can drift
  ['src/components/Logo.astro', 'scripts/generate-assets.mjs', "the logo's shape lives in both; change them together, then npm run assets"],
  ['scripts/generate-assets.mjs', 'src/components/Logo.astro', "the logo's shape lives in both; change them together, then npm run assets"],
  // og.png and the social banners print the headline, so a new one leaves every link preview saying the old one
  ['src/data/site.ts', 'public/og.png', 'if the headline changed, run npm run assets (og.png and the banners print it)'],
  // the steps that touch the shared edge proxy are written down there, and a wrong step takes down every site on the vps
  ['deploy/', 'docs/DEPLOYMENT.md', 'the deploy setup changed; do the steps in docs/DEPLOYMENT.md still match it?'],
  // check-csp runs each script's code paths under the real csp; a new path it doesn't click isn't tested
  ['public/js/', 'scripts/check-csp.mjs', 'a script changed; does check-csp.mjs still exercise its new code paths?'],
];
for (const [when, then, why] of couplings) {
  if (changedUnder(when) && !changedUnder(then)) warnings.push(`${when} changed but ${then} didn't: ${why}`);
}

for (const w of warnings) console.log(`! ${w}`);
if (failures.length) {
  console.error(`\n✗ Repo check failed (${failures.length}):\n  ` + failures.join('\n  '));
  process.exit(1);
}
console.log(`✓ Repo check passed (${files.length} files${warnings.length ? `, ${warnings.length} warning(s)` : ''})`);
