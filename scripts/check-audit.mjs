// known vulnerabilities in production dependencies, with a short list of accepted ones. run by scripts/check-pr.mjs
// (or `npm run check:audit`). plain `npm audit` has no "this one is fine": one advisory with no fixed version keeps
// check:pr red forever, and a check that's always red gets ignored. so each accepted advisory is written down here
// with why it can't reach a visitor and a date to look again; anything not on the list still fails.
import { spawnSync } from 'node:child_process';

// an accepted advisory: its GHSA id, why it's safe here, and the date this entry stops counting (YYYY-MM-DD)
// css-what (17 dec 2026): astro -> svgo@4.1.0 -> css-what@^7, and the fix is css-what 8.1.0. svgo only runs at
// build time on the repo's own svg files, so no visitor input ever reaches the selector parser
const cssWhat = "css-what via svgo: parses selectors in the repo's own svgs at build time only; svgo 4.1.0 (latest) still pins css-what ^7";
const accepted = [
  { id: 'GHSA-4x64-245j-54h4', why: cssWhat, until: '2027-01-17' },
  { id: 'GHSA-2xp8-p559-r942', why: cssWhat, until: '2027-01-17' },
  { id: 'GHSA-9j36-46c5-8qff', why: cssWhat, until: '2027-01-17' },
];

// npm audit exits 1 when it finds anything, so read its json instead of its exit code
const result = spawnSync('npm', ['audit', '--omit=dev', '--json'], { encoding: 'utf8' });
let report;
try {
  report = JSON.parse(result.stdout);
} catch {
  console.error(`✗ npm audit didn't return json:\n${result.stdout}${result.stderr}`);
  process.exit(1);
}

// one entry per advisory (npm lists it under every package it reaches), at moderate or worse like before
const levels = ['moderate', 'high', 'critical'];
const found = new Map();
for (const pkg of Object.values(report.vulnerabilities ?? {})) {
  for (const via of pkg.via) {
    if (typeof via !== 'object' || !levels.includes(via.severity)) continue; // a string is "via another package"
    const id = via.url.split('/').pop();
    found.set(id, { id, severity: via.severity, title: via.title, package: via.name });
  }
}

const failures = [];
const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time (toISOString is utc)

const acceptedIds = new Set(accepted.map((a) => a.id));
// a new advisory nobody has looked at yet
for (const f of found.values()) {
  if (!acceptedIds.has(f.id)) failures.push(`${f.id} (${f.severity}, ${f.package}): ${f.title}. update it, or accept it below with a reason and a date`);
}
for (const a of accepted) {
  // an expired entry: the date forces someone to check whether a fix shipped, instead of accepting it forever
  if (a.until < today) failures.push(`${a.id}: accepted until ${a.until}, which has passed. is there a fixed version now? update, or renew the date with a reason`);
  // a stale entry: the fix shipped. left in, it would quietly accept the same advisory if it ever came back
  else if (!found.has(a.id)) failures.push(`${a.id}: accepted but npm audit no longer reports it. remove the entry`);
}

if (failures.length) {
  console.error(`✗ Audit check failed (${failures.length}):\n  ` + failures.join('\n  '));
  process.exit(1);
}
const kept = accepted.filter((a) => found.has(a.id)).map((a) => `${a.id} until ${a.until}`);
console.log(`✓ Audit check passed (${found.size} advisor${found.size === 1 ? 'y' : 'ies'}${kept.length ? `, accepted: ${kept.join(', ')}` : ''})`);
