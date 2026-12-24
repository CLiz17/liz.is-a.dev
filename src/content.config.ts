import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      line: z.string(), // the one line under the cover
      summary: z.string(), // shown on phones and in search results
      area: z.enum(['devops', 'research', 'hardware']),
      year: z.string().optional(),
      order: z.number(),
      tools: z.string(),
      links: z.array(z.object({ label: z.string(), href: z.url() })).default([]),
      // Either a photo, or the name of a drawing in Cover.astro
      photo: image().optional(),
      photoAlt: z.string().default(''),
      photoFit: z.enum(['cover', 'contain']).default('cover'),
      photoGround: z.string().default('#000'),
      drawing: z.enum(['drift', 'cost', 'tracking']).optional(),
      // Drafts show while developing but are left out of the published site
      draft: z.boolean().default(false),
    }),
});

export const collections = { projects };
