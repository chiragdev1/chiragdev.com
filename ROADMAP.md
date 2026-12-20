# Roadmap: chiragdev.com

What's planned, nearest first. Finished work moves to [DEVLOG.md](DEVLOG.md) as a dated entry, and its item here is struck (`~~…~~: done <date>`) in the same change. Known gaps are listed once, in [README.md](README.md#known-limitations).

## Next up

Roughly in order.

Done: the first commits, pushed to GitHub (`chiragdev1/chiragdev.com`, public, `main` takes PRs only); the GitHub Actions workflow written (`.github/workflows/site.yml`); live on the VPS since 18 Nov 2026 (DEPLOYMENT Part A).

1. **Turn on the GitHub Actions deploy:** a deploy key for `deploy`, the `production` environment's secrets, then the `DOMAIN` variable ([DEPLOYMENT.md](docs/DEPLOYMENT.md#part-c-later-upgrades), Part C item 2). That key can reach whatever `deploy` can ([the risks](docs/DEPLOYMENT.md#sharing-the-vps-with-ckauth-the-risks)); narrowing it is parked in Future scope.
2. **Search Console and Bing Webmaster Tools:** verify `chiragdev.com` with a DNS `TXT` record (it covers `ckauth.chiragdev.com` too), submit `sitemap.xml`, and check the Person JSON-LD in Google's Rich Results Test (CKAuth's SEO list [O09]).
3. **A nightly rebuild** (scheduled GitHub Actions run), so the commit calendar and `security.txt`'s `Expires` date stay fresh without a manual deploy. Built (`schedule` in `.github/workflows/site.yml`); it only runs the checks until item 1 turns the deploy on.
4. **More blog posts**, from CKAuth's LEARNINGS.md (CKAuth roadmap, SEO phase 2: two posts a month, cross-posted with canonical links). ~~The first post~~: written 20 Dec 2026, on bcryptjs and the event loop. Next: random 502s from keep-alive timeouts behind Caddy.
5. ~~**Revisit the accepted picomatch advisory by 18 Dec 2026** (GHSA-fc5q-39xc-vjpf)~~: done 30 Nov 2026. `npm audit` stopped reporting it, so the entry was removed from `scripts/check-audit.mjs`.
6. **Re-check svgo and css-what by 17 Jan 2027** (GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff): accepted in `scripts/check-audit.mjs` until then. Look for an `svgo` release that allows `css-what` 8.1.0 or later, update, and remove the entries.

## Future scope

- **Narrow what the `deploy` user can reach** (parked 30 Nov 2026: the focus is the website itself). Today it's in the `sudo` and `docker` groups, reads CKAuth's secrets and writes the edge config ([DEPLOYMENT.md → the risks](docs/DEPLOYMENT.md#sharing-the-vps-with-ckauth-the-risks)). It affects CKAuth, so decide it in CKAuth's repo too.
- **Step 0 speed wins:** pre-compressed Brotli and zstd files served with Caddy's `precompressed` ([DEPLOYMENT.md Part D](docs/DEPLOYMENT.md#step-0-the-free-wins-first-no-cdn)).
- **A CDN (Cloudflare)** only when real-user numbers call for it; the triggers and cautions are in DEPLOYMENT.md Part D.
- **Port `check-audit.mjs` to CKAuth** (it uses pnpm, so the audit command and JSON shape differ). Not now.
- **Unused-code check** (knip, as CKAuth runs it): would have caught `CaseStudy.astro`. Needs an Astro-aware setup.
- **More content once it's real:** a résumé PDF (`site.resume`), education, more projects.
