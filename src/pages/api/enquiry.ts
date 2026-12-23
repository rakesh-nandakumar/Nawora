import type { APIRoute } from 'astro';
import { companyForService } from '../../config/companies';
import { SITE } from '../../config/site';

export const prerender = false;

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 1000) {
    for (const [key, times] of hits) if (!times.some((t) => now - t < WINDOW_MS)) hits.delete(key);
  }
  return recent.length > MAX_PER_WINDOW;
}

const redirect = (to: string) =>
  new Response(null, { status: 303, headers: { Location: `${to}?enquiry=sent#enquiry` } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const get = (key: string) => String(data.get(key) ?? '').trim();
  const name = get('name').slice(0, 120);
  const company = get('company').slice(0, 160);
  const email = get('email').slice(0, 200);
  const phone = get('phone').slice(0, 40);
  const service = get('service').slice(0, 60);
  const budget = get('budget').slice(0, 40);
  const message = get('message').slice(0, 5000);
  const consent = get('consent');
  const honeypot = get('nw_website');
  const timing = Number(get('nw_t'));
  const from = get('nw_from');
  const back = /^\/[^/]/.test(from) ? from : '/contacts/';

  // Bots: the hidden field is filled, or the form was submitted impossibly fast.
  if (honeypot) return redirect(back);
  if (Number.isFinite(timing) && timing > 0 && Date.now() - timing < 2500) return redirect(back);

  const invalid: string[] = [];
  if (!name) invalid.push('name');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) invalid.push('email');
  if (!phone) invalid.push('phone');
  if (!service) invalid.push('service');
  if (!message) invalid.push('message');
  if (consent !== '1') invalid.push('consent');

  if (invalid.length) {
    return new Response(null, {
      status: 303,
      headers: { Location: `${back}?enquiry=error&fields=${invalid.join(',')}#enquiry` },
    });
  }

  const ip = clientAddress ?? request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown';
  if (rateLimited(ip)) {
    return new Response('Too many enquiries. Please try again later, or call us.', {
      status: 429,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const owner = companyForService(service);
  const ownerName = owner?.name ?? SITE.name;
  const subject = `${ownerName} enquiry: ${service}${company ? ` – ${company}` : ''} (${name})`;
  const text = [
    `Name: ${name}`,
    `Company: ${company || '—'}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    `For: ${ownerName}`,
    `Service: ${service}`,
    `Budget: ${budget || '—'}`,
    `From page: ${back}`,
    '',
    message,
  ].join('\n');

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.ENQUIRY_TO ?? owner?.email ?? SITE.email;
  const fromAddress = process.env.ENQUIRY_FROM ?? `website@${new URL(SITE.url).hostname}`;

  if (apiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `${SITE.name} website <${fromAddress}>`,
        to: [to],
        reply_to: email,
        subject,
        text,
      }),
    });
    if (!res.ok) {
      console.error('Resend failed', res.status, await res.text());
      return new Response(null, {
        status: 303,
        headers: { Location: `${back}?enquiry=error#enquiry` },
      });
    }
  } else {
    // No email credentials in this environment: log the enquiry so it is not lost silently.
    console.warn('RESEND_API_KEY is not set; enquiry not emailed:\n' + text);
  }

  return redirect(back);
};
