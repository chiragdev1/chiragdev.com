# Dev Log: chiragdev.com

The site's history, oldest first. Each entry opens with a one-line summary (**In short**), then the details. Mistakes and the rules learned from them live in [LEARNINGS.md](LEARNINGS.md); what's planned is in [ROADMAP.md](ROADMAP.md).

**Stack:** Astro 7 (fully static) · self-hosted Inter · Caddy in Docker on the shared VPS

New entries go at the bottom, under a dated heading.

---

## 23 Oct 2026 · First draft
**In short:** a static Astro site with all its content in one data file.

- Astro builds every page to plain HTML at build time and ships no framework JavaScript (no React or similar running in the browser).
- All homepage content lives in `src/data/site.ts`; an empty string or list hides its section, so nothing half-finished shows.
- A strict CSP (Content Security Policy, the header that tells the browser which scripts, styles and images it may load): no inline scripts or styles anywhere, which is why code blocks use Prism (class names) instead of Shiki (inline `style=""`).
- `scripts/check-build.mjs` fails the build when a page breaks an SEO, accessibility or CSP rule.

## 11 Nov 2026 · Look, logo, deploy setup and the AI-training opt-out
**In short:** the design was picked, the logo settled, and the site got its own container on the VPS.

- **Look: "Night draft"**, picked in the design lab (`/lab/<id>/`, dev only) over "Blueprint": cream paper and ember ink by day, a navy starfield by night.
- **Logo: "Point"**, after three rounds: a C, with an ember point where the line is heading. `npm run assets` renders every image (favicons, app icons, `avatar.png`, `og.png`, the LinkedIn and X headers) in Chromium with the site's own fonts.
- **Deploy:** a `chiragdev-web` container (Caddy serving the built files) on the shared `edge` network, behind the edge Caddy that CKAuth already runs. `npm run deploy` builds, checks the CSP in Chromium and uploads with `rsync`. Two problems in the first deploy plan were fixed before anything went live (see LEARNINGS → Deploy).
- **AI training: opted out.** `robots.txt` blocks the training crawlers and allows the AI search ones; the build check fails if a training crawler is let back in.
- **The commit calendar** is fetched from GitHub at build time and drawn as SVG, so it needs no third-party widget and stays inside the CSP.

## 11 Nov 2026 · Ways of working, ported from CKAuth
**In short:** the habits that work on CKAuth (skills, a pre-commit check, history docs), cut down to what a static site needs.

- `/ship` (`.claude/skills/ship/`): finishes work in a fresh, cheaper context (a forked Sonnet subagent): docs, checks, commits, and a developer report that lists problems without fixes.
- `/ui-change` (`.claude/skills/ui-change/`): ASCII sketches first, then candidate looks in the design lab, compared in light and dark.
- `npm run check:pr` (`scripts/check-pr.mjs`): every check in one run: `astro check` (the type check `astro build` skips), the build and its page rules, the CSP in Chromium, `npm audit`, the new repo rules, and no leftover `TODO(human)`.
- `scripts/check-repo.mjs`: secrets, an allow-list that keeps every email address but the public one out of the repo, the deploy hardening (CSP, HSTS, the locked-down container), one package manager, and files that change together. Each rule was broken once on a scratch copy to prove it fails.
- `DEVLOG.md`, `ROADMAP.md` and `LEARNINGS.md` started; CLAUDE.md's "Known problems" table replaced by README's "Known limitations", since four of its six rows had already been fixed.
- Left out on purpose: CKAuth's `.claude/CONTEXT.md` (a long codebase index; this site is small enough for CLAUDE.md's change recipes) and `/tweet` (CKAuth marketing).

## 18 Nov 2026 · Dependency audit, Astro update, repo couplings
**In short:** a dependency check that can go green and stay meaningful, plus the first commits.

- Updated Astro `^7.4.2` to `^7.4.12`, which fixes two advisories (GHSA-mh32-jxcr-mh9f, XSS through dynamic tag names; GHSA-r3h5-4585-7x3w, the `@astrojs/node` image endpoint).
- New `scripts/check-audit.mjs` (`npm run check:audit`) replaces plain `npm audit` in `check:pr`. It fails on any moderate or worse advisory not in its dated `accepted` list, on an expired entry, or on a stale one. The picomatch ReDoS (GHSA-fc5q-39xc-vjpf; no fixed version, build-time only) is accepted until 18 Dec 2026. Each failure mode was proven on a scratch copy.
- `scripts/check-repo.mjs` section 7 (files that change together) now lists: `Logo.astro` and `generate-assets.mjs` both ways, `site.ts` to `public/og.png`, `deploy/` to `docs/DEPLOYMENT.md`, `public/js/` to `check-csp.mjs`.
- Deleted the unused `CaseStudy.astro` (the first featured-project design, replaced by `Plate.astro`).
- Decisions: the repo will be public on GitHub (`chiragdev1/chiragdev.com`); every change after the first push goes through a PR; git email is the GitHub noreply address.
- First commits, split by area (site, tooling, deploy, Claude files, docs).

