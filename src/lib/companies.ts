import {
  COMPANY_LIST,
  NETWORK_NAMES,
  companyForPath,
  type Company,
  type CompanyKey,
  type Network,
} from '../config/companies';
import { SITE } from '../config/site';
import { mailIcon, phoneIcon, socialIcons, waIcon } from './icons';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const PILL = 'nw-co__soon';

/** The company's own social profiles: links, or a plain "coming soon" line. Never a dead link. */
function socials(c: Company): string {
  const entries = Object.entries(c.socials) as Array<[Network, string | null]>;
  if (!entries.length) return `<p class="nw-co__note">${esc(c.socialNote ?? '')}</p>`;
  const live = entries.filter(([, href]) => href);
  const soon = entries.filter(([, href]) => !href).map(([n]) => NETWORK_NAMES[n]);
  const links = live.length
    ? `<ul class="nw-co__social" role="list">${live
        .map(([n, href]) => `<li><a href="${esc(href!)}" rel="me noopener" aria-label="${esc(c.name)} on ${NETWORK_NAMES[n]}" title="${NETWORK_NAMES[n]}">${socialIcons[n]}</a></li>`)
        .join('')}</ul>`
    : '';
  const list = soon.length > 1 ? `${soon.slice(0, -1).join(', ')} and ${soon.at(-1)}` : soon[0];
  return links + (soon.length ? `<p class="nw-co__note">${list} <span class="${PILL}">Coming soon</span></p>` : '');
}

function contact(c: Company): string {
  const email = c.email
    ? `<a href="mailto:${c.email}">${c.email}</a>`
    : `<span>Email <span class="${PILL}">Coming soon</span></span>`;
  return `<ul class="nw-co__contact" role="list">
<li>${phoneIcon}<a href="tel:${SITE.phone.tel}">${SITE.phone.display}</a></li>
<li>${mailIcon}${email}</li>
</ul>`;
}

interface Options {
  /** Dark background: light logos. */
  dark?: boolean;
  services?: boolean;
  contacts?: boolean;
  /** Call and WhatsApp buttons. */
  actions?: boolean;
  /** Marks the company whose page this is. */
  current?: CompanyKey;
}

/** One card per company, each with its own logo, contacts and social profiles. */
export function companyCards({ dark, services, contacts, actions, current }: Options = {}): string {
  const cards = COMPANY_LIST.map((c) => {
    const text = `Hello ${c.name}, `;
    return `<li class="nw-co${current === c.key ? ' is-current' : ''}">
<h3 class="nw-co__name"><img src="${dark ? c.logo.onDark : c.logo.onLight}" alt="${esc(c.name)}" width="184" height="34" loading="lazy" decoding="async"></h3>
<p class="nw-co__role">${esc(c.role)}</p>
${services || actions ? `<p class="nw-co__summary">${esc(c.summary)}</p>` : ''}
${services ? `<ul class="nw-co__services" role="list">${c.services.map((s) => `<li><a href="${s.href}">${esc(s.label)}</a></li>`).join('')}</ul>` : ''}
${contacts ? contact(c) : ''}
<div class="nw-co__foot"><span class="nw-co__k">${c.socialNote ? 'Social media' : `Follow ${esc(c.name)}`}</span>${socials(c)}</div>
${actions ? `<div class="nw-team__actions"><a class="nw-btn nw-btn--primary nw-team__btn" href="tel:${SITE.phone.tel}" aria-label="Call ${esc(c.name)}">Call</a><a class="nw-btn nw-btn--outline nw-team__btn" href="https://wa.me/${SITE.phone.whatsapp}?text=${encodeURIComponent(text)}" aria-label="WhatsApp ${esc(c.name)}" rel="noopener">${waIcon}WhatsApp</a></div>` : ''}
</li>`;
  }).join('\n');
  return `<ul class="nw-cos${dark ? ' nw-cos--dark' : ''}" role="list">\n${cards}\n</ul>`;
}

/** Tokens for src/lib/brand.ts, used by the home, about and contact pages. */
export const COMPANY_TOKENS: Record<string, string> = {
  '{{COMPANIES_SERVICES}}': companyCards({ services: true }),
  '{{COMPANIES_FULL}}': companyCards({ services: true, contacts: true }),
  '{{COMPANIES_CONTACT}}': companyCards({ contacts: true, actions: true }),
  /** "A and B at x@y.z" for running text: companies that share an address are named together. */
  '{{COMPANY_EMAILS}}': [...new Set(COMPANY_LIST.flatMap((c) => c.email ?? []))]
    .map((email) => `${COMPANY_LIST.filter((c) => c.email === email).map((c) => c.name).join(' and ')} at ${email}`)
    .join(', or '),
};

/** Puts the company's logo under the breadcrumbs of its own service pages. */
export function withCompanyMark(html: string, path: string): string {
  const c = companyForPath(path);
  if (!c || !html.includes('nw-pagehead__copy')) return html;
  const at = html.indexOf('</ol></nav>');
  if (at < 0) return html;
  const end = at + '</ol></nav>'.length;
  return `${html.slice(0, end)}<p class="nw-co-mark"><img src="${c.logo.onDark}" alt="${esc(c.name)}" width="184" height="34" decoding="async"></p>${html.slice(end)}`;
}
