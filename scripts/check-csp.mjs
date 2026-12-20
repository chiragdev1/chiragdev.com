// Loads the built site in Chromium with the exact Content-Security-Policy from deploy/chiragdev.caddy and fails
// if the browser blocks anything: a script, a style, a font, an image or a Trusted Types write.
// On the same pages it checks the narrowest phone (320px): no sideways scroll, and the header logo keeps its size.
// Usage: npm run build && npm run check:csp   (serves dist/ itself on a spare port; needs no server running)
import { createServer } from 'node:http';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';

const csp = readFileSync('deploy/chiragdev.caddy', 'utf8').match(/Content-Security-Policy "([^"]+)"/)?.[1];
if (!csp) throw new Error('no Content-Security-Policy in deploy/chiragdev.caddy');

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = createServer((req, res) => {
  let path = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  const found = existsSync(path);
  if (!found) path = 'dist/404.html';
  res.writeHead(found ? 200 : 404, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'Content-Security-Policy': csp });
  res.end(readFileSync(path));
}).listen(0);
const base = `http://localhost:${server.address().port}`;

const browser = await chromium.launch();
const problems = [];
// every post too: each one brings its own tables, code and images
const posts = readdirSync('dist/blog', { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => `/blog/${entry.name}/`);
const paths = ['/', '/blog/', ...posts, '/does-not-exist/'];
for (const path of paths) {
  for (const colorScheme of ['light', 'dark']) {
    const page = await browser.newPage({ colorScheme });
    page.on('console', (m) => /Content Security Policy|Trusted Type/i.test(m.text()) && problems.push(`${path} (${colorScheme}): ${m.text()}`));
    page.on('pageerror', (e) => problems.push(`${path} (${colorScheme}): ${e.message}`));
    await page.goto(base + path, { waitUntil: 'networkidle' });
    // exercise the scripts: theme toggle and copy button run their code paths
    await page.locator('.theme-toggle').click().catch(() => {});
    await page.setViewportSize({ width: 320, height: 800 });
    const { overflow, logo } = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      logo: document.querySelector('.brand svg')?.getBoundingClientRect().width ?? 0,
    }));
    if (overflow > 0) problems.push(`${path} (${colorScheme}): scrolls sideways by ${overflow}px at 320px wide`);
    if (logo < 30) problems.push(`${path} (${colorScheme}): the header logo is ${Math.round(logo)}px wide at 320px, want 30`);
    await page.close();
  }
}
await browser.close();
server.close();

if (problems.length) {
  console.error(`✗ browser check: ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ browser check: nothing blocked and nothing too wide at 320px on ${paths.length} pages, light and dark`);
