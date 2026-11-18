---
name: ui-change
description: Agree the direction of a chiragdev.com UI change before building it. Use for any visual redesign, new section or page look, layout or theme change, a new logo or brand image, or restyling a component (the plate, the calendar, the timeline). Not for copy edits in src/data/site.ts or a fix the user has already described exactly.
---

# A UI change, direction first

Built versions are the expensive way to find out what the user wants. On CKAuth a redesign → revert → spacing → classic cycle once cost more than the feature; on this site the logo took three rounds (11 Nov 2026). So settle the direction in text, then build.

## 1. Pin down the brief (one message, then wait)

Reply with:

- **What stays:** what you'll leave alone ("keep the Night draft tokens and the plate").
- **What changes:** the specific problem being fixed, in one line.
- **2–3 ASCII sketches**, a few lines each, of how the result could look, at phone width too if the layout differs. Label them A, B, C, mark the one you'd pick, and give one line on why.
- Any question whose answer changes what you build. Batch them all into this one message.

Then stop and wait. Don't write code until the user picks.

**Skip the sketches** when the user already described the result exactly ("make the gap 16px"): just make that change.

## 2. Build in the design lab

For a redesign or a new look, build the picked direction (plus at most one variant, if the user asked for options) as looks:

- Add an entry to `looks` in `src/data/looks.ts`. `look` (the default export) stays the shipped one.
- Its tokens go in `src/styles/global.css` as `:root[data-look='<id>']`, plus the two dark blocks the file already uses for `nightdraft` (`@media (prefers-color-scheme: dark)` with `:not([data-theme='light'])`, and `[data-theme='dark']`).
- Markup is shared (`src/components/Home.astro`); branch on the `look` prop only where the markup really differs.
- Compare at `/lab/<id>/` under `npm run dev` (lab pages never reach a production build; `check-build.mjs` fails if one does).
- Take screenshots of every look in light and dark, at 320 px and desktop width, with Chromium (playwright-core is installed), and show them before asking the user to pick.

A brand image (logo, `og.png`, banners) is the same process: sketches, then candidates rendered by `scripts/generate-assets.mjs`, then a pick. `src/components/Logo.astro` and the generator change together.

A small tweak to the shipped design doesn't need a look: edit it in place.

## 3. Rules every look must follow

- Colours are tokens in `global.css`; check light and dark. Contrast stays at WCAG AA: no opacity on text, use the muted token.
- The strict CSP holds: no inline `style=""`, no `<style>`, no inline scripts. SVG colours come from CSS classes, since `var()` isn't reliable in presentation attributes.
- The first screen's main text is visible on the first frame: animate position, never opacity from 0.
- Motion: everything sits inside `prefers-reduced-motion: no-preference`, and anything moving for more than 5 seconds needs a pause.
- Every grid has an explicit column template at every width; test at 320 px with the longest real data from `site.ts`.
- This is a person, not CKAuth: a nod to the ember accent is fine, the CKAuth crest is not.
- `npm run build` before handing it over.

## 4. After the user picks

Commit the version the user approved before trying more alternatives on top of it (LEARNINGS → Process). Then promote the winner to the default (`look` in `looks.ts`, the `themeColor` map in `src/layouts/Base.astro`), delete the losing looks (their tokens, branches and any fonts they added) and keep the lab itself, so `looks` is back to one entry. Note the pick, with the date and what it beat, in the comment at the top of `looks.ts` and in `DEVLOG.md`. End with the usual follow-up checklist marked ✅ do / ⏭️ skip.
