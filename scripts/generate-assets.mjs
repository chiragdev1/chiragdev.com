// Generates every brand image: favicons and app icons, avatar.png and og.png into public/, and the social
// headers into brand/social/. Run `npm run assets` after changing the mark, the colours or the headline.
// Outputs are committed.
//
// Rendered in headless Chromium (playwright-core, pinned to the version whose browser is already cached)
// with the site's own fonts embedded, so text looks the same on every machine. sharp/librsvg couldn't
// load Inter and silently fell back to another font.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { site, hero } from '../src/data/site.ts';
import { getCalendar } from '../src/lib/github.ts';

// ---------- the mark: "Point", a C and an ember point where the line is heading (picked 11 Nov 2026) ----------
// 32-unit grid. Never stretch, outline or recolour it beyond these tokens.
const C = 'M19.8 10.7A7.5 7.5 0 1 0 19.8 21.3';
const mark = (fg, point) =>
  `<path d="${C}" fill="none" stroke="${fg}" stroke-width="3.6" stroke-linecap="round"/>` +
  `<circle cx="23" cy="16" r="2.5" fill="${point}"/>`;

// night-draft tokens (src/styles/global.css). The ember point is the bright one in every case:
// on a dark tile, day-ember (#b03f0e) is under 3:1 contrast, below WCAG's minimum for graphics.
const T = {
  ink: '#1d1712', // day text: the tile on light pages
  tile: '#10162a', // night surface: the tile everywhere else
  sky: '#090d18', // night background
  cream: '#f6f0e4', // day background: the C on the day tile
  text: '#ecebf4', // night text: the C on the night tile
  muted: '#a7adc2',
  ember: '#ff9a5a',
  line: '#262f4c',
};

