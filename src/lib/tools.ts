import { absolute } from './urls';

/**
 * The free tools. Each has a page at /tools/<slug>/ and a bare copy at /embed/<slug>/ that other
 * websites show in an <iframe>. The tool itself is in src/components/tools/ToolWidget.astro.
 */
export type ToolKey = 'salary' | 'vat' | 'whatsapp';

export interface Tool {
	key: ToolKey;
	slug: string;
	name: string;
	/** Browser tab and search results. */
	title: string;
	description: string;
	h1: string;
	lead: string;
	card: string;
	/** Height of the iframe in the embed code. It must fit the tool on a phone. */
	embedHeight: number;
	category: string;
	faqs: Array<{ q: string; a: string }>;
	related: Array<{ href: string; title: string; text: string }>;
}

export const TOOLS_PATH = '/tools/';
export const toolPath = (t: Tool) => `${TOOLS_PATH}${t.slug}/`;
export const embedPath = (t: Tool) => `/embed/${t.slug}/`;

export const TOOLS: Tool[] = [
	{
		key: 'salary',
		slug: 'salary-calculator-sri-lanka',
		name: 'Sri Lanka Salary Calculator',
		title: 'Salary Calculator Sri Lanka 2026/27: APIT, EPF & ETF',
		description:
			'Free Sri Lanka salary calculator for 2026/27. Enter a monthly salary to see APIT (PAYE) tax, EPF, take-home pay and the full cost to the employer, including ETF.',
		h1: 'Salary Calculator Sri Lanka 2026/27',
		lead: 'Enter a monthly salary to see APIT tax, EPF, take-home pay and what the employee costs the employer.',
		card: 'APIT tax, EPF, take-home pay and total employer cost from a monthly salary.',
		embedHeight: 860,
		category: 'FinanceApplication',
		faqs: [
			{
				q: 'How is take-home salary calculated in Sri Lanka?',
				a: 'Add the salary and allowances for the month, then take away the employee’s 8% EPF contribution and APIT, the income tax the employer deducts. ETF is not deducted from the salary: the employer pays it on top.',
			},
			{
				q: 'What salary is free of income tax in 2026/27?',
				a: 'Regular pay of up to Rs. 150,000 a month, or Rs. 1,800,000 a year, has no APIT. Above that, tax is charged in bands of 6%, 18%, 24%, 30% and 36%, and each rate applies only to the part of the pay inside its band.',
			},
			{
				q: 'What is the difference between PAYE and APIT?',
				a: 'They are the same idea: income tax the employer deducts from the salary each month. The deduction was called PAYE and is now called Advance Personal Income Tax, or APIT.',
			},
			{
				q: 'Which allowances count for EPF and ETF?',
				a: 'Basic salary and most regular allowances count, while overtime does not. Put pay that does not count in the second box: it is still taxed, but no EPF or ETF is worked out on it. If you are unsure about an allowance, ask your accountant or the Department of Labour.',
			},
			{
				q: 'What does the calculator leave out?',
				a: 'Bonuses and other lump sums, second jobs, employees who join or leave during the year, and non-residents who are not Sri Lankan citizens. Each has its own APIT table. Use the result as a guide, and check the final payroll with your accountant.',
			},
		],
		related: [
			{ href: '/solutions/nawora-hrm/', title: 'Nawora HRM', text: 'Payroll with EPF, ETF and APIT, attendance and leave in one system.' },
			{ href: '/how-to-choose-hr-payroll-software-sri-lanka/', title: 'How to choose HR and payroll software', text: 'What a payroll system in Sri Lanka should handle, and what to ask.' },
		],
	},
	{
		key: 'vat',
		slug: 'vat-calculator-sri-lanka',
		name: 'Sri Lanka VAT Calculator',
		title: 'VAT Calculator Sri Lanka: Add or Remove 18% VAT',
		description:
			'Free VAT calculator for Sri Lanka. Add 18% VAT to a price, or remove VAT from a total to find the amount before tax, with the formulas and a worked example.',
		h1: 'VAT Calculator Sri Lanka',
		lead: 'Add 18% VAT to a price, or take the VAT out of a total that already includes it.',
		card: 'Add 18% VAT to a price, or find the VAT inside a total.',
		embedHeight: 560,
		category: 'FinanceApplication',
		faqs: [
			{
				q: 'What is the VAT rate in Sri Lanka?',
				a: 'The standard rate is 18%. It has applied since 1 January 2024, when it rose from 15%. Some goods and services are exempt or zero-rated.',
			},
			{
				q: 'How do I remove VAT from a price?',
				a: 'Divide the total by 1.18 to get the price before VAT. The rest is the VAT. For Rs. 1,180, that is Rs. 1,000 before VAT and Rs. 180 of VAT. Taking 18% off the total gives the wrong answer.',
			},
			{
				q: 'When does a business have to register for VAT?',
				a: 'The Inland Revenue Department lists the general threshold as taxable supplies above Rs. 15 million in a quarter or Rs. 60 million in 12 months. Limits change, so check with the department or your accountant.',
			},
			{
				q: 'Does this include SSCL?',
				a: 'No. The Social Security Contribution Levy is a separate tax with its own rules. This calculator works out VAT only, on the amount you enter.',
			},
		],
		related: [
			{ href: '/billing-system-sri-lanka/', title: 'Billing systems', text: 'VAT and non-VAT invoices for shops, services and wholesale.' },
			{ href: '/solutions/pos-inventory/', title: 'Nawora POS & Inventory', text: 'Counter billing and stock in one system.' },
		],
	},
	{
		key: 'whatsapp',
		slug: 'whatsapp-link-generator',
		name: 'WhatsApp Link and QR Code Generator',
		title: 'WhatsApp Link Generator with QR Code (Free, Sri Lanka)',
		description:
			'Free WhatsApp link generator with a QR code for your business. Type a Sri Lankan or foreign number, add a ready-made message, then copy the link or download the QR code.',
		h1: 'WhatsApp Link and QR Code Generator',
		lead: 'Turn a phone number into a link and a QR code that open a WhatsApp chat with you. Nothing you type leaves your browser.',
		card: 'A click-to-chat link and a printable QR code from any phone number.',
		embedHeight: 900,
		category: 'BusinessApplication',
		faqs: [
			{
				q: 'How do I make a WhatsApp link for my number?',
				a: 'A WhatsApp link is https://wa.me/ followed by the number with its country code and no zeros, spaces or plus sign in front. For Sri Lanka, 077 123 4567 becomes wa.me/94771234567. The generator does this for you.',
			},
			{
				q: 'Do people need to save my number first?',
				a: 'No. The link or QR code opens a chat with you straight away, on a phone or on WhatsApp Web.',
			},
			{
				q: 'Does the QR code expire?',
				a: 'No. The code holds the wa.me link itself, so it works for as long as the number is on WhatsApp. There is no account, no tracking and no redirect through another website.',
			},
			{
				q: 'Which file should I use for printing?',
				a: 'Use the SVG file for print: it stays sharp at any size. Use the PNG file for social media and documents. Print the code at least 2 cm wide, keep the white border, and scan a proof before you print the full run.',
			},
		],
		related: [
			{ href: '/whatsapp-crm-in-sri-lanka/', title: 'WhatsApp CRM in Sri Lanka', text: 'Handle WhatsApp enquiries as a team, with a record of each customer.' },
			{ href: '/digital-printing/', title: 'Stickers, signs and flex', text: 'Put the code on your counter, window or vehicle.' },
		],
	},
];

/**
 * The code other websites paste. The credit is nofollow on purpose: Google asks for that on links
 * handed out inside widgets. The plain link below is the one that counts, because a person chose it.
 */
export const embedCode = (t: Tool) =>
	`<iframe src="${absolute(embedPath(t))}" title="${t.name}" width="100%" height="${t.embedHeight}" style="border:0;max-width:640px" loading="lazy" allow="clipboard-write"></iframe>
<p><a href="${absolute(toolPath(t))}" rel="nofollow">${t.name}</a> by Nawora</p>`;

export const linkCode = (path: string, text: string) => `<a href="${absolute(path)}">${text}</a>`;
