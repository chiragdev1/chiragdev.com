import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  // Files starting with "_" (e.g. _template.md) are never published.
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/blog' }),
  schema: z.object({
    // Rendered as "Chirag Arora · <title>", which must land at 50–60 chars for search results.
    title: z.string().min(35, 'Title must be 35–45 chars').max(45, 'Title must be 35–45 chars'),
    description: z.string().min(140, 'Description must be 140–160 chars').max(160, 'Description must be 140–160 chars'),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
