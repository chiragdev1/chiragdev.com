# Mistakes & Learnings

Every real mistake made while building chiragdev.com, grouped by topic, with the rule it taught. For the timeline, see [DEVLOG.md](DEVLOG.md). Many rules here came from CKAuth first; its own list is in [CKAuth's LEARNINGS.md](https://github.com/chiragdev1/ckauth/blob/main/LEARNINGS.md), and CLAUDE.md carries the ones that apply to this site.

**How to read an entry:**

- **What went wrong:** the mistake, and why it mattered.
- **→ Fix:** what changed. Codes like `ca53b11` are the commits (none yet: the first entries predate the first commit).
- **Rule:** the habit that stops it from happening again. The rules are the part worth remembering.

---

## Deploy

- **The site file served a folder the proxy couldn't see.** The first plan had the edge Caddy serve the files from `/srv/chiragdev.com` on the VPS. But the edge Caddy runs in a container, and a container only sees the folders mounted into it, so it would have served nothing.
  → The site got its own `chiragdev-web` container that mounts the files, and the edge proxies to it by name over the `edge` network (`deploy/`).
  **Rule:** a container sees only what's mounted into it. Before pointing a config at a host path, check the container's volume mounts.
- **HSTS covered every subdomain.** The header had `includeSubDomains`. HSTS (HTTP Strict Transport Security) tells browsers to use only HTTPS for the site, and they remember it for `max-age`, here a year, so any `*.chiragdev.com` that isn't HTTPS-only would have been unreachable for a year, with no way to undo it from the server.
  → Removed until every subdomain is HTTPS-only; `scripts/check-repo.mjs` fails if it comes back.
  **Rule:** a header browsers cache for a long time (HSTS, especially with `includeSubDomains` or `preload`) goes out only once every name it covers is ready.

## Design

- **A logo looked like someone else's.** One round merged C and A into one mark, which came out too close to the Avengers logo and the Ⓐ symbol. A logo that resembles a famous one reads as borrowed, and can be a trademark problem.
  → Dropped; after a third round the pick was "Point" (a C with an ember point).
  **Rule:** before showing a logo candidate, compare it with well-known marks built from the same letters or shapes.
- **The first post broke the header on phones.** "Notes" appears in the header only once a post exists, so nobody had seen the header with four links. At 320 px it pushed the theme button off the screen and squeezed the logo to nothing, while every check passed.
  → Tighter spacing on phones, and `check-csp.mjs` now measures every page at 320 px.
  **Rule:** when content switches a piece of the layout on, test the page with it on, before the content arrives.

## Tooling

- **`astro build` doesn't type-check.** `src/components/CaseStudy.astro` reads a `built` field the `CaseStudy` type no longer has, and the build passed anyway, because nothing imports the component and Astro's build only compiles what pages use. `astro check` reports it as 2 errors.
  → `astro check` is the first step of `npm run check:pr` (11 Nov 2026). `CaseStudy.astro` has since been deleted.
  **Rule:** a passing build isn't a type check. Run the real type checker (`astro check`) before every commit.
- **A security check that is always red gets ignored.** `npm audit` reported an advisory with no fixed version (picomatch ReDoS, GHSA-fc5q-39xc-vjpf, build-time only), so the check could never go green and would have been waved through.
  → `scripts/check-audit.mjs` groups advisories by GHSA id and fails on any moderate or worse one that isn't in a dated `accepted` list, on an expired entry, or on a stale entry npm no longer reports. picomatch was accepted until 18 Dec 2026, then removed on 30 Nov 2026 once npm audit stopped reporting it (the stale-entry rule would have failed on it). Each failure mode was proven on a scratch copy.
  **Rule:** accept an advisory only with a reason and an expiry date, in code, so the check stays green for real and the exception comes back for review.
- **`npm audit fix` rewrote about 1000 lockfile lines for one patch bump.** Fixing the `semver` advisory (17 Dec 2026) with `npm audit fix` re-resolved about 20 unrelated packages (rolldown bindings, esrap and more); `--force` would have downgraded `astro`.
  → reverted, then `npm update semver`: a 3-line diff. (Commit: see the PR.)
  **Rule:** fix a transitive advisory with `npm update <package>`, and check that `git diff --stat package-lock.json` is small before committing.
