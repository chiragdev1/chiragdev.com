# chiragdev.com

Personal site of Chirag Arora, a backend-focused full-stack developer. It's a fully static [Astro](https://astro.build) site: every page is prerendered to HTML at build time, it ships no framework JavaScript, and it runs under a strict CSP with no inline scripts or styles.

## Requirements

- Node.js 20+ (developed on Node 24)
- npm

## Commands

| Command          | What it does                                                                |
| ---------------- | --------------------------------------------------------------------------- |
| `npm install`    | Install dependencies                                                        |
| `npm run dev`    | Dev server at http://localhost:4321 with hot reload                         |
| `npm run build`  | Build to `dist/`, then run `scripts/check-build.mjs` (fails on violations)  |
| `npm run preview`| Serve the built `dist/` locally                                             |
| `npm run assets` | Regenerate favicons, `avatar.png` and `og.png` in `public/`                 |
| `npm run deploy` | Build, check and upload the site to the VPS (see docs/DEPLOYMENT.md)        |
| `npm run check:pr` | Every check before a commit: types, build rules, CSP in Chromium, dependency audit, repo rules |
| `npm run check:audit` | `npm audit` on production dependencies; fails on any moderate or worse advisory not in the dated `accepted` list in `scripts/check-audit.mjs` |
| `npm run check:types` | `astro check`, the type check (`astro build` alone doesn't type-check)   |
| `npm run check:repo` | Repo rules: secrets, only the public email, deploy hardening, files that change together |

`dist/` is the deployable output: plain files, no server code.

### Search, AI agents and security files

| Path | What it's for |
|---|---|
| `/sitemap.xml` | Indexable pages only, with `lastmod`; the blog index joins once it has a post (it's `noindex` while empty) |
| `/robots.txt` | Everyone may crawl, including AI search and assistants. **AI-training crawlers are disallowed** (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, meta-externalagent, CCBot); the build check fails if one is let back in |
| `/llms.txt` | The site as plain markdown for AI assistants and agentic search, generated from `src/data/site.ts` (`src/pages/llms.txt.ts`) |
| `/.well-known/security.txt` | Where to report a vulnerability (RFC 9116); its `Expires` date renews on every build |
| JSON-LD | A `ProfilePage` whose `mainEntity` is the `Person` (with `sameAs` links and CKAuth as owned software), plus `WebSite` |

`npm run check:csp` loads the built site in Chromium under the exact `Content-Security-Policy` from `deploy/chiragdev.caddy` (Trusted Types included) and fails if anything is blocked. `npm run deploy` runs it before uploading.

### What the build check enforces

On every HTML page, `scripts/check-build.mjs` fails the build if any of these breaks:

- The `<title>` is 50–60 characters and starts with "Chirag Arora".
- The meta description is 140–160 characters.
- There is exactly one `<h1>`, plus a skip link and a `<main>` landmark.
- A canonical URL (on every indexable page) and an `og:image` are present.
- The sitemap lists only built, indexable pages; `llms.txt` and an unexpired `security.txt` exist.
- There are no inline scripts, `<style>` tags, `style=""` attributes or `on*=` handlers (CSP).
- Every JSON-LD block parses, every `<img>` has `width` and `height`, and no internal link is broken.

## Project layout

```
src/
  data/site.ts          ← all homepage content (edit this)
  content/blog/         ← blog posts (Markdown)
  content.config.ts     ← blog front-matter schema
  pages/                ← routes: /, /blog/, /blog/<slug>/, 404, sitemap.xml
  layouts/Base.astro    ← <head>: SEO, Open Graph, JSON-LD, icons
  components/           ← Header, Footer, Home, Plate, Calendar, Icon, Logo
  styles/global.css     ← design tokens (both themes) and all styles
public/
  js/theme.js           ← theme toggle; loaded before first paint (no flash)
  fonts/                ← self-hosted Inter variable font (latin subset)
  og.png, favicon.*, icon-*.png, avatar.png, site.webmanifest, robots.txt
scripts/                ← asset generator and post-build checks
deploy/                ← edge site file, web container (compose.yml, conf/Caddyfile)
```

## Editing content

Everything on the homepage comes from [`src/data/site.ts`](src/data/site.ts). An empty string or array hides its section, so nothing half-finished ships:

- `site.location` and `site.resume` (drop the PDF in `public/` and use a path such as `/chirag-arora-resume.pdf`)
- `education`: the section appears once it has entries
- `projects`: the "Other projects" grid appears once it has entries

### Add a project

Append to `projects` in `src/data/site.ts`:

```ts
export const projects: Project[] = [
  {
    name: 'Project name',
    summary: 'One line on what it does and for whom.',
    stack: ['TypeScript', 'PostgreSQL'],
    live: 'https://example.chiragdev.com', // optional
    repo: 'https://github.com/chiragdev1/example', // optional
  },
];
```

To make a project the featured case study instead, edit the `featured` object (problem, what you built, decisions, stack, links).

If you add screenshots, put them in `src/assets/` and render them with Astro's `<Picture>` from `astro:assets` with `formats={['avif', 'webp']}`. Astro then outputs AVIF/WebP with `width` and `height` set.

### Add a blog post

1. Copy `src/content/blog/_template.md` to `src/content/blog/my-post-slug.md`. Files starting with `_` are never published.
2. Fill in the front matter. The schema enforces:
   - `title`: 35–45 characters. The page `<title>` becomes "Chirag Arora · <title>", which lands at 50–60.
   - `description`: 140–160 characters.
   - `pubDate`, plus optional `updatedDate`, `tags`, and `draft: true` to hide a post.
3. Run `npm run build`. The post appears at `/blog/my-post-slug/` with BlogPosting JSON-LD and is listed on `/blog/` and in `sitemap.xml`.

Code blocks are highlighted at build time with Prism, which outputs class names. Astro's default Shiki highlighter writes inline `style` attributes, which the CSP would block.

### Change name, colours or the brand images

Colour tokens live at the top of `src/styles/global.css`, once per theme. The logo ("Point": a C and an ember point) is drawn in `scripts/generate-assets.mjs` and `src/components/Logo.astro`; change both together.

`npm run assets` renders every image in headless Chromium, with the site's own fonts embedded so text looks the same on any machine:

| Output | Size | Where it's used |
|---|---|---|
| `public/favicon.svg`, `favicon-32.png` | any, 32 | Browser tab (the SVG follows light/dark mode) |
| `public/apple-touch-icon.png` | 180 | iPhone "Add to Home Screen" |
| `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | 192, 512 | Android and installed-app icons |
| `public/avatar.png` | 512 | `Person.image` in the JSON-LD; also usable as a profile picture |
| `public/og.png` | 1200 × 630 | Link previews on LinkedIn, X, WhatsApp, Slack |
| `brand/social/linkedin-banner.png` | 1584 × 396 | LinkedIn profile banner (upload by hand) |
| `brand/social/x-header.png` | 1500 × 500 | X profile header; draws the real commit calendar as a starfield (upload by hand) |

Re-run it when the headline in `src/data/site.ts` changes, since `og.png` and the banners print it.

## Deploying

The site runs on the same VPS as CKAuth, behind its shared edge Caddy. **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** has the first-time setup (DNS, the container, the edge site file) and how to update it.

Day to day, `npm run deploy` builds the site, runs the build check and uploads `dist/` to the VPS. Nothing needs restarting.

## Known limitations

The one list of known gaps. Remove a line once it's fixed.

- **Deploys are by hand for now.** The site is live (18 Nov 2026), but until the GitHub Actions deploy is set up, a merged change reaches the site only when Chirag runs `npm run deploy`.
- **The GitHub Actions deploy hasn't run yet.** `.github/workflows/site.yml` is written, but its secrets aren't set and it skips until the `DOMAIN` variable exists ([DEPLOYMENT.md](docs/DEPLOYMENT.md#part-c-later-upgrades), Part C item 2).
- **The VPS's `deploy` user can do more than the docs say** (checked 18 Nov 2026): it's in the `sudo` group (CLAUDE.md says no sudo), and it can read CKAuth's secrets and write the edge config. A leaked CI key is a CKAuth breach, not just a defaced homepage. See [DEPLOYMENT.md → the risks](docs/DEPLOYMENT.md#sharing-the-vps-with-ckauth-the-risks).
- **The 404 page points to an empty blog.** Its "Read the blog" button and its description lead to `/blog/`, which says "No posts yet" until the first post. The header hides "Notes" until then for the same reason.
- **The commit calendar can vanish without notice.** If GitHub can't be reached during a build, §02 hides itself and the build only logs a warning, so a deploy from a bad network quietly drops it.
- **One unused variable** (`is404` in `scripts/check-build.mjs`), reported as a hint by `astro check`.

## Notes

- **No analytics or cookies.** The only browser storage is the `theme` key in `localStorage`, set when you press the toggle. If you add self-hosted Umami later, load its script from your own domain and add that origin to `script-src` and `connect-src` in the CSP.
- **JSON-LD** is written as `<script type="application/ld+json">`. These are data blocks, not executable scripts, so `script-src 'self'` doesn't block them.
- **JavaScript disabled:** all content is in the HTML and the theme follows the OS. The toggle button stays hidden because it would do nothing.
