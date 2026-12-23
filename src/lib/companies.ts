import {
  COMPANY_LIST,
  GROUP,
  NETWORK_NAMES,
  companyForPath,
  type Company,
  type CompanyKey,
  type Network,
} from '../config/companies';
import { SITE } from '../config/site';
import { mailIcon, phoneIcon, socialIcons, waIcon } from './icons';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** The company's own social profiles. One not yet opened is a muted icon, never a dead link. */
function socials(c: Company): string {
  const entries = Object.entries(c.socials) as Array<[Network, string | null]>;
  if (!entries.length) return '';
  const items = entries
    .map(([n, href]) =>
      href
        ? `<li><a href="${esc(href)}" rel="me noopener" aria-label="${esc(c.name)} on ${NETWORK_NAMES[n]}" title="${NETWORK_NAMES[n]}">${socialIcons[n]}</a></li>`
        : `<li><span class="nw-co__off" role="img" aria-label="${esc(c.name)} on ${NETWORK_NAMES[n]}: launching soon" title="${NETWORK_NAMES[n]}: launching soon">${socialIcons[n]}</span></li>`
    )
    .join('');
  const soon = entries.every(([, href]) => !href) ? '<span class="nw-co__soon" aria-hidden="true">Launching soon</span>' : '';
  return `<div class="nw-co__follow"><ul class="nw-co__social" role="list">${items}</ul>${soon}</div>`;
}

/** A company without its own address yet is reached through the group's. */
const emailOf = (c: Company) => c.email ?? GROUP.email;

const emailLink = (c: Company) => `<a class="nw-co__email" href="mailto:${emailOf(c)}">${mailIcon}<span>${emailOf(c).replace('@', '<wbr>@')}</span></a>`;

const logo = (c: Company, dark?: boolean) =>
  `<img src="${dark ? c.logo.onDark : c.logo.onLight}" alt="${esc(c.name)}" width="184" height="34" loading="lazy" decoding="async">`;

const services = (c: Company) =>
  `<ul class="nw-co__services" role="list">${c.services.map((s) => `<li><a href="${s.href}">${esc(s.label)}</a></li>`).join('')}</ul>`;

const list = (cls: string, items: string[]) => `<ul class="${cls}" role="list">\n${items.join('\n')}\n</ul>`;

/** Home and services pages: what each company does. */
function overview(): string {
  return list('nw-cos', COMPANY_LIST.map((c) => `<li class="nw-co">
<h3 class="nw-co__name">${logo(c)}</h3>
<p class="nw-co__role">${esc(c.role)}</p>
<p class="nw-co__summary">${esc(c.summary)}</p>
${services(c)}
<a class="nw-co__more" href="${c.href}" aria-label="Explore ${esc(c.name)}">Explore <span aria-hidden="true">&rarr;</span></a>
</li>`));
}

/** Contact page: how to reach each company. */
function contacts(): string {
  return list('nw-cos', COMPANY_LIST.map((c) => `<li class="nw-co">
<h3 class="nw-co__name">${logo(c)}</h3>
<p class="nw-co__role">${esc(c.role)}</p>
<div class="nw-co__lines">
<a class="nw-co__email" href="tel:${SITE.phone.tel}">${phoneIcon}<span>${SITE.phone.display}</span></a>
${emailLink(c)}
</div>
${socials(c)}
<div class="nw-co__actions"><a class="nw-btn nw-btn--primary" href="tel:${SITE.phone.tel}" aria-label="Call ${esc(c.name)}">Call</a><a class="nw-btn nw-btn--outline" href="https://wa.me/${SITE.phone.whatsapp}?text=${encodeURIComponent(`Hello ${c.name}, `)}" aria-label="WhatsApp ${esc(c.name)}" rel="noopener">${waIcon}WhatsApp</a></div>
</li>`));
}

/** Footer: each company's address and profiles, on the dark background. */
export function companyFooter(current?: CompanyKey): string {
  return list('nw-footco', COMPANY_LIST.map((c) => `<li${current === c.key ? ' class="is-current"' : ''}>
${logo(c, true)}
${emailLink(c)}
${socials(c)}
</li>`));
}

/** About page: the group, branching into its three companies. */
function tree(): string {
  const limbs = ['M600 0C600 84 200 56 200 140', 'M600 0V140', 'M600 0C600 84 1000 56 1000 140'];
  const paths = (cls: string) => limbs.map((d, i) => `<path class="${cls}" style="--i:${i}" pathLength="1" d="${d}"/>`).join('');
  return `<div class="nw-tree">
<div class="nw-tree__root">
<img class="nw-tree__root-wide" src="${GROUP.logo.stackedOnDark}" alt="${esc(GROUP.fullName)}" width="240" height="172" loading="lazy" decoding="async">
<img class="nw-tree__root-narrow" src="${GROUP.logo.onDark}" alt="${esc(GROUP.fullName)}" width="220" height="41" loading="lazy" decoding="async">
</div>
<svg class="nw-tree__limbs" viewBox="0 0 1200 140" preserveAspectRatio="none" aria-hidden="true" focusable="false">${paths('nw-tree__limb')}${paths('nw-tree__spark')}</svg>
${list('nw-tree__branches', COMPANY_LIST.map((c, i) => `<li class="nw-tree__branch" style="--i:${i}">
<h3 class="nw-tree__name">${logo(c, true)}</h3>
<p class="nw-co__role">${esc(c.role)}</p>
<p class="nw-tree__summary">${esc(c.summary)}</p>
${services(c)}
${emailLink(c)}
${socials(c)}
</li>`))}
</div>`;
}

/** Tokens for src/lib/brand.ts, used by the home, about and contact pages. */
export const COMPANY_TOKENS: Record<string, string> = {
  '{{COMPANIES_SERVICES}}': overview(),
  '{{COMPANIES_CONTACT}}': contacts(),
  '{{GROUP_TREE}}': tree(),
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
