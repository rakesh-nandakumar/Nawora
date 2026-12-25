import { SITE } from '../config/site';

/** Ensures a path starts and ends with '/'. */
export function normalizePath(path: string): string {
  if (!path) return '/';
  let p = path.startsWith('/') ? path : `/${path}`;
  const [clean] = p.split(/[?#]/);
  if (!clean.endsWith('/') && !/\.[a-z0-9]+$/i.test(clean)) p += '/';
  return p;
}

export function absolute(path = '/'): string {
  if (/^https?:\/\//.test(path)) return path;
  return SITE.url + (path.startsWith('/') ? path : `/${path}`);
}

/** 'home', 'about', 'services-web-development' */
export function ogSlug(path: string): string {
  if (path === '/') return 'home';
  return path.replace(/^\/|\/$/g, '').replaceAll('/', '-');
}

/** Path of the generated Open Graph card for a page. */
export function ogImage(path: string): string {
  return `/og/${ogSlug(path)}.png`;
}

/**
 * The Answer Hub category lists the same guides as /blog/. It stays for visitors, but only /blog/
 * is offered to search engines, so the two do not compete.
 */
export const isDuplicate = (path: string): boolean => path.startsWith('/category/');

/** Absolute schema @id for a page fragment: pageUrl + '#webpage'. */
export function pageId(path: string, fragment: string): string {
  return `${absolute(path)}#${fragment}`;
}

export function isExternal(href: string): boolean {
  return /^(https?:)?\/\//.test(href) && !href.startsWith(SITE.url);
}

export function formatDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
