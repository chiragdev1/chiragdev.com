# CLAUDE.md

Guidance for AI assistants working on **chiragdev.com**, Chirag Arora's personal site. Read this before making changes.

## What this site is

A personal site on the apex domain `chiragdev.com`: who Chirag is, his projects, links (GitHub, LinkedIn, X), a GitHub contribution calendar, an "about" section and later a blog. Goal: **professional and artistic at once, with the least friction** (a visitor learns who he is, sees the work and reaches him in seconds).

Its sibling product is **CKAuth** (`https://ckauth.chiragdev.com`, repo `github.com/chiragdev1/ckauth`, local at `~/Authentication`). That repo holds the deploy setup, the lessons and the product facts this site reuses, and the ways of working below were ported from it (11 Nov 2026). When in doubt, read it there rather than guessing.

- Human docs: `README.md` (commands, editing content, **Known limitations**: the one list of gaps), `docs/DEPLOYMENT.md` (production, first-time setup, the CDN plan).
- History and plans: `DEVLOG.md` (timeline, history only), `ROADMAP.md` ("Next up" and "Future scope"), `LEARNINGS.md` (mistakes → rules).
- **Before any task, read** `DEVLOG.md`'s latest entry, `ROADMAP.md`'s "Next up", README's "Known limitations" and the `LEARNINGS.md` topic it touches, then the source. The repo is small: open the 3–5 files the change recipes below name instead of scanning.

## Current state (30 Nov 2026)

- **Astro 7, fully static, no framework JS**, strict CSP (no inline scripts or styles), self-hosted Inter, light/dark tokens in `src/styles/global.css`, all homepage content in `src/data/site.ts`, a blog collection (first post: `bcryptjs-blocks-event-loop`, 20 Dec 2026).
- **On GitHub** (`chiragdev1/chiragdev.com`, public; `main` takes PRs only). `.github/workflows/site.yml` runs `check:pr` on every PR and every night, and deploys `main`, but the deploy stays off until its secrets and the `DOMAIN` variable are set. **Live since 18 Nov 2026** at `https://chiragdev.com` (`www` redirects to it), deployed by hand with `npm run deploy` until the CI deploy is on.
- **Look: "Night draft"** (picked 11 Nov 2026 over "Blueprint" in the design lab: `src/data/looks.ts`, `/lab/<id>/` under `astro dev` only). Cream paper and ember ink by day, a navy starfield by night.
- **Logo: "Point"** (picked 11 Nov 2026 after three rounds; rejected: a compass, a C+A merge too close to the Avengers logo and the Ⓐ symbol, and a crescent-and-star): a C, with an ember point where the line is heading.
- **AI training: opted out** (11 Nov 2026). `robots.txt` disallows the training crawlers and allows AI search ones; `scripts/check-build.mjs` fails if a training crawler is let back in. A CDN is planned for later (`docs/DEPLOYMENT.md`, Part D: Cloudflare, only when real-user numbers call for it).

## Commands

```bash
npm run dev          # dev server at http://localhost:4321; the design lab is at /lab/<id>/
npm run build        # astro build + scripts/check-build.mjs (page rules); NOT a type check
npm run check:types  # astro check: the type check; run before every commit
npm run check:pr     # every check: types, build, CSP in Chromium, dependency audit, repo rules, no TODO(human)
npm run check:audit  # npm audit on production deps, minus the dated `accepted` list in scripts/check-audit.mjs
npm run check:csp    # after a build: loads dist/ in Chromium under the exact CSP from deploy/chiragdev.caddy
npm run check:repo   # repo rules only (scripts/check-repo.mjs)
npm run assets       # re-render favicons, icons, avatar.png, og.png and brand/social/* in Chromium
npm run deploy       # build, check:csp, rsync dist/ to the VPS (needs the `vps` ssh alias)
```

`astro build` compiles only what pages import, so an unused component with a type error still builds (LEARNINGS → Tooling). The package manager is **npm** (CKAuth uses pnpm; `check-repo` fails on a second lockfile). No tests beyond the checks: the site is static, and the checks run against the built HTML.

## Where things live, and the rules that come with them

