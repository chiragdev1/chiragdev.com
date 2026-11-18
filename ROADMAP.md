# Roadmap: chiragdev.com

What's planned, nearest first. Finished work moves to [DEVLOG.md](DEVLOG.md) as a dated entry, and its item here is struck (`~~…~~: done <date>`) in the same change. Known gaps are listed once, in [README.md](README.md#known-limitations).

## Next up

Roughly in order.

1. **The first commit** (`/ship`): tooling, deploy and site, so there's history to roll back to. Every deploy after it should be a commit.
2. **Push to GitHub**, then deploy from GitHub Actions like CKAuth's `deploy.yml`: build on GitHub, then `rsync` as the `deploy` user with a deploy key, never as `chirag` ([DEPLOYMENT.md](docs/DEPLOYMENT.md#part-c-later-upgrades), item 2).
3. **Go live:** point the apex and `www` `A` records at the VPS, then [DEPLOYMENT.md Part A](docs/DEPLOYMENT.md#part-a-first-time-setup). Leave `ckauth`, `mail` and the `MX`/`TXT` records alone. Check with `curl`: a 200 on `/`, a real 404 on a made-up path, the CSP header, and the link preview.
4. **Search Console and Bing Webmaster Tools:** verify `chiragdev.com` with a DNS `TXT` record (it covers `ckauth.chiragdev.com` too), submit `sitemap.xml`, and check the Person JSON-LD in Google's Rich Results Test (CKAuth's SEO list [O09]).
5. **A nightly rebuild** (scheduled GitHub Actions run), so the commit calendar and `security.txt`'s `Expires` date stay fresh without a manual deploy.
6. **The first blog posts**, from CKAuth's LEARNINGS.md (CKAuth roadmap, SEO phase 2: two posts a month, cross-posted with canonical links).

7. **Revisit the accepted picomatch advisory by 18 Dec 2026** (GHSA-fc5q-39xc-vjpf, no fixed version yet): `check:audit` fails on that date if the entry is still there.

## Future scope

- **Step 0 speed wins:** pre-compressed Brotli and zstd files served with Caddy's `precompressed` ([DEPLOYMENT.md Part D](docs/DEPLOYMENT.md#step-0-the-free-wins-first-no-cdn)).
- **A CDN (Cloudflare)** only when real-user numbers call for it; the triggers and cautions are in DEPLOYMENT.md Part D.
- **Port `check-audit.mjs` to CKAuth** (it uses pnpm, so the audit command and JSON shape differ). Not now.
- **Unused-code check** (knip, as CKAuth runs it): would have caught `CaseStudy.astro`. Needs an Astro-aware setup.
- **More content once it's real:** a résumé PDF (`site.resume`), education, more projects.
