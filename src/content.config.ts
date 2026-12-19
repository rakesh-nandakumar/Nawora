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

const solutions = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/solutions' }),
  schema: pageSchema,
});

/**
 * Open roles on /careers/vacancies/. One JSON file per role; the file name is
 * the URL slug. Set "open": false (or let "closes" pass) to take a role down:
 * it disappears from every list, page, sitemap and feed at the next build.
 */
const vacancies = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/vacancies' }),
  schema: z.object({
    title: z.string(),
    /** Short reference applicants quote in the email subject, e.g. NW-ENG-01. */
    ref: z.string(),
    department: z.enum([
      'Engineering',
      'Product & design',
      'Implementation & support',
      'Printing & design',
      'Marketing',
      'Sales',
    ]),
    type: z.enum(['Full-time', 'Part-time', 'Contract', 'Internship']),
    workplace: z.enum(['On-site', 'Hybrid', 'Remote']),
    location: z.string().default('Sri Lanka'),
    experience: z.string(),
    /** ISO dates (YYYY-MM-DD). */
    posted: z.string(),
    closes: z.string().optional(),
    open: z.boolean().default(true),
    summary: z.string(),
    responsibilities: z.array(z.string()).min(1),
    requirements: z.array(z.string()).min(1),
    niceToHave: z.array(z.string()).default([]),
  }),
});

export const collections = { pages, posts, solutions, vacancies };
