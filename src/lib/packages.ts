import { COMPANIES } from '../config/companies';
import { SITE } from '../config/site';
import { CUSTOM_PACKAGE, MARKETING_PACKAGES } from '../data/marketing-packages';

/** Where the full price list lives. */
export const PACKAGES_PATH = '/services/digital-marketing/#packages';

const lkr = (n: number) => `${SITE.currency} ${n.toLocaleString('en-US')}`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const no = (i: number) => String(i + 1).padStart(2, '0');
const whatsApp = (text: string) => `https://wa.me/${SITE.phone.whatsapp}?text=${encodeURIComponent(text)}`;

const waIcon =
  '<svg class="nw-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
const list = (items: string[]) => `<ul class="nw-pkg__list" role="list">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
const price = (n: number) =>
  `<span class="nw-pkg__from">Starting from</span> <span class="nw-pkg__cur">${SITE.currency}</span> <strong>${n.toLocaleString('en-US')}</strong> <span class="nw-pkg__per">per month</span>`;

/** The package cards and the custom panel, for {{MARKETING_PACKAGES}}. */
function cards(): string {
  const items = MARKETING_PACKAGES.map((p, i) => {
    const ask = `Hello ${COMPANIES.media.name}, I am interested in the ${p.name} digital marketing package (${lkr(p.monthly)} per month).`;
    const terms = p.terms
      ? `<div class="nw-pkg__terms"><span class="nw-label">Longer plans</span><dl>${p.terms
          .map((t) => `<div><dt>${t.months} months</dt><dd>${lkr(t.price)}</dd></div>`)
          .join('')}</dl></div>`
      : '';
    return `<li class="nw-pkg" id="package-${p.id}">
<span class="nw-label">${no(i)}</span>
<h3 class="nw-pkg__name">${esc(p.name)}</h3>
<p class="nw-pkg__summary">${esc(p.summary)}</p>
<p class="nw-pkg__price">${price(p.monthly)}</p>
<a class="nw-btn nw-btn--outline nw-pkg__btn" href="${whatsApp(ask)}" rel="noopener" aria-label="Ask about the ${esc(p.name)} package on WhatsApp">${waIcon}Choose ${p.id === 'ai' ? 'AI Studio' : esc(p.name)}</a>
${list(p.includes)}
${terms}
</li>`;
  }).join('\n');

  const askCustom = `Hello ${COMPANIES.media.name}, I would like to discuss a custom digital marketing package.`;
  return `<ul class="nw-pkgs" role="list">
${items}
</ul>
<div class="nw-pkg-custom" id="package-${CUSTOM_PACKAGE.id}">
<div class="nw-pkg-custom__copy">
<span class="nw-label">${no(MARKETING_PACKAGES.length)}</span>
<h3 class="nw-pkg__name">${esc(CUSTOM_PACKAGE.name)}</h3>
<p>For requirements outside these packages, select the services you need and we will prepare a tailored quotation.</p>
<div class="nw-btns">
<a class="nw-btn nw-btn--primary" href="/contacts/?service=marketing#enquiry">Request a quotation</a>
<a class="nw-btn nw-btn--ghost" href="${whatsApp(askCustom)}" rel="noopener">${waIcon}Talk on WhatsApp</a>
</div>
</div>
${list(CUSTOM_PACKAGE.includes)}
</div>
<p class="nw-pkgs__note">Ad spend is not part of the package price: you set the budget and pay it directly to Meta or Google from your own account.</p>`;
}

/** Names and prices only, linking to the cards, for {{MARKETING_PACKAGES_SHORT}}. */
function short(): string {
  const page = PACKAGES_PATH.split('#')[0];
  const row = (id: string, name: string, value: string) =>
    `<li><a href="${page}#package-${id}"><span class="nw-pkgrow__name">${esc(name)}</span><span class="nw-pkgrow__price">${value}</span></a></li>`;
  return `<ul class="nw-pkgrows" role="list">
${MARKETING_PACKAGES.map((p) => row(p.id, p.name, price(p.monthly))).join('\n')}
${row(CUSTOM_PACKAGE.id, CUSTOM_PACKAGE.name, 'By quotation')}
</ul>`;
}

/**
 * Tokens for src/lib/brand.ts: the two blocks above, and every price as text ({{PKG_STARTER}} →
 * "LKR 50,000") and as a bare number for structured data ({{PKG_STARTER_RAW}} → "50000").
 */
export const PACKAGE_TOKENS: Record<string, string> = {
  '{{MARKETING_PACKAGES}}': cards(),
  '{{MARKETING_PACKAGES_SHORT}}': short(),
};
for (const p of MARKETING_PACKAGES) {
  for (const [key, n] of [[p.id, p.monthly] as const, ...(p.terms ?? []).map((t) => [`${p.id}_${t.id}`, t.price] as const)]) {
    PACKAGE_TOKENS[`{{PKG_${key.toUpperCase()}}}`] = lkr(n);
    PACKAGE_TOKENS[`{{PKG_${key.toUpperCase()}_RAW}}`] = String(n);
  }
}
