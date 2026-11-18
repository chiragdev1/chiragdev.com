import type { APIRoute } from 'astro';
import { site, now } from '../data/site';
import { getPosts } from '../lib/posts';

export const GET: APIRoute = async () => {
  const posts = await getPosts();
  // only pages that are meant to be indexed: the blog index joins once it has a post
  // (an empty "no posts yet" page is thin content, and it's noindex until then)
  const entries = [
    { path: '/', lastmod: new Date(now.updated) as Date | undefined },
    ...(posts.length > 0 ? [{ path: '/blog/', lastmod: posts[0].data.updatedDate ?? posts[0].data.pubDate }] : []),
    ...posts.map((p) => ({ path: `/blog/${p.id}/`, lastmod: p.data.updatedDate ?? p.data.pubDate })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (e) =>
      `  <url><loc>${new URL(e.path, site.url).href}</loc>${
        e.lastmod ? `<lastmod>${e.lastmod.toISOString().slice(0, 10)}</lastmod>` : ''
      }</url>`,
  )
  .join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
