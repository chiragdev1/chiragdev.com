// the contribution calendar is fetched once, at build time, from github's public contributions page.
// building it here keeps the page free of client js and inside the strict csp (no third-party widget),
// and lets the grid be drawn in the site's own style. a nightly rebuild keeps it fresh.

export type Day = { date: string; level: 0 | 1 | 2 | 3 | 4; count: number };
export type Stats = { activeDays: number; longestStreak: number };
export type Calendar = { weeks: (Day | null)[][]; total: number; from: string; to: string; stats: Stats };

/** days must be consecutive and sorted oldest first (github's grid has no gaps). */
function stats(days: Day[]): Stats {
  let longestStreak = 0;
  let run = 0;
  for (const day of days) {
    run = day.count > 0 ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }
  return { activeDays: days.filter((d) => d.count > 0).length, longestStreak };
}

const cache = new Map<string, Promise<Calendar | null>>();

/** null when github can't be reached or the page changed shape: the section then hides itself. */
export function getCalendar(user: string): Promise<Calendar | null> {
  if (!cache.has(user)) cache.set(user, load(user));
  return cache.get(user)!;
}

async function load(user: string): Promise<Calendar | null> {
  try {
    const res = await fetch(`https://github.com/users/${encodeURIComponent(user)}/contributions`, {
      headers: { 'User-Agent': 'chiragdev.com site build' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return parse(await res.text());
  } catch (error) {
    console.warn(`[github] calendar skipped: ${(error as Error).message}`);
    return null;
  }
}

function parse(html: string): Calendar | null {
  // each day is a <td id=… data-date=… data-level=…>; its exact count is in a <tool-tip for=id>
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>\s*(\d+|No) contributions?/g)) {
    counts.set(m[1], m[2] === 'No' ? 0 : Number(m[2]));
  }

  const days: Day[] = [];
  for (const m of html.matchAll(/<td\b[^>]*ContributionCalendar-day[^>]*>/g)) {
    const tag = m[0];
    const date = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const level = Number(tag.match(/data-level="(\d)"/)?.[1]);
    const id = tag.match(/\bid="([^"]+)"/)?.[1] ?? '';
    if (!date || !(level >= 0 && level <= 4)) continue;
    days.push({ date, level: level as Day['level'], count: counts.get(id) ?? 0 });
  }
  if (days.length < 300) return null; // not a year's worth: the page changed, so hide rather than draw nonsense

  days.sort((a, b) => a.date.localeCompare(b.date));

  // columns are weeks starting on sunday, like github's own grid; the first week is padded with nulls
  const weeks: (Day | null)[][] = [];
  let week: (Day | null)[] = Array(new Date(days[0].date + 'T00:00:00Z').getUTCDay()).fill(null);
  for (const day of days) {
    week.push(day);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length) weeks.push(week);

  return {
    weeks,
    total: days.reduce((sum, d) => sum + d.count, 0),
    from: days[0].date,
    to: days[days.length - 1].date,
    stats: stats(days),
  };
}