- **Content:** every word on the homepage is in `src/data/site.ts`. An empty string or array hides its section (a stub hides itself, never shows a plausible value). `src/components/Home.astro` renders it, and is shared by `/` and the lab pages.
- **`<head>`, SEO and JSON-LD:** `src/layouts/Base.astro`. The homepage's title, description and Person JSON-LD (with `sameAs`) are in `Home.astro`. `llms.txt`, `sitemap.xml` and `security.txt` are generated in `src/pages/` from the same data, so they can never say something the page doesn't.
- **Styles:** tokens and every rule in `src/styles/global.css`, once per theme (`:root[data-look='nightdraft']`, its `prefers-color-scheme: dark` block and its `[data-theme='dark']` block). No opacity on text: use the muted token, so both themes pass WCAG AA.
- **Scripts:** only `public/js/theme.js` (render-blocking on purpose, sets the theme before first paint) and `public/js/site.js` (deferred extras). Both only set text and attributes: Trusted Types (`trusted-types 'none'`) blocks `innerHTML`. Without JS everything still works.
- **The drawing and the logo:** `Plate.astro` and `Logo.astro` are SVG coloured by CSS classes (`var()` isn't reliable in SVG presentation attributes). The logo's shape lives in `scripts/generate-assets.mjs` too; change both together.
- **Calendar:** `src/lib/github.ts` fetches GitHub's public contributions page at build time; `Calendar.astro` draws it. No widget, no client JS. If the fetch fails, the section hides.
- **Blog:** `src/content/blog/*.md` with the schema in `src/content.config.ts` (title 35–45 chars, description 140–160). `_`-prefixed files and `draft: true` never publish. Prism, not Shiki (Shiki writes inline styles). Every post uses the "Field notes" page (picked 20 Dec 2026): problem → cause → fix, `##` headings numbered by CSS, plain paper with the grid only in the margins, and optional `results` tiles (measured numbers only).
- **Design lab:** `src/data/looks.ts` + `src/pages/lab/[look].astro`. Dev only: `getStaticPaths` returns nothing in production and `check-build.mjs` fails if `/lab/` reaches `dist/`.
- **Checks:** `scripts/check-build.mjs` (every built page: title 50–60 and starting "Chirag Arora", description 140–160, one `<h1>`, canonical, `og:image`, skip link, no inline code, image sizes, internal links, sitemap, robots opt-out, security.txt), `scripts/check-csp.mjs` (the real browser: the CSP on every page and post, plus no sideways scroll and a full-size logo at 320 px), `scripts/check-repo.mjs` (repo rules), `scripts/check-audit.mjs` (known vulnerabilities; accepted ones carry a reason and an expiry date), `scripts/check-pr.mjs` (all of them).
- **Deploy:** `deploy/chiragdev.caddy` (edge site file: **security headers live here**, nowhere else), `deploy/compose.yml` (the locked-down web container), `deploy/conf/Caddyfile` (cache headers, the real 404), `scripts/deploy.sh`.

## Change recipes

The files that move together, in the order you'd edit them.

- **Homepage text:** `src/data/site.ts` → if the headline changed, `npm run assets` (`og.png` and the banners print it) → if the role or featured project changed, `title`/`description` in `Home.astro` (still true, still 50–60 / 140–160).
- **New homepage section:** data in `site.ts` (empty hides it) → markup in `Home.astro` with an `id`, an `aria-labelledby` heading and the next `§` number → styles in `global.css` with an explicit grid template at every width → a header link in `Header.astro` if it's a main section (`site.js` highlights it) → `llms.txt.ts` if it's a fact about Chirag → check at 320 px with the longest real data.
- **New page:** `src/pages/<name>.astro` using `Base` with a 50–60 char title starting "Chirag Arora" and a 140–160 char description → `path` for the canonical (omit with `noindex` if it shouldn't be indexed) → `sitemap.xml.ts` if it's indexable → `check-csp.mjs`'s path list if it has new scripts or styles.
- **New blog post:** copy `_template.md` → front matter → `npm run build`. The index, sitemap, header link and homepage "Notes" appear on their own.
- **Security header or CSP:** `deploy/chiragdev.caddy` → `npm run build && npm run check:csp` → DEPLOYMENT Part A step 4 (validate before reload; a broken site file takes down every site on the VPS, CKAuth included).
- **Logo or brand image:** `/ui-change` first → `scripts/generate-assets.mjs` + `src/components/Logo.astro` → `npm run assets` → check favicons in a private window (browsers cache them hard).
- **New look:** `/ui-change`.

## Conventions

- **Style:** match the surrounding file: single quotes, semicolons, two-space indent in JS/TS/Astro. Comments explain *why*, not what; most are lowercase (`github.ts`, the scripts, `deploy/`), the ones in `site.ts` are sentence case.
- **Dates** a person reads are local; `toISOString()` is UTC (CKAuth LEARNINGS → Config). Content dates are ISO strings in `site.ts`.
- **Writing:** first person, plain, true. "CKAuth" is one word, capital C, K and A. Docs are for beginners but stay professional: keep the technical term and explain it on first use.

## Production: how the VPS works (from CKAuth's `docs/DEPLOYMENT.md`)

- One **Hostinger KVM 2** VPS (2 vCPU, 8 GB RAM) hosts every site. CKAuth uses about a quarter of it, so a static site fits easily.
- A shared **edge Caddy** at `/opt/edge` (source: `~/Authentication/deploy/edge/`) owns ports 80/443 for every site, gets the TLS certificates and imports one `sites/<project>.caddy` per project.
- **This site** runs as its own Compose project at `/opt/chiragdev`: the `chiragdev-web` container on the external `edge` network, **no published ports**, and the edge file proxies to `chiragdev-web:8080`. Always **validate before reloading** the edge:
  ```bash
  docker compose -f /opt/edge/compose.yml exec caddy caddy validate --config /etc/caddy/Caddyfile
  docker compose -f /opt/edge/compose.yml exec caddy caddy reload --config /etc/caddy/Caddyfile
  ```
- VPS users: `chirag` (admin, sudo; its password isn't stored anywhere, so `sudo` steps are Chirag's to run) and `deploy` (CI only). **`deploy` was meant to have no sudo, but on 18 Nov 2026 it was in the `sudo` group**, and it also reads CKAuth's `.env` files and writes `/opt/edge/`: any key for it is a key to CKAuth (DEPLOYMENT → "Sharing the VPS with CKAuth"). Root SSH is meant to be off; `sshd -T` (needs sudo) hasn't confirmed it. `/opt/*` folders are setgid and owned by the `deploy` group, so scripts must work whichever user owns a file (rename into place, don't `chmod`/`chown`).
- Containers run as non-root, with `cap_drop: [ALL]`, `no-new-privileges`, read-only filesystems and memory/CPU caps. The one capability added back is `NET_BIND_SERVICE`, only because Caddy's binary won't start without it (the edge Caddy does the same). `check-repo` fails if `deploy/compose.yml` loses any of them, adds any other capability, or publishes a port.
- HSTS has **no `includeSubDomains`** until every subdomain is HTTPS-only (`check-repo` enforces it).
- DNS: the apex `A` record points at the VPS (since 18 Nov 2026), and `www` is a `CNAME` to the apex, so it follows. `mail.chiragdev.com` is CKAuth's sending domain (Resend); don't touch its records.

## Facts for the site's content

- Name **Chirag Arora**. GitHub `chiragdev1`, LinkedIn `in/chiragdev`, X `ChiragA49518741` (all in `site.ts`). Location: New Delhi, India · open to remote.
- **CKAuth**'s tagline is "Every sign-in, guarded." It's an auth API plus web app: Express 5 + TypeScript, PostgreSQL 17 + Drizzle, Zod, JWT in httpOnly cookies, Redis rate limits, Resend email, ImageKit avatars, React 19 + Vite + Tailwind, Docker Compose on a VPS behind Caddy, deployed by GitHub Actions. Timeline: started 26 Sep 2026, in production 21 Oct 2026, admin panel, per-device sessions and audit log on 2 Nov, browser e2e tests on 6 Nov, OIDC provider ("Sign in with CKAuth", Beta) being built from Nov 2026. Re-check new claims against CKAuth's `DEVLOG.md` before adding them.
- CKAuth's brand colours are slate/navy with an **ember** accent (`#c2410c` day, `#fb7a3c` night), and the font is Inter. This site can nod to it, but it's a person, not the product: its own identity, with no CKAuth crest.
- Good "about" and blog sources: CKAuth's `LEARNINGS.md` (each lesson as *what went wrong → fix → rule*) and `DEVLOG.md`.

## Rules carried over from CKAuth's lessons

- **Content must be in the HTML the server sends** (title, description, Open Graph, the text itself). Check with `curl`, not the browser.
- **The first screen's main text is visible on the first frame.** Animate position, never opacity from 0 (it delayed CKAuth's LCP by 80%).
- **Reduced motion:** a "turn animations off" rule needs both `animation-duration` and `animation-iteration-count: 1`. Anything that moves for more than 5 seconds needs a pause (WCAG 2.2.2).
- **Unknown URLs return a real 404**, not a 200 fallback. Check with `curl -I` on a made-up path.
- **Give every grid an explicit column template at every width**, and test at 320 px with the longest real data.
- **A stub fails loudly or hides itself**, never returns a plausible value.
- **Only claim what's real:** no invented numbers, clients or testimonials.
- **A check that can't fail proves nothing:** every new check is broken once on a scratch copy and seen to fail.
- **The only email address in the repo is `site.email`.** `check-repo` uses an allow-list, so the private address is never written down, not even to block it.
- Verify `chiragdev.com` in Google Search Console (one DNS TXT record covers the subdomains too).

## Workflow

- **UI changes:** use the `/ui-change` skill: agree a direction with ASCII sketches first, then build looks in the design lab and compare them in light and dark before picking. Commit an approved design before experimenting on top of it.
- **Implement first, then a checklist** (CLAUDE.local.md): build what was asked, run `npm run check:types` and `npm run build`, stop, and end with a ✅ do / ⏭️ skip checklist of follow-ups (checks, docs, deploy).
- **Commit, ship, docs:** all in the `/ship-pr` skill (`.claude/skills/ship-pr/SKILL.md`), which runs in a fresh Sonnet subagent. Only commit when the user asks; then use `/ship-pr`. When a rule is added here, add its check to `scripts/check-repo.mjs` or `scripts/check-build.mjs` and prove it fails once.
- **Known gaps:** README → "Known limitations" is the one list. Read it before touching those areas, and remove a line once fixed.
