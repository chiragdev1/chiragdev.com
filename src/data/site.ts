/**
 * All site content lives here. Edit this file, rebuild, done.
 * Empty strings / empty arrays hide their section, so nothing half-finished ships.
 */

export const site = {
  url: 'https://chiragdev.com',
  name: 'Chirag Arora',
  role: 'Backend-focused full-stack developer',
  email: 'chiragaroradev@gmail.com',
  github: 'https://github.com/chiragdev1',
  linkedin: 'https://www.linkedin.com/in/chiragdev/',
  x: 'https://x.com/ChiragA49518741',
  /** Path under /public, e.g. '/chirag-arora-resume.pdf'. Empty hides the link. */
  resume: '',
  /** e.g. 'New Delhi, India · open to remote'. Empty hides it. */
  location: 'New Delhi, India · open to remote',
  openTo: 'Full-time backend or full-stack roles',
} as const;

/** The hero: one sentence, then one line of proof. */
export const hero = {
  headline: ['I build the parts', 'users never see.'],
  lead: 'Hi, I’m Chirag. I like the quiet half of software: the API behind the button, the database behind the API, and the server it all runs on. I build those parts, ship them, and look after them once they’re live.',
};

/** "Now": what this month looks like. Update it monthly; the date shows how fresh it is. */
export const now = {
  updated: '2026-11-11',
  items: [
    'Building Sign in with CKAuth, so other websites can let people log in with a CKAuth account. It’s the most security-heavy code I’ve written, so I’m taking it slowly.',
    'Going back through CKAuth line by line, until I can explain every decision without looking.',
    'Turning what CKAuth taught me into my first posts here.',
  ],
};

export type Principle = { rule: string; detail: string };

/** "How I work": rules each learned the hard way (from CKAuth's LEARNINGS.md). */
export const principles: Principle[] = [
  {
    rule: 'A check that can’t fail proves nothing.',
    detail: 'I break every new test on purpose once. If I’ve never seen it go red, I don’t trust it when it’s green.',
  },
  {
    rule: 'Let the database decide races.',
    detail: 'Two requests can land at the same moment. Instead of checking first and writing second, I let unique constraints and conditional updates settle it.',
  },
  {
    rule: 'Only promise what ships today.',
    detail: 'If it isn’t built, the page doesn’t claim it. A half-finished feature hides itself instead of pretending to work.',
  },
  {
    rule: 'Name the problem before the fix.',
    detail: 'First: where it is, how bad it is, and who it hits. Then at least three ways out, and why I’d pick one.',
  },
];

export type Milestone = { date: string; label: string; title: string; detail: string; href?: string; now?: boolean };

/** "Timeline": newest last, so it reads like a story. `date` is ISO (YYYY, YYYY-MM or YYYY-MM-DD). */
export const timeline: Milestone[] = [
  {
    date: '2023',
    label: '2023',
    title: 'First websites',
    detail: 'I started with HTML and CSS: small pages, and a Mondrian painting rebuilt in CSS Grid. On the side, data structures in C++.',
  },
  {
    date: '2024',
    label: '2024–25',
    title: 'JavaScript, then the full stack',
    detail: 'A currency converter, a live Markdown previewer, then dsaden, a small site for practising coding problems.',
  },
  {
    date: '2026-09-26',
    label: '26 Sep 2026',
    title: 'CKAuth’s first commit',
    href: 'https://github.com/chiragdev1/ckauth',
    detail: 'I wanted to understand sign-in properly, so I started building it myself: Express 5, TypeScript, PostgreSQL, and every token stored hashed.',
  },
  {
    date: '2026-10-21',
    label: '21 Oct 2026',
    title: 'In production on my own server',
    href: 'https://ckauth.chiragdev.com',
    detail: 'Live at ckauth.chiragdev.com, on a server I set up and hardened myself: Docker Compose behind Caddy, deployed by GitHub Actions.',
  },
  {
    date: '2026-11-02',
    label: '2 Nov 2026',
    title: 'Admin panel, devices and an audit log',
    detail: 'An admin panel, a session per device, and an activity log nobody can edit. Plus a test suite I keep above 95% line coverage.',
  },
  {
    date: '2026-11',
    label: 'Now',
    title: 'Sign in with CKAuth',
    detail: 'An OpenID Connect provider, so other sites can use CKAuth accounts. It stays in beta while I build it.',
    now: true,
  },
];

export type Link = { label: string; href: string };

export type CaseStudy = {
  name: string;
  year: string;
  summary: string;
  problem: string;
  /** Short annotations on the drawing: what makes it trustworthy. */
  decisions: { title: string; detail: string }[];
  stack: string[];
  live: string;
  repo: string;
};