## 30 Nov 2026 · CI workflow, a capability for the web container, /ship-pr
**In short:** GitHub Actions now checks every pull request and rebuilds nightly; the deploy job is written but stays off until `DOMAIN` is set.

- `.github/workflows/site.yml`: runs `check:pr` on every PR, every push to `main` and nightly (`30 20 * * *`, 02:00 in New Delhi, so the commit calendar and `security.txt`'s `Expires` stay fresh). A `deploy` job uploads the exact `dist/` that passed to the VPS with `rsync` as the `deploy` user and runs live checks; it skips until the `DOMAIN` variable is set. Pinning actions by commit hash is deferred to when the deploy is turned on.
- `scripts/deploy.sh`: `rsync --omit-dir-times`, because `site/` belongs to another user and only a folder's owner may set its time (rsync exit 23 otherwise).
- **`deploy/compose.yml` now adds back one capability, `NET_BIND_SERVICE`** (approved by Chirag, 30 Nov 2026). The official Caddy image's binary carries a file capability, and Linux refuses to run it once the container dropped that capability. The edge Caddy does the same; Caddy listens on 8080 with no published ports. `scripts/check-repo.mjs` now allows only that one capability and fails on any other, or on a block-style `cap_add`.
- `scripts/check-audit.mjs`: the picomatch exception was removed because `npm audit` no longer reports it.
- `/ship` renamed `/ship-pr`, since Claude Code has a built-in `/ship`.
- Docs: DEPLOYMENT (CI setup steps, risks of the shared VPS, `www` CNAME), ROADMAP (deploy-user narrowing parked in Future scope: the focus is the website), README, CLAUDE.md.

## 17 Dec 2026 · Nightly audit failure: semver update, css-what accepted
**In short:** the nightly "Site" run failed 8 times (10 to 17 Dec) at the known-vulnerabilities step; no code had changed, new advisories had been published.

- `package-lock.json`: `semver` 7.8.5 to 7.8.6 (a transitive dependency of `sharp`), fixing GHSA-rfgr-cjwv-66j6 (a ReDoS, a slow-regex denial of service). Done with `npm update semver`: a 3-line lockfile diff.
- `scripts/check-audit.mjs`: accepted GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942 and GHSA-9j36-46c5-8qff (`css-what` 7.0.0, reached through `astro` then `svgo` 4.1.0) until 17 Jan 2027. The fix is `css-what` 8.1.0, but `svgo` 4.1.0 (the latest) still pins `^7`. `svgo` only runs at build time on the repo's own SVGs, so no visitor input reaches it.
- Not used: `npm audit fix` (re-resolved about 20 unrelated packages, a roughly 1000-line lockfile diff) and `npm audit fix --force` (would downgrade `astro` to 5.15.9).
- No deploy needed: both packages are build-time only, so the live output is unchanged.

## 20 Dec 2026 · The first blog post
**In short:** "bcryptjs capped my API at 17 sign-ins/sec", on why awaiting `bcryptjs` still blocks Node's event loop.

- `src/content/blog/bcryptjs-blocks-event-loop.md`. The load-test numbers come from CKAuth's DEVLOG (21 Oct 2026); the benchmark in the post was run for it on 20 Dec (three runs per package, two CPU cores).
- With a first post, the blog index stops being `noindex`, `/blog/` and the post join `sitemap.xml` and `llms.txt`, and "Notes" appears in the header and on the homepage, all on their own.
- README: the "404 page points to an empty blog" limitation is gone.
- **Header on phones:** "Notes" was the fourth link and didn't fit. At 320 px the page scrolled sideways by 27 px and the logo shrank to nothing. Tighter spacing up to 416 px wide (`global.css`).
- **Tables in posts** had no styles at all: now full width, with padding and thin row lines.
- `check-csp.mjs` now opens every post and measures 320 px: no sideways scroll, and a 30 px logo. Proven to fail on the old styles.
- **Post design: "Field notes"** (picked over "Quiet reader" and "Side rail", for every post): plain paper with the grid only in the margins, numbered sections, a reading time, up to three `results` tiles, and a timeline drawn with CSS blocks. Diff colours were backwards (removed lines teal, added ones ember) and are now the right way round.
