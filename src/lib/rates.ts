/**
 * Sri Lankan payroll and VAT rates used by the free tools (/tools/), and the sums made from them.
 * One place to edit when the law changes. After a change, update CHECKED and `period`, then run
 * `npm run test:rates`.
 *
 * Budget 2027 proposes new income tax bands from 1 April 2027. Change nothing here until the
 * Inland Revenue Department publishes the new APIT tables.
 */
export const CHECKED = '2026-12-31';

export const APIT = {
	/** The period these figures are offered for. */
	period: 'Year of assessment 2026/27',
	/** The IRD's own summary of Tax Table No. 01: rate on the whole month's pay, less a fixed amount. */
	bands: [
		{ upTo: 150_000, rate: 0, less: 0 },
		{ upTo: 233_333, rate: 0.06, less: 9_000 },
		{ upTo: 275_000, rate: 0.18, less: 37_000 },
		{ upTo: 316_667, rate: 0.24, less: 53_500 },
		{ upTo: 358_333, rate: 0.3, less: 72_500 },
		{ upTo: Infinity, rate: 0.36, less: 94_000 },
	],
	source: 'https://www.ird.gov.lk/en/publications/APIT_Tax_Tables/2025-2026/Table%20-%201/02.%20APIT_2526_Table_01_Text.pdf',
};
export const EPF = { employee: 0.08, employer: 0.12, source: 'https://www.cbsl.gov.lk/sites/default/files/cbslweb_documents/laws/acts/en/epf_act.pdf' };
export const ETF = { employer: 0.03, source: 'https://etfb.lk/wp-content/uploads/2021/03/ETF-Act.pdf' };
export const VAT = { rate: 0.18 };

/** APIT for one month's regular pay from a primary job. */
export function apit(monthly: number): number {
	const band = APIT.bands.find((b) => monthly <= b.upTo)!;
	return Math.max(0, monthly * band.rate - band.less);
}

/** `epfPay` counts for EPF and ETF; `other` is taxed but does not count for them. */
export function salary(epfPay: number, other = 0) {
	const gross = epfPay + other;
	const epf = epfPay * EPF.employee;
	const tax = apit(gross);
	const employerEpf = epfPay * EPF.employer;
	const etf = epfPay * ETF.employer;
	return { gross, epf, tax, net: gross - epf - tax, employerEpf, etf, cost: gross + employerEpf + etf };
}

/** `mode` add: the amount is before VAT. remove: the amount already includes it. */
export function vat(amount: number, mode: 'add' | 'remove', rate = VAT.rate) {
	const before = mode === 'add' ? amount : amount / (1 + rate);
	const total = mode === 'add' ? amount * (1 + rate) : amount;
	return { before, vat: total - before, total };
}

export const rupees = (n: number) =>
	`Rs. ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** 077 123 4567, +94 77 123 4567 or a foreign number with its country code -> digits for wa.me, or null. */
export function whatsappNumber(input: string): string | null {
	let d = input.replace(/\D/g, '');
	if (d.startsWith('00')) d = d.slice(2);
	else if (d.startsWith('0')) d = `94${d.slice(1)}`;
	else if (d.length === 9 && d.startsWith('7')) d = `94${d}`;
	if (d.startsWith('94')) return d.length === 11 ? d : null;
	return d.length >= 8 && d.length <= 15 ? d : null;
}
