import type { APIRoute } from 'astro';
import { SITE } from '../config/site';

/**
 * IndexNow key file: https://<host>/<key>.txt must contain the key itself.
 * The key lives in SITE.indexnow.key; with no key no route is generated.
 */
export async function getStaticPaths() {
  return SITE.indexnow.key ? [{ params: { indexnowKey: SITE.indexnow.key } }] : [];
}

export const GET: APIRoute = () =>
  new Response(SITE.indexnow.key, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
