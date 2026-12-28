import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { htmlPages } from './content-kit/loader.ts';

const link = z.object({ name: z.string(), path: z.string() });

/**
 * Pages, posts and solutions are .html files with a settings block at the top.
 * How to edit them: src/content/README.md.
 */
const pageSchema = z.object({
  /** Canonical path, taken from the file name ('about.html' is '/about/'). */
  path: z.string(),
  title: z.string(),
  description: z.string().default(''),
  ogType: z.enum(['website', 'article']).default('website'),
  ogTitle: z.string().optional(),
  ogDescription: z.string().optional(),
  bodyClass: z.string().default(''),
  mainClass: z.string().default('wp-block-group is-layout-flow wp-block-group-is-layout-flow'),
  /** The page body, with its <nw-…> tags expanded to HTML. */
  main: z.string(),
  jsonLd: z.array(z.any()).default([]),
  published: z.string().optional(),
  modified: z.string().optional(),
  featuredImage: z.string().optional(),
  breadcrumbs: z.array(link).default([]),
});

const pages = defineCollection({
  loader: htmlPages({ base: 'src/content/pages' }),
  schema: pageSchema,
});

const posts = defineCollection({
  loader: htmlPages({ base: 'src/content/posts' }),
  schema: pageSchema,
});

const solutions = defineCollection({
  loader: htmlPages({ base: 'src/content/solutions', prefix: '/solutions/' }),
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
