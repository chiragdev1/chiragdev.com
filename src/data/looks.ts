// design lab: candidate looks share one set of markup and differ only in css (`:root[data-look=…]`).
// production renders `look`; the others are only reachable at /lab/<id>/ under `astro dev`.
// to try a new look: add it here, add its token blocks to global.css, compare at /lab/<id>/, keep the winner.
// history: 11 Nov 2026, "A+C · Night draft" beat "A · Blueprint" (paper and blue ink / cyanotype at night).

export const looks = [
  { id: 'nightdraft', name: 'A+C · Night draft', note: 'Blueprint layout in warm ember ink; at night, a starfield.' },
] as const;

export type LookId = (typeof looks)[number]['id'];

export const look: LookId = 'nightdraft';
