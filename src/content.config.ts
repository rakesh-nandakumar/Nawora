import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const link = z.object({ name: z.string(), path: z.string() });

const pageSchema = z.object({
  /** Canonical path, always with a trailing slash ('/about/'). */
  path: z.string(),
  title: z.string(),
  description: z.string().default(''),
  ogType: z.enum(['website', 'article']).default('website'),
  ogTitle: z.string().optional(),
  ogDescription: z.string().optional(),
  bodyClass: z.string().default(''),
  mainClass: z.string().default('wp-block-group is-layout-flow wp-block-group-is-layout-flow'),
  /** The original inner HTML of <main>, links and assets rewritten. */
  main: z.string(),
  styles: z.array(z.string()).default([]),
  jsonLd: z.array(z.any()).default([]),
  published: z.string().optional(),
  modified: z.string().optional(),
  featuredImage: z.string().optional(),
  h1: z.string().default(''),
  wpId: z.number().optional(),
  breadcrumbs: z.array(link).default([]),
  source: z.string().default(''),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/pages' }),
  schema: pageSchema,
});

const posts = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/posts' }),
  schema: pageSchema,
});

const portfolio = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/portfolio' }),
  schema: pageSchema,
});

const solutions = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/solutions' }),
  schema: pageSchema,
});

export const collections = { pages, posts, portfolio, solutions };
