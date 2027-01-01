import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../../config/site';
import { companyForPath } from '../../config/companies';
import { brand } from '../../lib/brand';
import { ogSlug } from '../../lib/urls';
import { TOOLS, TOOLS_PATH, toolPath } from '../../lib/tools';
import { APPLY_PATH, CAREERS_PATH, VACANCIES_PATH, openVacancies, vacancyPath } from '../../lib/careers';

export async function getStaticPaths() {
  // Blog posts share their thumbnails instead (public/images/posts/).
  const [pages, solutions] = await Promise.all([getCollection('pages'), getCollection('solutions')]);
  const roles = await openVacancies();
  const careers = [
    { path: CAREERS_PATH, title: `Careers at ${SITE.name}` },
    { path: VACANCIES_PATH, title: `Open vacancies at ${SITE.name}` },
    { path: APPLY_PATH, title: `Apply for a role at ${SITE.name}` },
    ...roles.map((v) => ({ path: vacancyPath(v), title: `We're hiring: ${v.data.title}` })),
  ];
  const extras = [
    { path: '/press/', title: `Press and brand assets: ${SITE.name}` },
    { path: TOOLS_PATH, title: 'Free business tools for Sri Lanka' },
    ...TOOLS.map((t) => ({ path: toolPath(t), title: t.h1 })),
  ];
  return [
    ...[...pages, ...solutions].map((entry) => ({
      params: { slug: ogSlug(entry.data.path) },
      props: { title: brand(entry.data.title, entry.data.path), pagePath: entry.data.path },
    })),
    ...[...careers, ...extras].map((c) => ({
      params: { slug: ogSlug(c.path) },
      props: { title: c.title, pagePath: c.path },
    })),
  ];
}

const FONT_DIR = path.resolve('scripts/brand/fonts');
const fonts = [
  {
    name: 'Archivo',
    data: fs.readFileSync(path.join(FONT_DIR, 'Archivo-Variable.ttf')),
    weight: 400 as const,
    style: 'normal' as const,
  },
  {
    name: 'Archivo',
    data: fs.readFileSync(path.join(FONT_DIR, 'Archivo-Variable.ttf')),
    weight: 700 as const,
    style: 'normal' as const,
  },
  {
    name: 'IBM Plex Mono',
    data: fs.readFileSync(path.join(FONT_DIR, 'IBMPlexMono-Medium.ttf')),
    weight: 500 as const,
    style: 'normal' as const,
  },
];

type Style = Record<string, string | number>;
type VNode = { type: string; props: { style?: Style; children?: unknown } };

const el = (type: string, style: Style, children?: unknown): VNode => ({
  type,
  props: { style, ...(children !== undefined ? { children } : {}) },
});

/** Greedy word wrap. Satori does not reliably wrap text inside flex boxes. */
function wrap(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function card(title: string, pagePath: string): VNode {
  const owner = companyForPath(pagePath);
  const clipped = title.length > 120 ? `${title.slice(0, 117).trimEnd()}…` : title;
  const fontSize = clipped.length > 100 ? 44 : clipped.length > 60 ? 52 : 64;
  const lines = wrap(clipped, Math.floor(1056 / (fontSize * 0.56)));
  return el(
    'div',
    {
      width: '1200px',
      height: '630px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 72px',
      backgroundColor: '#0B0B0B',
      backgroundImage: 'linear-gradient(120deg, #0B0B0B 0%, #171515 55%, #4A0710 100%)',
      color: '#F5F2ED',
    },
    [
      el('div', { display: 'flex', alignItems: 'center', gap: '18px' }, [
        el('div', {
          width: '16px',
          height: '16px',
          borderRadius: '999px',
          backgroundColor: '#B3121F',
          display: 'flex',
        }),
        el('div', { display: 'flex', alignItems: 'baseline', gap: '14px' }, [
          el(
            'span',
            {
              fontFamily: 'Archivo',
              fontSize: '38px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              lineHeight: 1,
            },
            'Nawora'
          ),
          el(
            'span',
            {
              fontFamily: 'IBM Plex Mono',
              fontSize: '13px',
              fontWeight: 500,
              letterSpacing: '0.22em',
              color: 'rgba(245,242,237,0.74)',
            },
            (owner ? owner.name.replace('Nawora ', '') : 'Group of Companies').toUpperCase()
          ),
        ]),
      ]),
      el('div', { display: 'flex', flexDirection: 'column', gap: '26px' }, [
        el('div', { width: '96px', height: '5px', backgroundColor: '#B3121F', display: 'flex' }),
        el(
          'div',
          { display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' },
          lines.map((line) =>
            el(
              'span',
              {
                fontFamily: 'Archivo',
                fontWeight: 700,
                fontSize: `${fontSize}px`,
                lineHeight: 1.1,
                letterSpacing: '-0.02em',
                display: 'flex',
              },
              line
            )
          )
        ),
      ]),
      el('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }, [
        el(
          'div',
          {
            fontFamily: 'IBM Plex Mono',
            fontSize: '14px',
            fontWeight: 500,
            letterSpacing: '0.22em',
            color: 'rgba(245,242,237,0.7)',
            display: 'flex',
          },
          SITE.slogan.toUpperCase()
        ),
        el(
          'div',
          {
            fontFamily: 'IBM Plex Mono',
            fontSize: '14px',
            fontWeight: 500,
            color: 'rgba(245,242,237,0.5)',
            display: 'flex',
            maxWidth: '58%',
            textAlign: 'right',
          },
          (() => {
            const full = `${new URL(SITE.url).hostname}${pagePath}`;
            return full.length > 64 ? `${full.slice(0, 61)}…` : full;
          })()
        ),
      ]),
    ]
  );
}

export const GET: APIRoute = async ({ props }) => {
  const { title, pagePath } = props as { title: string; pagePath: string };
  const svg = await satori(card(title, pagePath), { width: 1200, height: 630, fonts });
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
