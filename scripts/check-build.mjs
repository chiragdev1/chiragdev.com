// Post-build guard: fails the build if a page breaks an SEO, accessibility or CSP rule.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
const NAME = 'Chirag Arora';

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

const decode = (s) =>
  s.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const attr = (html, re) => decode(html.match(re)?.[1] ?? '');

const errors = [];
const noindexed = new Set();
const pages = walk(DIST).filter((f) => f.endsWith('.html'));

for (const file of pages) {
  const rel = '/' + relative(DIST, file).replace(/index\.html$/, '');
  const html = readFileSync(file, 'utf8');
  const fail = (msg) => errors.push(`${rel}: ${msg}`);
  const is404 = rel === '/404.html';

  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
  const tLen = [...title].length;
  if (tLen < 50 || tLen > 60) fail(`title is ${tLen} chars (want 50–60): "${title}"`);
  if (!title.startsWith(NAME)) fail(`title should start with "${NAME}"`);

  const desc = attr(html, /<meta name="description" content="([^"]*)"/);
  const dLen = [...desc].length;
  if (dLen < 140 || dLen > 160) fail(`description is ${dLen} chars (want 140–160)`);

  const h1s = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1s !== 1) fail(`has ${h1s} <h1> elements (want exactly 1)`);

  const noindex = /<meta name="robots" content="noindex/.test(html);
  if (noindex) noindexed.add(rel);
  // a noindex page has no canonical on purpose; every indexable page needs one
  if (!noindex && !/<link rel="canonical" href="https:\/\/chiragdev\.com\/[^"]*"/.test(html)) fail('missing canonical URL');
  if (!html.includes('property="og:image"')) fail('missing og:image');
  if (!html.includes('class="skip-link"') || !html.includes('<main')) fail('missing skip link or <main>');

  // Strict CSP: no executable inline script, no inline styles, no inline event handlers.
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    const [, attrs, body] = m;
    if (attrs.includes('application/ld+json')) {
      try {
        JSON.parse(body);
      } catch {
        fail('invalid JSON-LD');
      }
    } else if (!/\bsrc=/.test(attrs) || body.trim()) fail('inline <script> (breaks script-src CSP)');
  }
  if (/<style[\s>]/.test(html)) fail('inline <style> (breaks style-src CSP)');
  if (/\sstyle="/.test(html)) fail('style="" attribute (breaks style-src CSP)');
  if (/\son[a-z]+="/.test(html)) fail('inline event handler attribute');

  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\bwidth=/.test(m[0]) || !/\bheight=/.test(m[0])) fail(`<img> without width/height: ${m[0].slice(0, 80)}`);
  }

  // Internal links and assets must exist in the build.
  for (const m of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
    const url = m[1];
    if (url.startsWith('//')) continue;
    const target = join(DIST, url);
    const ok = existsSync(target) && (statSync(target).isFile() || existsSync(join(target, 'index.html')));
    if (!ok) fail(`broken internal link ${url}`);
  }
}

if (!pages.some((p) => p.endsWith('404.html'))) errors.push('no 404.html in build');
// the design lab (src/pages/lab/) is dev only: its getStaticPaths returns nothing in production
if (existsSync(join(DIST, 'lab'))) errors.push('design lab page in build (/lab/ is dev only)');
for (const f of ['robots.txt', 'sitemap.xml', 'og.png', 'favicon.svg', 'site.webmanifest', 'llms.txt', '.well-known/security.txt']) {
  if (!existsSync(join(DIST, f))) errors.push(`missing /${f}`);
}

// the sitemap lists only pages that exist and may be indexed
if (existsSync(join(DIST, 'sitemap.xml'))) {
  for (const m of readFileSync(join(DIST, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/chiragdev\.com(\/[^<]*)<\/loc>/g)) {
    const path = m[1];
    if (!existsSync(join(DIST, path, 'index.html'))) errors.push(`sitemap lists ${path}, which isn't built`);
    if (noindexed.has(path)) errors.push(`sitemap lists ${path}, which is noindex`);
  }
}
// the ai-training opt-out (11 Nov 2026) stays: every training crawler must be in a group that disallows everything
if (existsSync(join(DIST, 'robots.txt'))) {
  const groups = readFileSync(join(DIST, 'robots.txt'), 'utf8').split(/\n\s*\n/);
  for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'meta-externalagent', 'CCBot']) {
    const group = groups.find((g) => new RegExp(`^User-agent: ${bot}$`, 'mi').test(g));
    if (!group || !/^Disallow: \/\s*$/m.test(group)) errors.push(`robots.txt must disallow the AI-training crawler ${bot}`);
  }
}
// security.txt must not be expired (RFC 9116)
if (existsSync(join(DIST, '.well-known/security.txt'))) {
  const exp = readFileSync(join(DIST, '.well-known/security.txt'), 'utf8').match(/^Expires: (.+)$/m)?.[1];
  if (!exp || new Date(exp) <= new Date()) errors.push('security.txt has no future Expires date');
}

if (errors.length) {
  console.error(`\n✗ Build check failed (${errors.length}):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`✓ Build check passed for ${pages.length} pages`);
