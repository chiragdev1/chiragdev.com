---
name: ship-pr
description: Finish work on chiragdev.com in a fresh, cheap context: docs, npm run check:pr, Conventional Commits, then PR and merge text once there's a GitHub remote. Use when the user says commit, merge, ship or prepare for PR. Pass a short summary of what was built and any decisions made as the arguments, because this skill can't see the conversation.
context: fork
agent: general-purpose
model: sonnet
---

# Ship the current work

You are finishing work on chiragdev.com, Chirag Arora's personal site (a static Astro site). You start without the conversation that built it; everything you need is in the repo, in git and in the summary below.

**What the main session says was built:**

$ARGUMENTS

## 1. Find out what changed

- Read `CLAUDE.md` (already loaded), then `DEVLOG.md` (latest entry), `ROADMAP.md` ("Next up") and skim `LEARNINGS.md`'s topics.
- `git status`. If there's a remote, `git fetch origin main`, then `git log --oneline origin/main..HEAD` and `git diff origin/main...HEAD --stat` (never local `main`, which lags when nobody pulls it). Without a remote, compare with local `main`. **Before the first commit** (`git rev-parse HEAD` fails), everything is new: read `git status` and the summary instead of a diff.
- Read the diff (or the new files) for anything the summary doesn't explain.
- The user's "commit" or "ship" means: do every applicable item below **without asking**.

## 2. Docs (only the files the change actually affects)

- `DEVLOG.md`: a dated `## <date> · <title>` entry at the bottom, opening with an **In short** line, then short bullets with what changed and why. Then read every item in `ROADMAP.md` and strike (`~~…~~: done <date>`) each one this change finishes, checked against the diff, not memory.
- `LEARNINGS.md`: each real mistake or lesson under its topic, as *what went wrong → fix → **Rule:***, with the commit hash once known. Never invent one.
- `CLAUDE.md` (current state, where things live, rules, change recipes), `README.md` (commands, editing content, "Known limitations", the one list of gaps: remove a gap once fixed), `docs/DEPLOYMENT.md` (anything about the VPS, DNS or the edge proxy).
- Docs are for beginners but professional: keep the technical term and explain it on first use.
- **Search copy:** if what the homepage says about Chirag changed (role, headline, featured project), check `title` and `description` in `src/components/Home.astro` still match it (50–60 and 140–160 characters; the build enforces the lengths, not the truth). A new headline also means `npm run assets`, which re-renders `og.png` and the social banners.

## 3. Checks

- `npm run check:pr` must pass (`scripts/check-pr.mjs`: types, build and page rules, CSP in Chromium, `npm audit`, repo rules, no `TODO(human)`). A failure follows "When to stop" below. Never silence or loosen a check.
- A new rule in CLAUDE.md gets a check in `scripts/check-repo.mjs` or `scripts/check-build.mjs`, proven to fail once on a broken input (break a scratch copy, not the repo).
- `check:csp` needs Chromium (playwright-core). If it can't launch, say so and ask the user; don't skip it silently.

## When to stop instead of carrying on

Check these in priority order; the first one that applies decides what happens. Whatever happens, you end with the developer report (step 5).

1. **A security check fails: stop everything.** That means: the CSP or Trusted Types check (`check:csp`, or a `check-repo` CSP/HSTS rule); the deploy-hardening rules for `deploy/compose.yml`; a possible secret or a non-public email address; `npm audit`; or a diff that weakens a rule in CLAUDE.md (CSP, headers, the AI-training opt-out in `robots.txt`). Don't edit, retry around it or commit; go straight to the report.
2. **A change can't easily be undone: stop everything.** For example: anything that needs a push or force-push, a change to DNS or to `/opt/edge` on the VPS, deleting history, or a URL that already exists changing or disappearing once the site is live (search engines and shared links point at it). Commit nothing; report.
3. **Any other code problem: don't fix it, don't commit.** For example: a type or build error, a page rule (title length, broken link, inline style), a diff much bigger than the summary describes. Finish the docs steps if they're safe on their own, then report.
4. **Only docs need work: your call.** Make the edits, then do **two rounds of review and rewrite**. Round 1: is everything true to the code, and nothing missing? Round 2: is it clear to a beginner, short, and in the house style? Then commit and report.

Code you write here (checks) must match the surrounding code and CLAUDE.md's conventions, with no shortcuts.

## 4. Commit

- Conventional Commits (`feat(home): …`, `fix(deploy): …`, `chore(tooling): …`), one commit per feature when the work holds several, with a body explaining *why* for any behaviour, header or deploy change.
- Commit tooling (checks, scripts, configs) on its own, separately from feature work (LEARNINGS → Process).
- **The first commit** is the whole draft: split it into a few commits by area if that reads better (tooling, deploy, site), each one building on its own.
- End each message with the attribution line from the system reminder.
- `npm run build` before every commit. Never push.

## 5. Report back (your final message is all the main session sees)

Start with one line naming the audience ("Written for: the developer, before deciding what to fix"), then the **developer report**, always, even when nothing went wrong. Write it in plain words a beginner can follow: explain each technical term in a few words the first time.

- **Outcome:** one line: shipped, stopped (and at which priority above), or partly done.
- **Problems found:** one table row per error or bug: `#`, what's wrong (in plain words), where (`file:line`), severity (critical / high / medium / low), scale (how many pages or visitors it affects), and the evidence (the failing check and a short error excerpt). **Describe problems only, no fixes, no patch hints.** The developer judges scale and severity first.
- **Best practices to learn from:** 2–5 short points, each tied to something in this change: the industry practice, why it matters, and whether this change follows it.
- **Next:** "Ask for solutions to any problem by its number; each comes with at least three ways to solve it and their trade-offs."

If nothing stopped the run, add after the report:

1. **What you did:** commits (hash + title), docs touched, the `check:pr` result.
2. **Only if there's a GitHub remote:** a **PR title** (Conventional Commits style), a **PR description** (Summary, Changes, How it was tested, Deploy notes: whether `npm run deploy` or an edge-file change is needed, Follow-ups, then `🤖 Generated with [Claude Code](https://claude.com/claude-code)`), and a **merge commit title + description** (`Merge pull request #N from chiragdev1/<branch>`, N from the GitHub API's newest issue-or-PR number plus one, never a placeholder). Put them in fenced blocks so they can be pasted. Without a remote, say that pushing to GitHub is the next step (ROADMAP).