export const featured: CaseStudy = {
  name: 'CKAuth',
  year: '2026',
  summary: 'Sign-in and user accounts for any website. I built it, I run it, and I keep it safe.',
  problem:
    'Authentication is easy to get subtly wrong: sessions that never end, forms that reveal who has an account, logins that let anyone keep guessing. I wanted one I’d trust with real people’s accounts, so I built it and run it myself.',
  decisions: [
    {
      title: 'Rotating sessions in httpOnly cookies',
      detail: 'A short-lived access token, a refresh token replaced on every use, a session per device. Every token is stored hashed.',
    },
    {
      title: 'Nothing reveals who has an account',
      detail: 'Sign-up, sign-in and password reset answer the same way whether or not the email exists.',
    },
    {
      title: 'Password guessing blocked',
      detail: 'Per-IP, per-email and per-user rate limits shared through Redis, and bcrypt hashing off the main thread.',
    },
    {
      title: 'An audit log that can’t be edited',
      detail: 'Every account change is recorded in the same transaction; the database itself refuses edits and deletes.',
    },
  ],
  stack: ['TypeScript', 'Express 5', 'PostgreSQL', 'Drizzle', 'Redis', 'React 19', 'Docker', 'Caddy', 'GitHub Actions'],
  live: 'https://ckauth.chiragdev.com',
  repo: 'https://github.com/chiragdev1/ckauth',
};

export type Project = {
  name: string;
  year: string;
  summary: string;
  stack: string[];
  live?: string;
  repo?: string;
};

/** Smaller work, shown as a list under the featured plate. Empty hides the list. */
export const projects: Project[] = [
  {
    name: 'dsaden',
    year: '2026',
    summary: 'A small practice site for coding problems: solve them, track progress and write your own.',
    stack: ['JavaScript', 'Node.js'],
    repo: 'https://github.com/chiragdev1/dsaden',
  },
  {
    name: 'Markdown previewer',
    year: '2025',
    summary: 'Type Markdown on one side and watch it render on the other, in real time.',
    stack: ['JavaScript', 'CSS'],
    live: 'https://markdown-previewer-225.netlify.app/',
    repo: 'https://github.com/chiragdev1/markdown-parser',
  },
  {
    name: 'Currency converter',
    year: '2024',
    summary: 'Converts between currencies, crypto included, at the latest rates.',
    stack: ['JavaScript', 'REST APIs'],
    repo: 'https://github.com/chiragdev1/currency-converter',
  },
  {
    name: 'Weather app',
    year: '2023',
    summary: 'Current weather for any city, from a public weather API.',
    stack: ['JavaScript'],
    live: 'https://weather-app225.netlify.app/',
    repo: 'https://github.com/chiragdev1/Weather-App',
  },
];

/** "Keep exploring": where a visitor can go next once they've read the page. Real links only. */
export const explore: { label: string; title: string; detail: string; cta: string; href: string }[] = [
  {
    label: 'Try it',
    title: 'Sign up on CKAuth',
    detail: 'Make an account, confirm your email, then sign in from a second browser. The new-device email should land a moment later.',
    cta: 'Open ckauth.chiragdev.com',
    href: 'https://ckauth.chiragdev.com',
  },
  {
    label: 'Read',
    title: 'Every mistake, written down',
    detail: 'LEARNINGS.md is my notebook of what went wrong: the bug, the fix, and the rule I follow now.',
    cta: 'Read the lessons',
    href: 'https://github.com/chiragdev1/ckauth/blob/main/LEARNINGS.md',
  },
  {
    label: 'Follow',
    title: 'Watch the next part get built',
    detail: 'I’m building Sign in with CKAuth in the open, and posting what works, and what broke, as I go.',
    cta: 'Follow on X',
    href: site.x,
  },
];

/** "Materials": the tools, grouped. */
export const skills: { group: string; items: string[] }[] = [
  { group: 'Languages', items: ['TypeScript', 'JavaScript', 'SQL'] },
  { group: 'Backend', items: ['Node.js', 'Express', 'REST APIs', 'Auth & sessions', 'Zod'] },
  { group: 'Data', items: ['PostgreSQL', 'Drizzle ORM', 'Redis'] },
  { group: 'Frontend', items: ['React', 'Vite', 'Tailwind CSS', 'Astro'] },
  { group: 'Ops', items: ['Docker', 'Caddy', 'GitHub Actions', 'Linux servers'] },
];

export const sameAs = [site.github, site.linkedin, site.x, featured.live];
