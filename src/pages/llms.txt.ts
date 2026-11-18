// /llms.txt: the site as plain markdown for ai assistants and agentic search (the llms.txt convention:
// an h1, a one-line summary in a blockquote, then sections of facts and links). built from the same data as
// the homepage, so it can never say something the page doesn't.
import type { APIRoute } from 'astro';
import { site, hero, now, principles, timeline, featured, projects, skills } from '../data/site';
import { getPosts } from '../lib/posts';

export const GET: APIRoute = async () => {
  const posts = await getPosts();
  const lines = [
    `# ${site.name}`,
    '',
    `> ${site.role}. ${hero.headline.join(' ')} ${hero.lead.replace(/^Hi, I’m Chirag\. /, '')}`,
    '',
    `Location: ${site.location}. Open to: ${site.openTo}. Contact: ${site.email}.`,
    '',
    `## Now (updated ${now.updated})`,
    '',
    ...now.items.map((i) => `- ${i}`),
    '',
    `## Featured project: ${featured.name}`,
    '',
    `${featured.summary} ${featured.problem}`,
    '',
    `- [${featured.name}, live](${featured.live})`,
    `- [${featured.name} source code](${featured.repo})`,
    `- Stack: ${featured.stack.join(', ')}`,
    '',
    'Design decisions:',
    '',
    ...featured.decisions.map((d) => `- **${d.title}.** ${d.detail}`),
    '',
    '## Other projects',
    '',
    ...projects.map(
      (p) => `- [${p.name}](${p.live ?? p.repo}) (${p.year}): ${p.summary} Stack: ${p.stack.join(', ')}.${p.live && p.repo ? ` Source: ${p.repo}` : ''}`,
    ),
    '',
    '## How I work',
    '',
    ...principles.map((p) => `- **${p.rule}** ${p.detail}`),
    '',
    '## Timeline',
    '',
    ...timeline.map((m) => `- ${m.label}: **${m.title}.** ${m.detail}`),
    '',
    '## Skills',
    '',
    ...skills.map((g) => `- ${g.group}: ${g.items.join(', ')}`),
    '',
    ...(posts.length
      ? ['## Notes', '', ...posts.map((p) => `- [${p.data.title}](${site.url}/blog/${p.id}/): ${p.data.description}`), '']
      : []),
    '## Links',
    '',
    `- [Website](${site.url}/)`,
    `- [GitHub](${site.github})`,
    `- [LinkedIn](${site.linkedin})`,
    `- [X](${site.x})`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
