import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const CATEGORIES = {
  research: 'Scientific research',
  sciml: 'Scientific machine learning',
  cfd: 'CFD and fluid mechanics',
  thermal: 'Thermal and energy engineering',
  software: 'Full-stack software',
  robotics: 'Robotics and computer vision',
  'open-source': 'Open source',
  tools: 'Engineering tools',
} as const;

const table = z.object({
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  caption: z.string().optional(),
  numeric: z.array(z.number()).default([]),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      short: z.string(),
      summary: z.string(),
      section: z.enum(['research', 'engineering', 'projects']),
      group: z.string(),
      categories: z.array(z.enum(Object.keys(CATEGORIES) as [keyof typeof CATEGORIES, ...(keyof typeof CATEGORIES)[]])).min(1),
      period: z.string(),
      sort: z.string().regex(/^\d{4}-\d{2}$/),
      status: z.string(),
      /** Bespoke page under src/pages instead of the shared case-study template. */
      custom: z.boolean().default(false),
      /** false: no page of its own; the archive links to `anchor` instead. */
      page: z.boolean().default(true),
      anchor: z.string().optional(),
      featured: z.number().optional(),
      role: z.string().optional(),
      context: z.string().optional(),
      instructor: z.string().optional(),
      stack: z.array(z.string()).default([]),
      result: z.object({ value: z.string(), label: z.string() }).optional(),
      facts: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
      links: z
        .object({
          repo: z.url().optional(),
          report: z.url().optional(),
          demo: z.string().optional(),
          lab: z.string().optional(),
          more: z.array(z.object({ label: z.string(), href: z.url() })).default([]),
        })
        .default({ more: [] }),
      cover: z.object({ src: image(), alt: z.string() }).optional(),
      figures: z
        .array(
          z.object({
            src: image(),
            alt: z.string(),
            caption: z.string(),
            after: z.number().int().optional(),
          }),
        )
        .default([]),
      diagram: z.string().optional(),
      sections: z.array(z.object({ heading: z.string(), body: z.string(), table: table.optional() })).default([]),
      limitations: z.array(z.string()).default([]),
      related: z.array(z.string()).default([]),
    }),
});

export const collections = { projects };
