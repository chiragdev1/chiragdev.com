# Deploying chiragdev.com

How the site gets from this repo to `https://chiragdev.com`, and how to update it afterwards. It runs on the same **VPS** (a virtual private server: a rented Linux machine) as CKAuth, behind the same shared web proxy. Each term is explained the first time it appears.

- [How it works](#how-it-works)
- [Sharing the VPS with CKAuth: the risks](#sharing-the-vps-with-ckauth-the-risks)
- [Part A: First-time setup](#part-a-first-time-setup) (once)
- [Part B: Updating the site](#part-b-updating-the-site) (every change)
- [Part C: Later upgrades](#part-c-later-upgrades)
- [Part D: Adding a CDN (later)](#part-d-adding-a-cdn-later)
- [Troubleshooting](#troubleshooting)

Commands marked 💻 run on your computer, in this repo. Commands marked 🖥️ run on the VPS, after `ssh vps`. Here `vps` is the host alias in your `~/.ssh/config`, and `203.0.113.10` stands for the VPS's IP address.

## How it works

```
visitor ──https──▶ edge Caddy (/opt/edge, ports 80/443, owns certificates for every site)
                     │  reads /opt/edge/sites/chiragdev.caddy: security headers, compression, www → apex
                     ▼
                 chiragdev-web (/opt/chiragdev): a tiny Caddy container serving the files in ./site
```

- **The site is static:** `npm run build` turns it into plain files in `dist/`. There's no server code and no database.
- **The edge Caddy** is the reverse proxy (a server that receives every request and passes it to the right container) that CKAuth already runs. It handles HTTPS, getting and renewing a free **Let's Encrypt** certificate for each domain automatically. Every site adds one site file to `/opt/edge/sites/`.
- **`chiragdev-web`** is this site's own container: Caddy serving `/opt/chiragdev/site`. It publishes no port to the internet. It joins the shared `edge` Docker network under that name, so only the edge Caddy can reach it.
- **Deploying is just uploading files.** `scripts/deploy.sh` builds the site and copies `dist/` to the VPS with `rsync` (a tool that sends only the files that changed). The container serves from disk, so nothing needs restarting.

| File in this repo | Copied to on the VPS | What it is |
|---|---|---|
| `deploy/chiragdev.caddy` | `/opt/edge/sites/chiragdev.caddy` | The edge site file: domain, headers, `www` redirect |
| `deploy/compose.yml` | `/opt/chiragdev/compose.yml` | Runs the web container, locked down like CKAuth's: non-root, read-only, every capability dropped but the one Caddy needs to start, 64 MB memory cap |
| `deploy/conf/Caddyfile` | `/opt/chiragdev/conf/Caddyfile` | The web container's config: cache headers and a real 404 page |
| `dist/` (built) | `/opt/chiragdev/site/` | The site itself, uploaded by `scripts/deploy.sh` or by GitHub Actions ([Part C](#part-c-later-upgrades)) |

## Sharing the VPS with CKAuth: the risks

This site is harmless on its own: static files, no secrets, no database. The risks come from **sharing a machine and a parent domain with CKAuth**, which holds real accounts. Checked on the VPS on 18 Nov 2026.

**What `deploy` can reach.** The `deploy` user is what GitHub Actions logs in as, for CKAuth today and for this site once its key is added. Today it can:

| Access | Why it matters for CKAuth |
|---|---|
| The `docker` group | Running containers is equivalent to root: `docker run -v /:/host …` reads or changes any file on the machine. CKAuth's deploys need this group. |
| The `sudo` group | A second route to root, if `deploy` has a password or a `NOPASSWD` rule. CLAUDE.md says `deploy` has no sudo, so the server and the docs disagree. |
| Read access to `/opt/ckauth/.env` and `api.env` (group `deploy`, mode `660`) | These hold the database passwords, the JWT signing keys (`ACCESS_TOKEN_SECRET_KEY`, `REFRESH_TOKEN_SECRET_KEY`), and the Resend and ImageKit keys. Anyone with the signing keys can forge a sign-in as any CKAuth user, admins included, with no password. |
| Write access to `/opt/edge/` (`Caddyfile`, `compose.yml`, `sites/`) | One bad or malicious site file stops HTTPS for every site, or quietly removes CKAuth's security headers. |

So **every private key that can log in as `deploy` is a key to CKAuth's users**. This site adds a second such key, stored in a second (public) repo's secrets. The repo being public doesn't expose its secrets: GitHub never gives them to pull requests from forks, and this workflow uses them only in the deploy job, after a merge to `main`. The real exposure is code that runs inside that job. Today the deploy job runs only `actions/download-artifact`, pinned to a major version tag (`@v8`), not a commit hash, so if that action were compromised, the next deploy would run the attacker's version with the key.

**The other shared risks, smaller:**

- **A broken edge file takes CKAuth down.** That's why [Part A step 4](#4-add-the-site-to-the-edge-proxy-safely) validates before every reload.
- **The DNS change can break CKAuth's email.** Deleting the wrong record (`send.mail` (a `CNAME` to Resend's sending servers, which carries SPF and the bounce `MX`), `resend._domainkey.mail` (the DKIM `TXT`) and `_dmarc` (`TXT`)) stops sign-up and password-reset emails, quietly: the API still says "sent".
- **Same site, different origin.** `chiragdev.com` and `ckauth.chiragdev.com` count as the *same site* to a browser, so CKAuth's `SameSite=Lax` cookies don't stop requests coming from this site. CKAuth's cookies are host-only (no `Domain=`), so this site never receives them, and CORS stops it from reading CKAuth's responses. This only matters if someone can run script on `chiragdev.com`. The strict CSP and Trusted Types make that hard, and anyone who can upload files to `/opt/chiragdev/site` already holds the `deploy` key, which is worse.
- **Shared CPU and memory.** The web container is capped at 0.25 CPU and 64 MB, so it can't starve CKAuth. The edge Caddy is shared, so a traffic spike here also loads CKAuth's proxy ([Part D](#part-d-adding-a-cdn-later) is the long-term answer).
- **Let's Encrypt limits.** A failed certificate attempt for `chiragdev.com` doesn't block renewals for `ckauth.chiragdev.com`: the failure limit counts each name separately. The weekly limit on new certificates is shared across the whole of `chiragdev.com`, but it's far above what two sites use.

## Part A: First-time setup

### 1. Point the domain at the VPS

In Hostinger's DNS editor for `chiragdev.com` (hPanel → Domains → DNS / Nameservers):

1. **Replace the parking `A` record on `@`** (the bare domain) with one pointing at the VPS. An `A` record maps a name to an IPv4 address:

   | Type | Name | Points to | TTL |
   |---|---|---|---|
   | A | `@` | `203.0.113.10` | 3600 |

2. **Leave `www` as it is:** a `CNAME` (an alias) on `www` pointing to `chiragdev.com`. It follows the bare domain, so it reaches the VPS with no change, and a future IP change is one edit. hPanel refuses to add an `A` record on `www` while that `CNAME` exists, because a name with a `CNAME` can't have any other record. If `www` was ever deleted, add the `CNAME` back (Name `www`, Target `chiragdev.com`).

3. **Don't touch anything else.** `ckauth` (the CKAuth site) and CKAuth's email records for Resend must stay exactly as they are: `send.mail` (a `CNAME` to Resend's sending servers, which carries SPF and the bounce `MX`), `resend._domainkey.mail` (the DKIM `TXT`) and `_dmarc` (`TXT`). Checked 18 Nov 2026: Resend shows the domain as verified.

💻 Wait until both names answer with the VPS's address. It's usually minutes, occasionally a few hours:
```bash
dig +short chiragdev.com
dig +short www.chiragdev.com
```
Do this **before** step 4. Caddy asks Let's Encrypt for a certificate as soon as the site file loads, and Let's Encrypt limits how many failed attempts it allows.

### 2. Make the folder on the VPS

🖥️ Like `/opt/ckauth`, the folder belongs to the `deploy` group and is **setgid** (new files inherit the folder's group). So you and the CI deploy user can both update it. `sudo` asks for `chirag`'s password, so run this step yourself in an interactive `ssh vps`:
```bash
sudo mkdir -p /opt/chiragdev/site /opt/chiragdev/conf
sudo chgrp -R deploy /opt/chiragdev
sudo chmod -R 2775 /opt/chiragdev
```

### 3. Upload the config and the site, and start the container

💻
```bash
scp deploy/compose.yml vps:/opt/chiragdev/compose.yml
scp deploy/conf/Caddyfile vps:/opt/chiragdev/conf/Caddyfile
npm run deploy
```
🖥️
```bash
cd /opt/chiragdev && docker compose up -d
docker compose ps        # web should say "running"
```

### 4. Add the site to the edge proxy, safely

The edge Caddy serves **every** site on the VPS, CKAuth included. So the new site file is checked on its own first, and the proxy only reloads once the full config validates.

💻
```bash
scp deploy/chiragdev.caddy vps:/tmp/chiragdev.caddy
```
🖥️
```bash
# 1) check the file alone, in a throwaway container
docker run --rm -v /tmp/chiragdev.caddy:/c:ro caddy:2-alpine caddy validate --adapter caddyfile --config /c

# 2) put it in place, then check the whole edge config; if this fails, remove the file again before anything reloads
cp /tmp/chiragdev.caddy /opt/edge/sites/chiragdev.caddy.tmp && mv /opt/edge/sites/chiragdev.caddy.tmp /opt/edge/sites/chiragdev.caddy
docker compose -f /opt/edge/compose.yml exec -T caddy caddy validate --config /etc/caddy/Caddyfile \
  || { rm /opt/edge/sites/chiragdev.caddy; echo "invalid: removed"; }

# 3) reload: no downtime, existing sites keep running
docker compose -f /opt/edge/compose.yml exec -T caddy caddy reload --config /etc/caddy/Caddyfile
```
Copying under a temporary name and then renaming (`mv`) makes the file appear complete in one step. It also works whichever of `chirag` or `deploy` owns the old file, the same rule CKAuth's scripts follow.

### 5. Check it

💻
```bash
curl -sI https://chiragdev.com | head -n 1                 # HTTP/2 200
curl -sI https://chiragdev.com/made-up-page | head -n 1    # HTTP/2 404: unknown pages are real 404s
curl -sI https://www.chiragdev.com | grep -i location      # https://chiragdev.com/
curl -sI https://chiragdev.com | grep -i content-security  # the CSP header is there
curl -s https://chiragdev.com/llms.txt | head -n 3          # the summary for AI assistants
curl -s https://chiragdev.com/.well-known/security.txt       # where to report a security problem
```
Then open the site on your phone, and paste the link into a LinkedIn or WhatsApp message to see the link preview (`og.png`).

## Part B: Updating the site

**Any change to content or design** (text in `src/data/site.ts`, styles, a new blog post, new images): open a pull request. Once GitHub Actions is set up ([Part C item 2](#part-c-later-upgrades)), merging it to `main` deploys it. Before that, or to deploy by hand:
```bash
npm run deploy     # builds, checks, uploads; live on the next page load
```
Either way the GitHub calendar refreshes too, because it's fetched during the build.

GitHub Actions only uploads `dist/`. Changes to the files in `deploy/` still need the manual steps below.

**Changing a security header or the domain setup** (`deploy/chiragdev.caddy`): first run `npm run build && npm run check:csp`. It loads the built site in Chromium with the exact `Content-Security-Policy` from that file and fails if the browser blocks anything. Then repeat [Part A, step 4](#4-add-the-site-to-the-edge-proxy-safely). Always validate before the reload.

**Changing the web container** (`deploy/compose.yml` or `deploy/conf/Caddyfile`):
```bash
scp deploy/compose.yml vps:/opt/chiragdev/compose.yml
scp deploy/conf/Caddyfile vps:/opt/chiragdev/conf/Caddyfile
ssh vps 'cd /opt/chiragdev && docker compose up -d && docker compose restart web'
```
`up -d` applies changes to `compose.yml`. `restart` makes Caddy re-read its config.

**Rolling back** to an earlier version needs commits, so commit every deploy you might want to return to:
```bash
git switch --detach <commit>   # the version you want back
npm run deploy
git switch main
```

## Part C: Later upgrades

Planned, in roughly this order. None of them change the setup above, only how it's triggered.

1. ~~**New logo, icons and link-preview image**~~: done 11 Nov 2026 ("Point"). To change them again: edit `scripts/generate-assets.mjs`, run `npm run assets`, then `npm run deploy`. Browsers cache favicons hard, so check in a private window.
2. **Deploy from GitHub Actions** (CI: commands GitHub runs for you on every push). The workflow is written, in `.github/workflows/site.yml`, but **not set up yet**. Every pull request runs `npm run check:pr`. A merge to `main` runs it again, uploads the exact `dist/` that passed to `/opt/chiragdev/site/` with `rsync` as the `deploy` user (never `chirag`), then checks the live site: a 200 on `/`, a real 404 on a made-up path, the security headers, and no `Server` header. To turn it on, after the site is live:
   1. 💻 Make a key for this repo only, with no passphrase (CI can't type one): `ssh-keygen -t ed25519 -C chiragdev-ci -f ~/.ssh/chiragdev-ci -N ''`
   2. 🖥️ Add `~/.ssh/chiragdev-ci.pub` to `/home/deploy/.ssh/authorized_keys` (needs `sudo`). Read [the risks](#sharing-the-vps-with-ckauth-the-risks) first: this key can do whatever `deploy` can.
   3. 💻 `ssh-keyscan -t ed25519 203.0.113.10`, and compare its fingerprint with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` run on the VPS. If they match, that line is the pinned host key.
   4. On GitHub: Settings → Environments → **New environment** `production`. Add the secrets `VPS_SSH_KEY` (the private key file's contents), `VPS_KNOWN_HOSTS` (the line from step 3) and `VPS_HOST` (the IP address).
   5. Add the environment variable `DOMAIN` = `chiragdev.com`. Until it's set, the deploy job skips, so pushes before go-live don't fail. Then delete the private key from your computer: GitHub holds the only copy it needs.

   A rollback is a revert PR: merging it deploys the older version. The workflow can also be run by hand from the Actions tab.
3. **A nightly rebuild** (a scheduled GitHub Actions run), so the commit calendar updates without a manual deploy. Built: the `schedule` in `.github/workflows/site.yml` runs at 02:00 New Delhi time, but it only runs the checks until item 2 sets `DOMAIN` and the deploy job turns on.
4. **Google Search Console:** verify `chiragdev.com` with a DNS `TXT` record (it covers `ckauth.chiragdev.com` too) and submit `https://chiragdev.com/sitemap.xml`.
5. **A CDN in front of the site**, when the numbers say so: see [Part D](#part-d-adding-a-cdn-later).

## Part D: Adding a CDN (later)

A **CDN** (content delivery network) keeps copies of the site on servers around the world, so a visitor downloads it from a nearby city instead of from the VPS. The site is static, so it's an easy fit. **It isn't needed yet:** Lighthouse scores performance at 100, and today's only flag is about 440 ms of render-blocking on simulated slow mobile, mostly network round trips to one server.

### When to do it

Add a CDN when real visitors show a need, not before. Each step adds a dependency and settings to keep right. Good triggers:

- Google Search Console's **Core Web Vitals** report (real Chrome users, the "75th percentile" visitor) shows LCP over 2.5 s on mobile, or
- a large share of visitors comes from far from the VPS's data centre, or
- the site gets a traffic spike, like a post doing well, and the VPS shares its CPU with CKAuth.

### Step 0: the free wins first (no CDN)

These cut bytes and round trips with no new service. Do them before choosing a CDN:

1. **Pre-compressed files:** compress `dist/` with Brotli and zstd at build time, then serve them with Caddy's `file_server { precompressed br zstd gzip }` in `deploy/conf/Caddyfile`. The edge then skips compressing on every request, and Brotli files are smaller than on-the-fly gzip.
2. **HTTP/3** is already on: the edge Caddy listens on `443/udp`, which cuts connection setup on mobile networks.
3. Re-measure (Lighthouse, then Search Console a few weeks later) before going further.

### The options

| | **A · Cloudflare (proxy in front)** | **B · Bunny CDN for assets only** | **C · Stay on the VPS, tuned** |
|---|---|---|---|
| What changes | DNS moves to Cloudflare; `chiragdev.com` is "proxied" (orange cloud), so every request goes through Cloudflare first | An `assets.chiragdev.com` pull zone serves `/_astro/*` and `/fonts/*`; HTML still comes from the VPS | Nothing new; Step 0 only |
| Speed gain | Biggest: HTML and assets from a nearby city, plus a free firewall and DDoS protection | Medium: heavy files nearby, but the first HTML request still travels to the VPS | Small |
| Cost | Free plan is enough | Pay per GB, cents a month at this size | Free |
| Effort and risk | Moving DNS touches **every** record, CKAuth's and the email ones included (see the cautions below) | Astro's `build.assetsPrefix`, a CSP change (`script-src`, `style-src`, `font-src` gain the CDN host), and CORS for fonts | None |
| Also enforces the AI-training opt-out | **Yes:** its bot settings can *block* training crawlers at the edge, not just ask them via robots.txt | No | No |

**Recommendation:** Step 0 now, since it's cheap and useful today. Then **A · Cloudflare** when a trigger above fires: it's the largest gain and free, and it turns the robots.txt training opt-out (which crawlers can ignore) into a real block.

### Cautions for option A (Cloudflare)

Each of these breaks something specific if missed. Check them all during the move:

- **Copy every DNS record before switching nameservers:** `@`, `www`, `ckauth`, `send.mail` (a `CNAME` to Resend's sending servers, which carries SPF and the bounce `MX`), `resend._domainkey.mail` (the DKIM `TXT`) and `_dmarc` (`TXT`), and any other `TXT` record (the Search Console token). A missing one breaks CKAuth or its emails.
- **Leave `ckauth` "DNS only" (grey cloud)** unless CKAuth is changed to match. CKAuth sets Express's `trust proxy` to **1 hop** (the edge Caddy, `src/app/index.ts`), and `req.ip` drives its per-IP rate limits, the IP saved on each session, and its request logs. Behind Cloudflare there are two hops, so `req.ip` would become a Cloudflare address: every visitor would share one rate-limit bucket. Proxying `ckauth` first needs `trust proxy` raised to 2 (only safe if the VPS accepts web traffic from Cloudflare's IP ranges alone), or reading `CF-Connecting-IP`.
- **SSL/TLS mode: "Full (strict)".** Caddy keeps its own Let's Encrypt certificate, and Cloudflare checks it. Never use "Flexible": it sends traffic to the VPS unencrypted, and loops with Caddy's HTTPS redirect.
- **Turn off anything that injects scripts into the page:** Email Address Obfuscation (it rewrites the `mailto:` link with an inline script), Rocket Loader, automatic Web Analytics, and "Auto Minify" if offered. They break the strict CSP and Trusted Types, and `npm run check:csp` can't see them because they're added at Cloudflare. After the switch, check the live site's browser console for CSP errors.
- **Caching HTML:** by default Cloudflare caches only files like CSS and fonts, not HTML. Add a Cache Rule for HTML with a short edge time-to-live, and purge the cache at the end of `npm run deploy` with Cloudflare's API (a scoped API token in an environment variable, never in the repo). Otherwise visitors see the old site for a while.
- **Real visitor IPs in logs:** Caddy will log Cloudflare's addresses unless the edge Caddyfile sets `trusted_proxies` to Cloudflare's published IP ranges.
- **Bot settings:** turn on blocking for AI-training crawlers, but keep search and answer crawlers (OAI-SearchBot, Claude-SearchBot, PerplexityBot) allowed, to match `robots.txt`.
- Keep the security headers in `deploy/chiragdev.caddy`. Cloudflare passes them through, so there's one source of truth.

### Checks after any CDN change

```bash
curl -sI https://chiragdev.com | grep -iE 'server|cf-cache-status|content-security|strict-transport'
curl -sI https://chiragdev.com/made-up-page | head -n 1      # still a real 404
curl -s https://chiragdev.com/robots.txt | grep -A1 GPTBot     # training opt-out still served
```
Then load the site with the browser's developer tools open (no CSP errors in the console), and re-run Lighthouse.

## Troubleshooting

| Symptom | Likely cause | Check |
|---|---|---|
| Browser says the certificate is invalid, or the connection fails | DNS doesn't point at the VPS yet, so Caddy couldn't get a certificate | `dig +short chiragdev.com`; on the VPS, `docker compose -f /opt/edge/compose.yml logs caddy \| tail -50` |
| `502 Bad Gateway` | The web container isn't running, or isn't on the `edge` network | 🖥️ `cd /opt/chiragdev && docker compose ps`, then `docker compose logs web` |
| Old version still showing | Browser cache (HTML revalidates, so a normal reload is enough), or the deploy failed | Read the end of `npm run deploy`'s output; `curl -s https://chiragdev.com \| grep -o '<title>.*</title>'` |
| Every page is a 404 | The upload went to the wrong folder | 🖥️ `ls /opt/chiragdev/site` should list `index.html` |
| `npm run deploy` fails before uploading | The build check found a problem (title length, inline style, broken link…) | The message names the page and the rule |
