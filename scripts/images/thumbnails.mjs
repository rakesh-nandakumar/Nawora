/**
 * Blog thumbnails: a headline designed over each post's background picture.
 *   node scripts/images/thumbnails.mjs [slug …]
 * Backgrounds are scripts/images/backgrounds/<slug>.webp (see generate.mjs and export.mjs); the
 * layout and wording are below. Writes public/images/posts/<slug>.webp (1200×675), -768, -400 and
 * a 1200×630 -og.jpg for link previews.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright';

const here = import.meta.dirname;
const root = path.join(here, '../..');
const out = path.join(root, 'public/images/posts');

// [theme, headline (the <em> part is highlighted), line under it, company]
const POSTS = {
	'sri-lanka-data-protection-act-checklist': ['ink', 'PDPA is live.<br><em>Are you ready?</em>', '2027 business checklist'],
	'e-invoicing-sri-lanka-budget-2027': ['paper', 'E-invoicing:<br><em>what changes</em><br>in 2027', 'VAT · Tax invoice · RAMIS'],
	'lankaqr-for-businesses-sri-lanka': ['red', 'LankaQR<br><em>0% up to<br>Rs. 5,000</em>', 'No merchant fee'],
	'whatsapp-business-api-pricing-sri-lanka': ['ink', '1,000 free replies.<br><em>Then you pay.</em>', 'WhatsApp API pricing'],
	'ai-for-small-businesses-sri-lanka': ['paper', 'AI for your<br>business:<br><em>start here</em>', 'Seven practical jobs'],
	'ai-search-seo-sri-lanka': ['red', 'Show up in<br><em>Google’s AI</em><br>answers', 'SEO that still works', 'media'],
	'business-email-fraud-sri-lanka': ['ink', '“Our bank<br>account has<br><em>changed”</em>', 'How to stop the scam'],
	'mobile-app-or-website-for-business-sri-lanka': ['paper', 'App or<br><em>website</em><br>first?', 'Which to build'],
	'social-media-marketing-price-sri-lanka': ['red', 'Social media<br><em>from<br>Rs. 25,000</em>', 'Per month · 2027 packages', 'media'],
	'wedding-cards-price-wording-guide-sri-lanka': ['red', 'Wedding cards<br><em>from Rs. 40</em>', 'Prices · wording · checklist', 'printing'],
	'wordpress-vs-laravel': ['versus', 'Which one should<br>your business use?', ''],
	'weekly-ecommerce-reports': ['ink', '<em>10 numbers</em><br>to check<br>every week', 'Online store reports'],
	'website-maintenance-guide': ['paper', 'Keep your<br>website<br><em>healthy</em>', 'Maintenance schedule'],
	'payment-gateway-options-sri-lanka': ['ink', 'How to get<br><em>paid online</em>', 'Payment gateways in Sri Lanka'],
	'online-member-registration-payment-workflow': ['paper', 'Sign-ups<br>without the<br><em>paperwork</em>', 'Register · pay · renew'],
	'lead-management-sales-process': ['red', 'Stop<br>losing<br><em>leads</em>', 'A follow-up system'],
	'how-long-does-it-take-to-build-a-website-in-sri-lanka': ['ink', 'Your website:<br><em>how many<br>weeks?</em>', 'Timelines in Sri Lanka'],
	'data-privacy-governance-associations': ['red', 'Member data,<br><em>handled<br>properly</em>', 'PDPA for associations'],
	'courier-integration-ecommerce-sri-lanka': ['ink', 'Connect your<br>store to a<br><em>courier</em>', 'Tracking · COD · API'],
	'how-to-choose-hr-payroll-software-sri-lanka': ['paper', 'EPF, ETF<br>and APIT,<br><em>done right</em>', 'Choosing payroll software'],
	'how-to-choose-a-pos-system-sri-lanka': ['red', 'Buying a<br><em>POS system?</em>', 'Check this first'],
	'how-to-choose-a-web-design-company-in-sri-lanka': ['ink', 'Before you<br><em>hire</em> a web<br>company', 'What to check'],
	'company-website-cost-in-sri-lanka-2026': ['paper', 'Website price<br><em>from<br>Rs. 80,000</em>', 'Sri Lanka · 2027'],
	'ecommerce-website-cost-in-sri-lanka-2026-nawora-answer-hub': ['ink', 'Online store<br><em>from<br>Rs. 140,000</em>', 'What it really costs'],
	'what-is-a-crm-for-sri-lankan-businesses': ['red', 'What is<br>a <em>CRM?</em>', 'And do you need one'],
	'what-is-a-membership-management-system': ['paper', 'Run your<br>association<br><em>online</em>', 'Membership software'],
	'what-is-an-erp-system': ['ink', 'What is<br><em>ERP?</em>', 'One database, every team'],
	'whatsapp-crm-in-sri-lanka': ['red', 'Turn chats<br>into <em>sales</em>', 'WhatsApp CRM'],
};

const dataUrl = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
const font = (file) => dataUrl(path.join(root, 'scripts/brand/fonts', file), 'font/ttf');
const logo = (company, ground) =>
	dataUrl(path.join(root, 'public/brand', `nawora-${company === 'innovations' ? '' : `${company}-`}logo-on-${ground}.svg`), 'image/svg+xml');
const mark = (name, colour) =>
	`data:image/svg+xml;base64,${Buffer.from(fs.readFileSync(path.join(here, 'logos', `${name}.svg`), 'utf8').replace('<svg ', `<svg fill="${colour}" `)).toString('base64')}`;

const css = `
@font-face { font-family: Archivo; src: url(${font('Archivo-Variable.ttf')}); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: Plex; src: url(${font('IBMPlexMono-Medium.ttf')}); }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 1200px; height: 675px; overflow: hidden; }
body { position: relative; font-family: Archivo, sans-serif; -webkit-font-smoothing: antialiased; }
.bg { position: absolute; inset: 0; width: 1200px; height: 675px; object-fit: cover; }
.shade { position: absolute; inset: 0; }
.copy { position: absolute; left: 64px; top: 56px; bottom: 56px; width: 720px; display: flex; flex-direction: column; align-items: flex-start; }
.chip { font: 22px/1 Plex, monospace; letter-spacing: 0.12em; text-transform: uppercase; padding: 13px 18px 12px; border-radius: 999px; }
h1 { margin-top: auto; margin-bottom: auto; font-weight: 850; font-stretch: 100%; font-size: 92px; line-height: 1.06; letter-spacing: -0.025em; }
h1 em { font-style: normal; padding: 0 0.14em; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.foot { display: flex; align-items: center; gap: 26px; }
.foot img { height: 48px; width: auto; }
.foot span { white-space: nowrap; font: 20px/1.2 Plex, monospace; letter-spacing: 0.06em; text-transform: uppercase; padding-left: 26px; border-left: 2px solid currentColor; }

.ink { color: #fff; }
.ink .shade { background: linear-gradient(90deg, rgba(8,8,10,0.96) 0%, rgba(8,8,10,0.9) 44%, rgba(8,8,10,0.35) 68%, rgba(8,8,10,0) 84%); }
.ink .chip { background: #8B0D1A; color: #fff; }
.ink h1 em { background: #B31224; color: #fff; }
.ink .foot span { color: rgba(255,255,255,0.86); }

.red { color: #fff; }
.red .shade { background: linear-gradient(90deg, rgba(110,10,21,0.98) 0%, rgba(122,11,23,0.93) 44%, rgba(122,11,23,0.4) 68%, rgba(122,11,23,0) 84%); }
.red .chip { background: #fff; color: #6E0A15; }
.red h1 em { background: #fff; color: #7A0B17; }
.red .foot span { color: rgba(255,255,255,0.88); }

.paper { color: #0B0B0B; }
.paper .shade { background: linear-gradient(90deg, rgba(245,242,237,0.98) 0%, rgba(245,242,237,0.94) 45%, rgba(245,242,237,0.5) 66%, rgba(245,242,237,0) 82%); }
.paper .chip { background: #8B0D1A; color: #fff; }
.paper h1 em { background: #8B0D1A; color: #fff; }
.paper .foot span { color: rgba(11,11,11,0.78); }

/* One platform against the other. */
.half { position: absolute; top: 0; bottom: 0; width: 600px; display: flex; flex-direction: column; align-items: center; padding-top: 62px; gap: 26px; color: #fff; }
.half img { width: 248px; height: 248px; filter: drop-shadow(0 18px 30px rgba(0,0,0,0.35)); }
.half b { font-size: 66px; font-weight: 800; letter-spacing: -0.02em; line-height: 1; }
.wp { left: 0; background: radial-gradient(120% 100% at 30% 20%, #2e8db4 0%, #1d6b8c 52%, #0f3f55 100%); }
.lv { right: 0; background: radial-gradient(120% 100% at 70% 20%, #ff5446 0%, #e42517 52%, #8d120a 100%); }
.bolt { position: absolute; top: 0; left: 540px; width: 120px; height: 675px; background: #0b0b0d; clip-path: polygon(62% 0, 78% 0, 38% 100%, 22% 100%); }
.vs { position: absolute; left: 600px; top: 232px; width: 158px; height: 158px; transform: translate(-50%, -50%); border-radius: 50%; display: grid; place-items: center; background: #fff; color: #0b0b0d; font-size: 70px; font-weight: 900; font-style: italic; letter-spacing: -0.04em; border: 10px solid #0b0b0d; box-shadow: 0 18px 40px rgba(0,0,0,0.45); }
.band { position: absolute; left: 0; right: 0; bottom: 0; height: 214px; display: grid; place-items: center; background: #0b0b0d; color: #fff; text-align: center; }
.band h1 { margin: 0; font-size: 60px; line-height: 1.1; }
`;

const versus = (headline) => `
<div class="half wp"><img src="${mark('wordpress', '#ffffff')}" alt=""><b>WordPress</b></div>
<div class="half lv"><img src="${mark('laravel', '#ffffff')}" alt=""><b>Laravel</b></div>
<div class="bolt"></div>
<div class="vs">VS</div>
<div class="band"><h1>${headline}</h1></div>`;

const page = (slug, category, [theme, headline, line, company = 'innovations']) => {
	if (theme === 'versus') return `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${versus(headline)}</body>`;
	const bg = dataUrl(path.join(here, 'backgrounds', `${slug}.webp`), 'image/webp');
	return `<!doctype html><meta charset="utf-8"><style>${css}</style><body class="${theme}">
<img class="bg" src="${bg}" alt=""><div class="shade"></div>
<div class="copy"><p class="chip">${category}</p><h1>${headline}</h1>
<div class="foot"><img src="${logo(company, theme === 'paper' ? 'light' : 'dark')}" alt=""><span>${line}</span></div></div></body>`;
};

const category = (slug) =>
	JSON.parse(/^category: (.+)$/m.exec(fs.readFileSync(path.join(root, 'src/content/posts', `${slug}.html`), 'utf8'))[1]);

const asked = process.argv.slice(2);
const slugs = asked.length ? asked : Object.keys(POSTS);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 675 } });
for (const slug of slugs) {
	if (!POSTS[slug]) throw new Error(`no thumbnail design for ${slug}`);
	await tab.setContent(page(slug, category(slug), POSTS[slug]), { waitUntil: 'load' });
	// a long headline steps down until it fits between the chip and the footer
	const overflow = await tab.evaluate(async () => {
		await document.fonts.ready;
		const h = document.querySelector('h1');
		const box = document.querySelector('.copy');
		if (!box) return false;
		const fits = () => box.scrollHeight <= box.clientHeight && h.scrollWidth <= box.clientWidth;
		for (let size = 92; !fits() && size > 56; size -= 2) h.style.fontSize = `${size}px`;
		return !fits();
	});
	if (overflow) console.warn(`${slug}: the headline does not fit`);
	const png = await tab.screenshot();
	const file = (suffix) => path.join(out, `${slug}${suffix}`);
	await sharp(png).webp({ quality: 84 }).toFile(file('.webp'));
	await sharp(png).resize(768, 432).webp({ quality: 82 }).toFile(file('-768.webp'));
	await sharp(png).resize(400, 225).webp({ quality: 80 }).toFile(file('-400.webp'));
	await sharp(png).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 86, mozjpeg: true }).toFile(file('-og.jpg'));
}
await browser.close();
console.log(`${slugs.length} thumbnails`);