// favicon.svg follows the browser's theme: an ink tile in light mode, a navy tile with a hairline in dark mode
writeFileSync(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<style>.t{fill:${T.ink}}.c{stroke:${T.cream}}@media (prefers-color-scheme:dark){.t{fill:${T.tile};stroke:#3a4466}.c{stroke:${T.text}}}</style>
<rect class="t" x=".5" y=".5" width="31" height="31" rx="7"/>
<path class="c" d="${C}" fill="none" stroke-width="3.6" stroke-linecap="round"/>
<circle cx="23" cy="16" r="2.5" fill="${T.ember}"/>
</svg>
`,
);

// ---------- rendering ----------
const font = (file) => `data:font/woff2;base64,${readFileSync(`public/fonts/${file}`).toString('base64')}`;
const FONTS = `@font-face{font-family:Inter;src:url(${font('inter-latin-wght.woff2')});font-weight:100 900}
@font-face{font-family:JBM;src:url(${font('jetbrains-mono-latin-wght.woff2')});font-weight:100 800}`;

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function render(out, width, height, body, { transparent = false } = {}) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${FONTS}
    *{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:${transparent ? 'transparent' : T.sky}}
    body{font-family:Inter;color:${T.text};-webkit-font-smoothing:antialiased}</style>${body}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out, omitBackground: transparent, type: 'png' });
}

const svg = (size, inner) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32" style="display:block">${inner}</svg>`;
// rounded tile with transparent corners: tabs, PWA "any" icons
const tile = (size) => svg(size, `<rect width="32" height="32" rx="7" fill="${T.tile}"/>${mark(T.text, T.ember)}`);
// full-bleed square, mark scaled into the middle: iOS and Android cut their own shape, so the mark must sit
// inside the centre safe zone (80% circle for maskable icons)
const bleed = (size, scale) =>
  svg(size, `<rect width="32" height="32" fill="${T.tile}"/><g transform="translate(${16 - 16 * scale} ${16 - 16 * scale}) scale(${scale})">${mark(T.text, T.ember)}</g>`);

await render('public/favicon-32.png', 32, 32, tile(32), { transparent: true });
await render('public/icon-192.png', 192, 192, tile(192), { transparent: true });
await render('public/icon-512.png', 512, 512, tile(512), { transparent: true });
await render('public/apple-touch-icon.png', 180, 180, bleed(180, 0.8));
await render('public/icon-maskable-512.png', 512, 512, bleed(512, 0.66));
// avatar: Person.image in the JSON-LD, and a profile picture; social sites crop it to a circle
await render('public/avatar.png', 512, 512, bleed(512, 0.62));

// ---------- backdrops: the site's night sky ----------
// deterministic stars (a seeded generator), so re-running the script doesn't change the images for no reason
function stars(width, height, count, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let out = '';
  for (let i = 0; i < count; i++) {
    const r = rnd() < 0.15 ? 1.4 : 0.9;
    const warm = rnd() < 0.25;
    out += `<circle cx="${(rnd() * width).toFixed(1)}" cy="${(rnd() * height).toFixed(1)}" r="${r}" fill="${warm ? '#ffd2b0' : '#ffffff'}" fill-opacity="${(0.25 + rnd() * 0.4).toFixed(2)}"/>`;
  }
  return out;
}
const sky = (width, height, count) => `<svg width="${width}" height="${height}" style="position:absolute;inset:0">
  <defs><pattern id="g" width="120" height="120" patternUnits="userSpaceOnUse"><path d="M120 0H0V120" fill="none" stroke="rgb(236 235 244 / 0.06)"/></pattern></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>${stars(width, height, count)}</svg>`;

const styles = `<style>
  .label{font:500 22px/1.3 JBM;letter-spacing:.06em;text-transform:uppercase;color:${T.muted}}
  .h{font-weight:800;letter-spacing:-.045em;line-height:1.02;margin:0}
  .h em{font-style:normal;color:${T.ember};background:linear-gradient(currentColor,currentColor) no-repeat 0 94%/100% .045em}
  .mono{font-family:JBM}
</style>`;

// ---------- og.png: link previews (LinkedIn, X, WhatsApp, Slack) ----------
await render(
  'public/og.png',
  1200,
  630,
  `${styles}${sky(1200, 630, 90)}
  <div style="position:absolute;inset:0;padding:72px 80px;display:flex;flex-direction:column">
    <div style="display:flex;align-items:center;gap:18px">${tile(64)}<span style="font-size:30px;font-weight:700;letter-spacing:-.01em">${site.name}</span></div>
    <p class="label" style="margin:64px 0 18px">${site.role}</p>
    <h1 class="h" style="font-size:88px">${hero.headline[0]}<br><em>${hero.headline[1]}</em></h1>
    <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:baseline">
      <span class="mono" style="font-size:28px;color:${T.ember}">chiragdev.com</span>
      <span class="mono" style="font-size:22px;color:${T.muted}">TypeScript · Node.js · PostgreSQL</span>
    </div>
  </div>`,
);

// ---------- social headers (uploaded by hand; not served by the site) ----------
mkdirSync('brand/social', { recursive: true });

// LinkedIn 1584×396: the profile photo covers the bottom-left, and phones crop the sides, so the text sits centre-right
await render(
  'brand/social/linkedin-banner.png',
  1584,
  396,
  `${styles}${sky(1584, 396, 80)}
  <div style="position:absolute;left:520px;right:110px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">
    <p class="label" style="margin:0 0 18px;font-size:20px">${site.name} · ${site.role}</p>
    <h1 class="h" style="font-size:64px">${hero.headline[0]} <em>${hero.headline[1]}</em></h1>
    <p class="mono" style="margin:26px 0 0;font-size:22px;color:${T.muted}">APIs · auth · data · servers <span style="color:${T.ember};margin-left:14px">chiragdev.com</span></p>
  </div>`,
);

// X 1500×500: build in public. The real commit calendar becomes a starfield, one star per day, brighter on busier days.
// The avatar overlaps the bottom-left and phones crop top and bottom, so everything sits in the middle band.
const calendar = await getCalendar(new URL(site.github).pathname.replaceAll('/', ''));
let field = '';
if (calendar) {
  const step = 13.6;
  const x0 = 1500 - 70 - calendar.weeks.length * step;
  const size = [1.2, 2, 2.8, 3.6, 4.4];
  const glow = [0.18, 0.55, 0.75, 0.9, 1];
  calendar.weeks.forEach((week, i) =>
    week.forEach((day, j) => {
      if (!day) return;
      const lit = day.level > 0;
      field += `<circle cx="${(x0 + i * step).toFixed(1)}" cy="${(205 + j * step).toFixed(1)}" r="${size[day.level]}" fill="${lit ? T.ember : T.text}" fill-opacity="${glow[day.level]}"${day.level >= 3 ? ' filter="url(#glow)"' : ''}/>`;
    }),
  );
  field = `<svg width="1500" height="500" style="position:absolute;inset:0"><defs><filter id="glow" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${field}</svg>
  <p class="mono" style="position:absolute;right:70px;top:318px;margin:0;font-size:17px;color:${T.muted}">${calendar.total} contributions in the last year · one star per day</p>`;
} else {
  console.warn('[assets] x-header drawn without the commit starfield: GitHub was unreachable');
}
await render(
  'brand/social/x-header.png',
  1500,
  500,
  `${styles}${sky(1500, 500, 70)}${field}
  <div style="position:absolute;left:80px;top:150px;width:560px">
    <p class="label" style="margin:0 0 16px;font-size:18px">Building in public</p>
    <h1 class="h" style="font-size:50px;letter-spacing:-.035em">Sign in with CKAuth,<br><em>one commit at a time.</em></h1>
  </div>`,
);

await browser.close();
console.log('Generated favicons, app icons, avatar.png and og.png in public/, and social headers in brand/social/');
