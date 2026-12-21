/**
 * The interfaces shown on the hero's floating screens, painted on 2D canvases
 * that the 3D scene uses as textures. Each painter loops on its own clock, so
 * a screen keeps working while the camera looks at it.
 *
 * Sample figures are consistent with each other: the payslip adds up, the
 * receipt totals, the margin and the profit agree.
 */

import {
	LOGO_RADII, LOGO_RED_INDEX, LOGO_DOT_FILL, LOGO_GHOST, LOGO_RED, LOGO_PAPER, LOGO_INK, LOGO_GOLD,
	WORDMARK, WORDMARK_TAG, WORDMARK_X0, WORDMARK_X1, LOGO_THREAD_ORDER,
} from './logo';

const INK = '#f2eee7';
const INK2 = 'rgba(242,238,231,0.64)';
const INK3 = 'rgba(242,238,231,0.36)';
const LINE = 'rgba(242,238,231,0.10)';
const RED = LOGO_RED;
const GREEN = '#3ddc84';
const AMBER = '#ffb020';
const BG = '#08080b';
const PANEL = '#111116';
const FONT = 'Geist, "Helvetica Neue", Helvetica, Arial, sans-serif';

type Ctx = CanvasRenderingContext2D;
type Paint = (c: Ctx, t: number, w: number, h: number) => void;

export interface Painter {
	canvas: HTMLCanvasElement;
	/** Repaints for time t (seconds). */
	draw(t: number): void;
	/** False for artwork that never changes after the first paint. */
	live: boolean;
}

/* helpers -------------------------------------------------------------------- */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp(v), 3);
const fmt = (n: number, dp = 0) => n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });

function font(c: Ctx, size: number, weight = 400) {
	c.font = `${weight} ${size}px ${FONT}`;
}
function text(c: Ctx, s: string, x: number, y: number, size: number, color = INK, weight = 400, align: CanvasTextAlign = 'left') {
	font(c, size, weight);
	c.fillStyle = color;
	c.textAlign = align;
	c.textBaseline = 'alphabetic';
	c.fillText(s, x, y);
}
function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
	if (fill) { c.fillStyle = fill; c.fill(); }
	if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); }
}
function pill(c: Ctx, s: string, x: number, y: number, color: string, size = 15) {
	font(c, size, 500);
	const w = c.measureText(s).width + 30;
	box(c, x, y - size - 4, w, size + 16, (size + 16) / 2, color + '22', color + '66');
	c.fillStyle = color;
	c.beginPath();
	c.arc(x + 12, y - size / 2 + 3, 3.5, 0, Math.PI * 2);
	c.fill();
	text(c, s, x + 22, y, size, color, 500);
	return w;
}

/** App frame shared by the business screens. */
function chrome(c: Ctx, w: number, h: number, app: string, title: string, t: number) {
	const g = c.createLinearGradient(0, 0, 0, h);
	g.addColorStop(0, '#0d0d12');
	g.addColorStop(1, BG);
	c.fillStyle = g;
	c.fillRect(0, 0, w, h);
	c.fillStyle = PANEL;
	c.fillRect(0, 0, w, 58);
	c.fillStyle = LINE;
	c.fillRect(0, 58, w, 1);
	// app mark: the Nawora mark, small
	drawMark(c, 22, 12, 4.9, 1, false);
	text(c, app, 62, 37, 18, INK, 600);
	font(c, 18, 600);
	const aw = c.measureText(app).width;
	text(c, title, 62 + aw + 14, 37, 18, INK2);
	// live indicator
	const pulse = 0.5 + 0.5 * Math.sin(t * 3);
	c.fillStyle = `rgba(61,220,132,${0.35 + pulse * 0.65})`;
	c.beginPath();
	c.arc(w - 92, 31, 5, 0, Math.PI * 2);
	c.fill();
	text(c, 'Live', w - 80, 37, 16, INK2, 500);
}

/* business screens ------------------------------------------------------------ */

const STAFF = [
	{ n: 'K. Perera', r: 'Accountant', basic: 145000, allow: 30000, apit: 3250 },
	{ n: 'N. Fernando', r: 'Sales lead', basic: 120000, allow: 22000, apit: 1650 },
	{ n: 'S. Jayasinghe', r: 'Developer', basic: 180000, allow: 25000, apit: 7400 },
	{ n: 'R. Silva', r: 'Store manager', basic: 98000, allow: 18000, apit: 0 },
	{ n: 'A. Bandara', r: 'Designer', basic: 110000, allow: 15000, apit: 650 },
	{ n: 'T. Ratnayake', r: 'Driver', basic: 62000, allow: 12000, apit: 0 },
].map((s) => ({ ...s, epf: Math.round(s.basic * 0.08), net: s.basic + s.allow - Math.round(s.basic * 0.08) - s.apit }));

const payroll: Paint = (c, t, w, h) => {
	chrome(c, w, h, 'Nawora HRM', 'Payroll · December 2026', t);
	const loop = t % 9;
	// table
	const cols = [36, 250, 360, 460, 548];
	['Employee', 'Basic', 'Allow.', 'EPF 8%', 'Net pay'].forEach((h2, i) =>
		text(c, h2, cols[i] + (i ? 70 : 0), 98, 14, INK3, 500, i ? 'right' : 'left')
	);
	STAFF.forEach((s, i) => {
		const y = 132 + i * 58;
		const done = loop > 0.6 + i * 0.55;
		const active = !done && loop > 0.6 + (i - 1) * 0.55;
		if (active) box(c, 22, y - 30, 600, 52, 10, 'rgba(255,58,38,0.10)', 'rgba(255,58,38,0.35)');
		c.fillStyle = LINE;
		c.fillRect(30, y + 22, 590, 1);
		text(c, s.n, 36, y, 17, INK, 500);
		text(c, s.r, 36, y + 17, 12, INK3);
		text(c, fmt(s.basic), cols[1] + 70, y + 4, 15, INK2, 400, 'right');
		text(c, fmt(s.allow), cols[2] + 70, y + 4, 15, INK2, 400, 'right');
		text(c, '−' + fmt(s.epf), cols[3] + 70, y + 4, 15, INK2, 400, 'right');
		text(c, done ? fmt(s.net) : '—', cols[4] + 70, y + 4, 16, done ? INK : INK3, 600, 'right');
		if (done) text(c, '✓', 606, y + 4, 16, GREEN, 600);
	});
	// payslip for the first employee, line by line
	const px = 652, pw = w - px - 26;
	box(c, px, 78, pw, h - 160, 14, PANEL, LINE);
	text(c, 'Payslip', px + 22, 112, 14, INK3, 500);
	text(c, STAFF[0].n + ' · Accountant', px + 22, 138, 19, INK, 600);
	const k = STAFF[0];
	const lines: Array<[string, string, string?]> = [
		['Basic salary', fmt(k.basic, 2)],
		['Allowances', '+' + fmt(k.allow, 2)],
		['Gross pay', fmt(k.basic + k.allow, 2), 'rule'],
		['EPF employee 8%', '−' + fmt(k.epf, 2)],
		['APIT', '−' + fmt(k.apit, 2)],
	];
	lines.forEach(([a, b, rule], i) => {
		const on = clamp((loop - 0.4 - i * 0.45) * 3);
		if (on <= 0) return;
		const y = 180 + i * 40;
		c.globalAlpha = on;
		if (rule) { c.fillStyle = LINE; c.fillRect(px + 22, y - 26, pw - 44, 1); }
		text(c, a, px + 22, y, 15, INK2);
		text(c, b, px + pw - 22, y, 16, rule ? INK : INK2, rule ? 600 : 400, 'right');
		c.globalAlpha = 1;
	});
	const netOn = clamp((loop - 2.8) / 1.2);
	if (netOn > 0) {
		c.fillStyle = LINE;
		c.fillRect(px + 22, 366, pw - 44, 1);
		text(c, 'Net pay · LKR', px + 22, 398, 14, INK3, 500);
		text(c, fmt(Math.round(k.net * ease(netOn)), 2), px + 22, 440, 38, GREEN, 500);
		text(c, `Employer EPF 12% ${fmt(k.basic * 0.12)} · ETF 3% ${fmt(k.basic * 0.03)}`, px + 22, 470, 12.5, INK3);
	}
	// run progress
	const prog = clamp((loop - 0.6) / 3.4);
	box(c, 26, h - 62, w - 52, 38, 10, PANEL, LINE);
	box(c, 26, h - 62, (w - 52) * prog, 38, 10, prog < 1 ? 'rgba(255,58,38,0.25)' : 'rgba(61,220,132,0.18)');
	text(c, prog < 1 ? `Processing 38 employees · ${Math.round(prog * 100)}%` : 'Total net · LKR 4,812,400', 46, h - 37, 15, INK, 500);
	if (prog >= 1) text(c, 'Bank transfer file ready ✓', w - 46, h - 37, 15, GREEN, 500, 'right');
};

const ITEMS = [
	['Ceylon tea 400g', 1450],
	['Basmati rice 5kg', 2890],
	['Coconut oil 1L', 980],
	['Red dhal 1kg', 620],
	['Milk powder 400g', 1240],
] as const;
const SUBTOTAL = ITEMS.reduce((s, [, p]) => s + p, 0); // 7,180
const LOYALTY = Math.round(SUBTOTAL * 0.05); // 359
const TOTAL = SUBTOTAL - LOYALTY; // 6,821

const pos: Paint = (c, t, w, h) => {
	chrome(c, w, h, 'Nawora POS', 'Till 2 · Colombo 03', t);
	const loop = t % 10;
	const added = Math.min(ITEMS.length, Math.floor(loop / 0.9));
	// product tiles
	const tiles = [...ITEMS.map(([n, p]) => [n, p] as const), ['Sugar 1kg', 310], ['Bread loaf', 180], ['Eggs ×10', 650], ['Soap bar', 140]] as const;
	tiles.forEach(([n, p], i) => {
		const x = 26 + (i % 3) * 172, y = 84 + Math.floor(i / 3) * 116;
		const flash = i === added - 1 && loop % 0.9 < 0.35;
		box(c, x, y, 160, 104, 12, flash ? 'rgba(255,58,38,0.22)' : PANEL, flash ? RED : LINE);
		c.fillStyle = ['#2b3a2f', '#3b3322', '#28323b', '#3b2626'][i % 4];
		box(c, x + 14, y + 14, 36, 36, 8, c.fillStyle as string);
		text(c, String(n), x + 14, y + 74, 14, INK, 500);
		text(c, 'LKR ' + fmt(Number(p)), x + 14, y + 93, 13, INK3);
	});
	text(c, 'Scan or tap to add · barcode ready', 26, h - 30, 13, INK3);
	// receipt printing on the right
	const rx = 560, rw = w - rx - 26;
	const feed = 120 + added * 34 + (loop > 5 ? 150 : 0);
	const paperH = Math.min(h - 100, feed);
	c.save();
	c.shadowColor = 'rgba(255,255,255,0.12)';
	c.shadowBlur = 30;
	box(c, rx, 74, rw, paperH, 6, '#e9e4da');
	c.restore();
	c.save();
	c.beginPath();
	c.rect(rx, 74, rw, paperH);
	c.clip();
	const dark = '#1b1a18', mid = '#6b6760';
	text(c, 'NAWORA POS', rx + rw / 2, 108, 16, dark, 700, 'center');
	text(c, 'Colombo 03 · Receipt #10482', rx + rw / 2, 128, 12, mid, 400, 'center');
	for (let i = 0; i < added; i++) {
		const y = 164 + i * 34;
		text(c, ITEMS[i][0], rx + 20, y, 14, dark, 500);
		text(c, fmt(ITEMS[i][1], 2), rx + rw - 20, y, 14, dark, 500, 'right');
	}
	if (loop > 5) {
		const y = 164 + ITEMS.length * 34;
		c.setLineDash([4, 4]);
		c.strokeStyle = mid;
		c.beginPath(); c.moveTo(rx + 20, y - 18); c.lineTo(rx + rw - 20, y - 18); c.stroke();
		c.setLineDash([]);
		text(c, 'Subtotal', rx + 20, y + 4, 13, mid);
		text(c, fmt(SUBTOTAL, 2), rx + rw - 20, y + 4, 13, mid, 400, 'right');
		text(c, 'Loyalty 5%', rx + 20, y + 26, 13, mid);
		text(c, '−' + fmt(LOYALTY, 2), rx + rw - 20, y + 26, 13, mid, 400, 'right');
		text(c, 'TOTAL LKR', rx + 20, y + 60, 15, dark, 700);
		text(c, fmt(TOTAL, 2), rx + rw - 20, y + 60, 22, dark, 700, 'right');
	}
	c.restore();
	if (loop > 6.2) pill(c, 'Card · Approved', rx + 8, h - 28, GREEN, 15);
};

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const REVENUE = [3.9, 4.1, 4.3, 4.2, 4.6, 4.5, 4.8, 5.0, 4.9, 5.2, 5.3, 5.6]; // LKR millions, sums to 56.4
const MARGIN = [15.8, 16.4, 16.9, 16.6, 17.8, 17.5, 18.4, 18.9, 18.7, 19.8, 20.4, 21.2];

const margin: Paint = (c, t, w, h) => {
	chrome(c, w, h, 'Nawora ERP', 'Profit & margin · FY 2026', t);
	const loop = t % 8;
	const tiles: Array<[string, string, string, string]> = [
		['Revenue', 'LKR 56.4M', '+12.8% vs FY25', GREEN],
		['Gross margin', '41.2%', '+2.1 pts', GREEN],
		['Net margin', '18.6%', '+1.4 pts', GREEN],
		['Net profit', 'LKR 10.5M', 'On target', INK2],
	];
	tiles.forEach(([a, b, d, col], i) => {
		const x = 26 + i * ((w - 52) / 4), tw = (w - 52) / 4 - 14;
		box(c, x, 78, tw, 104, 12, PANEL, i === 2 ? 'rgba(255,58,38,0.5)' : LINE);
		text(c, a, x + 18, 108, 14, INK3, 500);
		text(c, b, x + 18, 146, 30, INK, 400);
		text(c, d, x + 18, 170, 13, col, 500);
	});
	// chart
	const cx = 60, cy = 210, cw = w - 110, ch = h - 290;
	for (let i = 0; i <= 4; i++) {
		c.fillStyle = LINE;
		c.fillRect(cx, cy + (ch * i) / 4, cw, 1);
	}
	const bw = cw / 12;
	const k = ease(loop / 2.4);
	REVENUE.forEach((v, i) => {
		const bh = ((v - 3) / 3) * ch * clamp(k * 12 - i);
		box(c, cx + i * bw + bw * 0.22, cy + ch - bh, bw * 0.56, bh, 4, 'rgba(242,238,231,0.13)');
		text(c, MONTHS[i], cx + i * bw + bw / 2, cy + ch + 24, 13, INK3, 400, 'center');
	});
	// margin line drawing across
	const draw = clamp((loop - 0.8) / 3);
	const pts = MARGIN.map((m, i) => [cx + i * bw + bw / 2, cy + ch - ((m - 14) / 8) * ch] as const);
	const n = draw * (pts.length - 1);
	c.strokeStyle = RED;
	c.lineWidth = 3.5;
	c.shadowColor = RED;
	c.shadowBlur = 16;
	c.beginPath();
	c.moveTo(pts[0][0], pts[0][1]);
	let ex = pts[0][0], ey = pts[0][1];
	for (let i = 1; i <= Math.ceil(n); i++) {
		const f = Math.min(1, n - (i - 1));
		ex = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f;
		ey = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
		c.lineTo(ex, ey);
	}
	c.stroke();
	c.shadowBlur = 0;
	c.fillStyle = '#fff';
	c.beginPath();
	c.arc(ex, ey, 6, 0, Math.PI * 2);
	c.fill();
	const mi = Math.min(11, Math.round(n));
	box(c, ex - 64, ey - 50, 92, 32, 8, 'rgba(255,58,38,0.9)');
	text(c, MARGIN[mi].toFixed(1) + '%', ex - 18, ey - 28, 16, '#fff', 600, 'center');
	text(c, 'Net margin by month', cx, h - 30, 13, INK3);
	text(c, 'Revenue (bars) · margin (line)', w - 50, h - 30, 13, INK3, 400, 'right');
};

const BRANCHES: Array<[string, number]> = [['Colombo', 38], ['Kandy', 21], ['Galle', 16], ['Gampaha', 15], ['Kurunegala', 10]];
const ORDERS = [
	['SO-88412', 'Galle', 12450, 'Paid'],
	['SO-88413', 'Colombo', 4980, 'Paid'],
	['SO-88414', 'Kandy', 22100, 'Invoiced'],
	['SO-88415', 'Gampaha', 3640, 'Paid'],
	['SO-88416', 'Colombo', 18900, 'Packed'],
	['SO-88417', 'Kurunegala', 7350, 'Paid'],
	['SO-88418', 'Kandy', 9420, 'Paid'],
] as const;

const erp: Paint = (c, t, w, h) => {
	chrome(c, w, h, 'Nawora ERP', 'All branches · Today', t);
	const extra = Math.floor((t % 30) / 2.5);
	const tiles: Array<[string, string]> = [
		['Orders', fmt(1272 + extra)],
		['Revenue', 'LKR 2.94M'],
		['Avg. order', 'LKR 2,290'],
		['Branches live', '5 / 5'],
	];
	tiles.forEach(([a, b], i) => {
		const x = 26 + i * ((w - 52) / 4), tw = (w - 52) / 4 - 14;
		box(c, x, 78, tw, 92, 12, PANEL, LINE);
		text(c, a, x + 18, 106, 14, INK3, 500);
		text(c, b, x + 18, 146, 28, INK);
	});
	text(c, 'Sales by branch', 30, 214, 15, INK2, 500);
	const k = ease((t % 12) / 2);
	BRANCHES.forEach(([n, v], i) => {
		const y = 240 + i * 52;
		text(c, n, 30, y + 22, 15, INK);
		box(c, 150, y + 6, 300, 22, 6, 'rgba(242,238,231,0.06)');
		box(c, 150, y + 6, (300 * v * k) / 40, 22, 6, i === 0 ? RED : 'rgba(242,238,231,0.42)');
		text(c, Math.round(v * k) + '%', 470, y + 23, 15, INK2, 500);
	});
	// live orders ticker
	const lx = 540;
	box(c, lx, 196, w - lx - 26, h - 222, 12, PANEL, LINE);
	text(c, 'Live orders', lx + 18, 226, 15, INK2, 500);
	c.save();
	c.beginPath();
	c.rect(lx, 240, w - lx - 26, h - 270);
	c.clip();
	const off = (t * 22) % 52;
	for (let i = 0; i < 8; i++) {
		const o = ORDERS[(i + Math.floor((t * 22) / 52)) % ORDERS.length];
		const y = 270 + i * 52 - off;
		text(c, o[0], lx + 18, y, 15, INK, 500);
		text(c, o[1], lx + 18, y + 18, 12, INK3);
		text(c, 'LKR ' + fmt(o[2]), lx + 230, y + 8, 15, INK2, 400, 'right');
		text(c, o[3], w - 46, y + 8, 13, o[3] === 'Paid' ? GREEN : AMBER, 500, 'right');
	}
	c.restore();
};

const SKUS: Array<[string, number, number]> = [
	['Ceylon tea 400g', 184, 60],
	['Basmati rice 5kg', 12, 40],
	['Coconut oil 1L', 96, 50],
	['Red dhal 1kg', 140, 45],
	['Milk powder 400g', 72, 40],
	['Sugar 1kg', 210, 80],
];

const stock: Paint = (c, t, w, h) => {
	chrome(c, w, h, 'Nawora ERP', 'Inventory · Main warehouse', t);
	const loop = t % 9;
	text(c, 'Item', 30, 98, 14, INK3, 500);
	text(c, 'On hand', 520, 98, 14, INK3, 500, 'right');
	SKUS.forEach(([n, q0, re], i) => {
		const y = 128 + i * 52;
		// the rice runs down below its reorder level as the day's sales post
		const q = i === 1 ? Math.round(66 - 54 * ease(loop / 2.6)) : q0;
		const low = q < re;
		text(c, n, 30, y + 18, 16, INK, 500);
		const bx = 230, bw = 200, max = 220;
		box(c, bx, y + 4, bw, 18, 5, 'rgba(242,238,231,0.06)');
		box(c, bx, y + 4, (bw * q) / max, 18, 5, low ? RED : 'rgba(242,238,231,0.4)');
		c.fillStyle = AMBER;
		c.fillRect(bx + (bw * re) / max, y, 2, 26);
		text(c, String(q), 520, y + 19, 16, low ? RED : INK2, 600, 'right');
	});
	text(c, '▮ reorder level', 230, 128 + 6 * 52 + 10, 12, AMBER, 500);
	// alert, then the purchase order
	const ax = 560, aw = w - ax - 26;
	if (loop > 2.6) {
		box(c, ax, 84, aw, 150, 14, 'rgba(255,58,38,0.12)', 'rgba(255,58,38,0.6)');
		text(c, 'Below reorder level', ax + 20, 118, 14, RED, 600);
		text(c, 'Basmati rice 5kg', ax + 20, 152, 22, INK, 500);
		text(c, '12 left · reorder at 40', ax + 20, 180, 15, INK2);
		text(c, 'Suggested order: 120 bags', ax + 20, 210, 14, INK3);
	}
	if (loop > 4.2) {
		const k = ease((loop - 4.2) / 0.8);
		c.globalAlpha = k;
		box(c, ax, 250 + (1 - k) * 20, aw, 168, 14, PANEL, 'rgba(61,220,132,0.5)');
		text(c, 'Purchase order', ax + 20, 284, 14, INK3, 500);
		text(c, 'PO-20481', ax + 20, 318, 26, INK);
		text(c, 'Lanka Agro Supplies · 120 × 5kg', ax + 20, 346, 14, INK2);
		pill(c, loop > 5.4 ? 'Approved & sent' : 'Awaiting approval', ax + 20, 394, loop > 5.4 ? GREEN : AMBER, 14);
		c.globalAlpha = 1;
	}
	text(c, 'Stock, purchasing and sales share one record', 30, h - 30, 13, INK3);
};

const DEALS = [
	['Hill Country Hotels', 1.8],
	['Colombo Dental', 0.6],
	['Southern Traders', 0.9],
	['Lanka Logistics', 2.4],
	['Green Leaf Exports', 1.2],
	['Kandy Tea Co.', 0.8],
	['Ocean View Resort', 1.5],
	['City Pharmacy', 0.4],
] as const;

const crm: Paint = (c, t, w, h) => {
	chrome(c, w, h, 'Nawora CRM', 'Sales pipeline', t);
	const loop = t % 10;
	const colW = (w - 52 - 28) / 3;
	const cols = ['Lead', 'Quotation', 'Won'];
	const base = [[1, 2, 7], [3, 5], [4, 6]];
	cols.forEach((name, i) => {
		const x = 26 + i * (colW + 14);
		box(c, x, 76, colW, h - 152, 14, 'rgba(242,238,231,0.03)', LINE);
		text(c, name, x + 18, 106, 15, i === 2 ? GREEN : INK2, 600);
		base[i].forEach((d, j) => {
			const y = 126 + j * 84;
			box(c, x + 12, y, colW - 24, 72, 10, PANEL, LINE);
			text(c, DEALS[d][0], x + 28, y + 30, 15, INK, 500);
			text(c, 'LKR ' + DEALS[d][1] + 'M', x + 28, y + 54, 13, INK3);
		});
	});
	// one deal travels lead → quotation → won
	const stage = loop < 3 ? 0 : loop < 6 ? 1 : 2;
	const move = stage === 0 ? 0 : ease(((loop - (stage === 1 ? 3 : 6)) / 1.1));
	const fromX = 26 + (stage === 0 ? 0 : stage - 1) * (colW + 14);
	const toX = 26 + stage * (colW + 14);
	const x = fromX + (toX - fromX) * move;
	const y = 126 + (stage === 0 ? 3 : stage === 1 ? 2 : 2) * 84;
	c.save();
	c.shadowColor = stage === 2 ? GREEN : RED;
	c.shadowBlur = 24;
	box(c, x + 12, y, colW - 24, 72, 10, '#1a1215', stage === 2 && move > 0.9 ? GREEN : RED);
	c.restore();
	text(c, DEALS[0][0], x + 28, y + 30, 15, INK, 600);
	text(c, 'LKR 1.8M · ' + ['New', 'Quote sent', 'Won ✓'][stage], x + 28, y + 54, 13, stage === 2 ? GREEN : INK2, 500);
	// metric and a WhatsApp enquiry arriving
	text(c, 'Won this month · LKR ' + (stage === 2 && move > 0.9 ? '7.2M' : '5.4M'), 30, h - 34, 16, INK, 600);
	const toast = clamp((loop % 10 - 1) * 2) * (1 - clamp((loop % 10 - 4.5) * 2));
	if (toast > 0) {
		c.globalAlpha = toast;
		box(c, w - 336, h - 66, 310, 46, 12, '#123524', 'rgba(61,220,132,0.5)');
		text(c, 'New enquiry via WhatsApp · City Pharmacy', w - 318, h - 37, 13.5, INK, 500);
		c.globalAlpha = 1;
	}
};

/* build station --------------------------------------------------------------- */

const CODE = [
	"import { round } from './money';",
	'',
	'const VAT = 0.18; // Sri Lanka VAT',
	'',
	'export function invoiceTotal(lines: Line[]) {',
	'  const subtotal = lines.reduce(',
	'    (sum, l) => sum + l.qty * l.price, 0);',
	'  const tax = round(subtotal * VAT);',
	'  return { subtotal, tax, total: subtotal + tax };',
	'}',
	'',
	'export async function postSale(sale: Sale) {',
	'  await stock.deduct(sale.lines);',
	'  await ledger.record(sale);',
	'  return receipt.print(sale);',
	'}',
];
const KEYWORDS = /\b(import|from|const|export|function|return|async|await)\b/g;

function codeLine(c: Ctx, s: string, x: number, y: number) {
	// a tiny highlighter: comments, strings, keywords, numbers
	const parts: Array<[string, string]> = [];
	const comment = s.indexOf('//');
	const body = comment >= 0 ? s.slice(0, comment) : s;
	let last = 0;
	const re = /('[^']*'|\b(?:import|from|const|export|function|return|async|await)\b|\b\d+(?:\.\d+)?\b|\b[A-Z][A-Za-z]+\b)/g;
	for (const m of body.matchAll(re)) {
		if (m.index! > last) parts.push([body.slice(last, m.index), INK]);
		const tok = m[0];
		const col = tok.startsWith("'") ? '#9fe0a8' : KEYWORDS.test(tok) ? '#ff7a66' : /^\d/.test(tok) ? AMBER : '#8fb6ff';
		KEYWORDS.lastIndex = 0;
		parts.push([tok, col]);
		last = m.index! + tok.length;
	}
	parts.push([body.slice(last), INK]);
	if (comment >= 0) parts.push([s.slice(comment), INK3]);
	font(c, 17, 400);
	let cx = x;
	for (const [p, col] of parts) {
		c.fillStyle = col;
		c.fillText(p, cx, y);
		cx += c.measureText(p).width;
	}
	return cx;
}

const code: Paint = (c, t, w, h) => {
	c.fillStyle = '#0b0b10';
	c.fillRect(0, 0, w, h);
	c.fillStyle = PANEL;
	c.fillRect(0, 0, w, 50);
	['invoice.ts', 'pos.ts', 'payroll.ts'].forEach((f, i) => {
		box(c, 18 + i * 140, 10, 128, 34, 8, i === 0 ? '#1b1b22' : undefined);
		text(c, f, 34 + i * 140, 33, 15, i === 0 ? INK : INK3, 500);
	});
	const total = CODE.join('\n').length;
	const typed = Math.floor(clamp((t % 14) / 9) * total);
	let left = typed;
	let cursor: [number, number] = [70, 90];
	CODE.forEach((line, i) => {
		const y = 90 + i * 30;
		text(c, String(i + 1), 44, y, 14, INK3, 400, 'right');
		if (left <= 0) return;
		const shown = line.slice(0, left);
		left -= line.length + 1;
		const end = codeLine(c, shown, 70, y);
		cursor = [end + 2, y];
	});
	if (Math.floor(t * 2) % 2 === 0) {
		c.fillStyle = RED;
		c.fillRect(cursor[0], cursor[1] - 18, 2.5, 22);
	}
	c.fillStyle = PANEL;
	c.fillRect(0, h - 34, w, 34);
	text(c, 'TypeScript · UTF-8 · ✓ no problems', 18, h - 12, 13, INK3);
};

const TERM = [
	['$ npm test', INK],
	['  ✓ invoice totals include VAT 18%', GREEN],
	['  ✓ payroll: EPF 8% + 12%, ETF 3%', GREEN],
	['  ✓ stock deducts on every sale', GREEN],
	['  ✓ reorder raises a purchase order', GREEN],
	['  128 passed · 0 failed · 4.2s', INK2],
	['', INK],
	['$ npm run build', INK],
	['  ✓ built in 6.7s', GREEN],
	['$ deploy --production', INK],
	['  ✓ live · zero downtime', GREEN],
] as const;

const terminal: Paint = (c, t, w, h) => {
	c.fillStyle = '#060608';
	c.fillRect(0, 0, w, h);
	c.fillStyle = PANEL;
	c.fillRect(0, 0, w, 44);
	['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
		c.fillStyle = col;
		c.beginPath();
		c.arc(26 + i * 22, 22, 7, 0, Math.PI * 2);
		c.fill();
	});
	text(c, 'nawora — build', w / 2, 28, 14, INK3, 500, 'center');
	const shown = Math.floor((t % 12) / 0.55);
	TERM.slice(0, shown).forEach(([s, col], i) => text(c, s, 26, 88 + i * 34, 18, col, s.startsWith('$') ? 500 : 400));
	if (shown < TERM.length && Math.floor(t * 2) % 2 === 0) {
		c.fillStyle = INK;
		c.fillRect(26, 88 + shown * 34 - 18, 10, 22);
	}
};

const web: Paint = (c, t, w, h) => {
	// a sample client site in a browser window
	c.fillStyle = '#efe9dd';
	c.fillRect(0, 0, w, h);
	c.fillStyle = '#ddd5c6';
	c.fillRect(0, 0, w, 44);
	box(c, 180, 9, w - 360, 26, 13, '#f7f3ea');
	text(c, 'kandyteaco.lk', w / 2, 28, 14, '#5b574e', 500, 'center');
	const green = '#16392b', gold = '#c9a227';
	text(c, 'Kandy Tea Co.', 40, 92, 22, green, 700);
	['Teas', 'Estates', 'Wholesale', 'Contact'].forEach((s, i) => text(c, s, w - 360 + i * 86, 90, 15, '#3e4a43', 500));
	// hero with drawn hills
	const hy = 116, hh = 290;
	const g = c.createLinearGradient(0, hy, 0, hy + hh);
	g.addColorStop(0, '#2c5a43');
	g.addColorStop(1, '#0f2a1e');
	box(c, 40, hy, w - 80, hh, 16, undefined);
	c.save();
	c.clip();
	c.fillStyle = g;
	c.fillRect(40, hy, w - 80, hh);
	for (let k = 0; k < 4; k++) {
		c.fillStyle = ['#3f7a59', '#336b4c', '#24533a', '#173d2a'][k];
		c.beginPath();
		c.moveTo(40, hy + hh);
		for (let x = 40; x <= w - 40; x += 20) c.lineTo(x, hy + 150 + k * 34 + Math.sin(x * 0.012 + k * 1.7 + t * 0.2) * 22);
		c.lineTo(w - 40, hy + hh);
		c.fill();
	}
	c.restore();
	text(c, 'Fresh from the hills', 80, hy + 92, 42, '#fbf7ee', 600);
	text(c, 'Single-estate Ceylon tea, packed at source.', 80, hy + 126, 17, '#d8e6dc');
	box(c, 80, hy + 150, 150, 46, 23, gold);
	text(c, 'Shop now', 155, hy + 179, 16, green, 700, 'center');
	// product cards
	[['Pekoe', 1450], ['Green', 1890], ['Gift box', 4200]].forEach(([n, p], i) => {
		const x = 40 + i * ((w - 80) / 3 + 0), cw = (w - 80) / 3 - 16;
		box(c, x, hy + hh + 22, cw, 120, 14, '#fbf7ee');
		box(c, x + 14, hy + hh + 36, 70, 92, 10, ['#cfe0d4', '#e6dcc0', '#e9cfc6'][i]);
		text(c, String(n), x + 98, hy + hh + 72, 18, green, 600);
		text(c, 'LKR ' + fmt(Number(p)), x + 98, hy + hh + 98, 15, '#5b574e');
	});
};

const phone: Paint = (c, t, w, h) => {
	c.fillStyle = '#0b0b10';
	c.fillRect(0, 0, w, h);
	text(c, '9:41', 40, 52, 18, INK, 600);
	box(c, w / 2 - 60, 22, 120, 34, 17, '#000');
	text(c, 'Kandy Tea Co.', 36, 120, 26, INK, 600);
	text(c, 'Order #4821', 36, 152, 16, INK3);
	// map with a route
	box(c, 24, 178, w - 48, 300, 20, '#121a16');
	c.strokeStyle = 'rgba(242,238,231,0.06)';
	c.lineWidth = 1;
	for (let i = 0; i < 10; i++) {
		c.beginPath(); c.moveTo(24, 190 + i * 30); c.lineTo(w - 24, 210 + i * 24); c.stroke();
	}
	const route: Array<[number, number]> = [[70, 440], [120, 380], [210, 400], [260, 320], [340, 300], [370, 220]];
	const k = (t % 8) / 8;
	c.strokeStyle = RED;
	c.lineWidth = 5;
	c.lineCap = 'round';
	c.beginPath();
	c.moveTo(route[0][0], route[0][1]);
	route.forEach(([x, y]) => c.lineTo(x, y));
	c.stroke();
	const seg = k * (route.length - 1);
	const i0 = Math.floor(seg), f = seg - i0;
	const a = route[i0], b = route[Math.min(route.length - 1, i0 + 1)];
	c.fillStyle = '#fff';
	c.beginPath();
	c.arc(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 9, 0, Math.PI * 2);
	c.fill();
	// steps
	['Confirmed', 'Packed', 'Out for delivery', 'Delivered'].forEach((s, i) => {
		const y = 530 + i * 70;
		const done = i < 2 || (i === 2);
		c.fillStyle = i < 2 ? GREEN : i === 2 ? RED : 'rgba(242,238,231,0.2)';
		c.beginPath();
		c.arc(46, y - 6, 9, 0, Math.PI * 2);
		c.fill();
		text(c, s, 72, y, 19, done ? INK : INK3, 500);
		if (i === 2) text(c, 'Arriving 4:30 pm', 72, y + 24, 14, INK2);
	});
	box(c, 24, h - 110, w - 48, 70, 35, RED);
	text(c, 'Track live', w / 2, h - 66, 20, '#fff', 600, 'center');
};

/* grow station: social posts, a creator's live, the campaign, search ---------- */

const TEA = '#16392b';
const TEA_DEEP = '#0f2a1e';
const GOLD = '#c9a227';
const CREAM = '#f4ecd8';
const PINK = '#ff6b8b';
const LINK = '#8ab4ff';

/** A heart `s` wide, centred on (x, y). */
function heartPath(c: Ctx, x: number, y: number, s: number) {
	const h = s * 0.9;
	c.beginPath();
	c.moveTo(x, y + h * 0.42);
	c.bezierCurveTo(x - s * 0.08, y + h * 0.3, x - s * 0.5, y + h * 0.08, x - s * 0.5, y - h * 0.17);
	c.bezierCurveTo(x - s * 0.5, y - h * 0.42, x - s * 0.22, y - h * 0.5, x, y - h * 0.26);
	c.bezierCurveTo(x + s * 0.22, y - h * 0.5, x + s * 0.5, y - h * 0.42, x + s * 0.5, y - h * 0.17);
	c.bezierCurveTo(x + s * 0.5, y + h * 0.08, x + s * 0.08, y + h * 0.3, x, y + h * 0.42);
	c.closePath();
}
function heart(c: Ctx, x: number, y: number, s: number, fill: string | null, stroke = INK) {
	heartPath(c, x, y, s);
	if (fill) { c.fillStyle = fill; c.fill(); }
	else { c.strokeStyle = stroke; c.lineWidth = 2.5; c.stroke(); }
}
function bubble(c: Ctx, x: number, y: number, r: number, color = INK) {
	c.strokeStyle = color;
	c.lineWidth = 2.5;
	c.beginPath();
	c.arc(x, y, r, Math.PI * 0.75, Math.PI * 2.55);
	c.lineTo(x - r * 1.05, y + r * 1.05);
	c.closePath();
	c.stroke();
}
function plane(c: Ctx, x: number, y: number, r: number, color = INK) {
	c.strokeStyle = color;
	c.lineWidth = 2.5;
	c.lineJoin = 'round';
	c.beginPath();
	c.moveTo(x - r, y - r * 0.2); c.lineTo(x + r, y - r); c.lineTo(x + r * 0.2, y + r); c.lineTo(x - r * 0.05, y + r * 0.1);
	c.closePath();
	c.stroke();
}
function avatar(c: Ctx, x: number, y: number, r: number, fill: string, letter: string, ring = false) {
	if (ring) {
		const g = c.createLinearGradient(x - r, y + r, x + r, y - r);
		g.addColorStop(0, AMBER);
		g.addColorStop(0.5, RED);
		g.addColorStop(1, '#b0309a');
		c.strokeStyle = g;
		c.lineWidth = 3.5;
		c.beginPath(); c.arc(x, y, r + 5, 0, Math.PI * 2); c.stroke();
	}
	c.fillStyle = fill;
	c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
	text(c, letter, x, y + r * 0.36, r, '#fff', 700, 'center');
}
function tick(c: Ctx, x: number, y: number, r: number) {
	c.fillStyle = '#4c9bff';
	c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
	c.strokeStyle = '#fff';
	c.lineWidth = r * 0.28;
	c.beginPath(); c.moveTo(x - r * 0.45, y); c.lineTo(x - r * 0.1, y + r * 0.35); c.lineTo(x + r * 0.5, y - r * 0.35); c.stroke();
}
function statusBar(c: Ctx, w: number) {
	text(c, '9:41', 34, 44, 18, INK, 600);
	box(c, w / 2 - 56, 16, 112, 32, 16, '#000');
	box(c, w - 70, 30, 32, 15, 4, undefined, INK2);
	c.fillStyle = INK;
	c.fillRect(w - 67, 33, 21, 9);
}
/** Ceylon tea hills at dawn, for photos and reels. */
function hills(c: Ctx, x: number, y: number, w: number, h: number, t: number) {
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	const sky = c.createLinearGradient(0, y, 0, y + h);
	sky.addColorStop(0, '#f5c99b');
	sky.addColorStop(0.5, '#a9c7b3');
	sky.addColorStop(1, '#173d2a');
	c.fillStyle = sky;
	c.fillRect(x, y, w, h);
	c.fillStyle = 'rgba(255,243,222,0.95)';
	c.beginPath(); c.arc(x + w * 0.7, y + h * 0.3, h * 0.08, 0, Math.PI * 2); c.fill();
	for (let k = 0; k < 4; k++) {
		c.fillStyle = ['#6aa47c', '#47835f', '#2d6448', '#1b4532'][k];
		c.beginPath();
		c.moveTo(x, y + h);
		for (let px = 0; px <= w + 14; px += 14) c.lineTo(x + px, y + h * (0.4 + k * 0.14) + Math.sin(px * 0.012 + k * 1.9 + t * 0.12) * h * 0.06);
		c.lineTo(x + w, y + h);
		c.fill();
	}
	// rows of tea bushes on the nearest slope
	c.strokeStyle = 'rgba(12,40,26,0.55)';
	c.lineWidth = 3;
	for (let r = 0; r < 7; r++) {
		const yy = y + h * (0.8 + r * 0.033);
		c.beginPath(); c.moveTo(x - 10, yy); c.quadraticCurveTo(x + w / 2, yy - h * 0.05, x + w + 10, yy + h * 0.015); c.stroke();
	}
	// morning mist
	const mist = c.createLinearGradient(0, y + h * 0.45, 0, y + h * 0.65);
	mist.addColorStop(0, 'rgba(255,255,255,0)');
	mist.addColorStop(0.5, `rgba(255,255,255,${0.18 + 0.06 * Math.sin(t * 0.5)})`);
	mist.addColorStop(1, 'rgba(255,255,255,0)');
	c.fillStyle = mist;
	c.fillRect(x, y + h * 0.45, w, h * 0.2);
	c.restore();
}
/** The tea box, drawn small inside other pictures. */
function teaBoxAt(c: Ctx, x: number, y: number, bw: number) {
	const bh = bw * 1.65;
	c.save();
	c.translate(x, y);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath(); c.ellipse(bw / 2, bh, bw * 0.62, bw * 0.12, 0, 0, Math.PI * 2); c.fill();
	c.scale(bw / 400, bh / 660);
	teaBox(c, 0, 400, 660);
	c.restore();
}
function cup(c: Ctx, x: number, y: number, r: number, t: number, tea = '#8a3b12') {
	c.fillStyle = 'rgba(0,0,0,0.3)';
	c.beginPath(); c.ellipse(x, y + r * 0.95, r * 1.3, r * 0.25, 0, 0, Math.PI * 2); c.fill();
	c.fillStyle = '#f6f1e6';
	c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x - r, y + r, x, y + r); c.quadraticCurveTo(x + r, y + r, x + r, y); c.closePath(); c.fill();
	c.strokeStyle = '#f6f1e6';
	c.lineWidth = r * 0.14;
	c.beginPath(); c.arc(x + r * 1.05, y + r * 0.35, r * 0.28, -1.4, 1.6); c.stroke();
	c.fillStyle = tea;
	c.beginPath(); c.ellipse(x, y, r * 0.92, r * 0.22, 0, 0, Math.PI * 2); c.fill();
	// steam
	c.strokeStyle = 'rgba(255,255,255,0.35)';
	c.lineWidth = r * 0.08;
	for (let k = 0; k < 3; k++) {
		const sx = x - r * 0.4 + k * r * 0.4;
		c.beginPath();
		for (let j = 0; j <= 12; j++) {
			const yy = y - r * 0.2 - j * r * 0.11;
			const xx = sx + Math.sin(j * 0.6 + t * 2 + k) * r * 0.12;
			if (j === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
		}
		c.stroke();
	}
}

/** A photo post in a feed, liked as you watch. */
const post0: Paint = (c, t, w, h) => {
	c.fillStyle = '#000';
	c.fillRect(0, 0, w, h);
	statusBar(c, w);
	text(c, 'Feed', 28, 106, 28, INK, 700);
	heart(c, w - 96, 96, 28, null);
	plane(c, w - 44, 96, 13);
	avatar(c, 50, 166, 22, TEA, 'K', true);
	text(c, 'kandyteaco', 86, 162, 18, INK, 600);
	text(c, 'Kandy, Sri Lanka', 86, 184, 14, INK2);
	text(c, '•••', w - 28, 168, 18, INK, 700, 'right');
	const iy = 206, ih = 450;
	hills(c, 0, iy, w, ih, t);
	const k = (t % 4) / 4;
	if (k < 0.32) {
		c.globalAlpha = 1 - clamp((k - 0.2) / 0.12);
		heart(c, w / 2, iy + ih / 2, 80 + ease(k / 0.1) * 80, '#fff');
		c.globalAlpha = 1;
	}
	heart(c, 40, 700, 32, k > 0.04 ? RED : null);
	bubble(c, 96, 700, 14);
	plane(c, 150, 700, 14);
	const likes = 12480 + Math.floor((t % 120) * 11);
	text(c, `${fmt(likes)} likes`, 24, 756, 18, INK, 600);
	text(c, 'kandyteaco', 24, 788, 17, INK, 600);
	text(c, 'First flush is in. Picked at dawn', 128, 788, 17, INK);
	text(c, 'in the hills above Kandy.', 24, 814, 17, INK);
	text(c, 'View all 318 comments', 24, 848, 16, INK3);
	text(c, '2 hours ago', 24, 876, 13, INK3);
};

/** A short video: the tea box, steaming, with the view count climbing. */
const post1: Paint = (c, t, w, h) => {
	const g = c.createLinearGradient(0, 0, 0, h);
	g.addColorStop(0, '#2a4a3a');
	g.addColorStop(0.6, '#13281e');
	g.addColorStop(1, '#070d0a');
	c.fillStyle = g;
	c.fillRect(0, 0, w, h);
	// soft light behind the product
	const r = c.createRadialGradient(w / 2, 420, 10, w / 2, 420, 300);
	r.addColorStop(0, 'rgba(255,214,160,0.45)');
	r.addColorStop(1, 'rgba(255,214,160,0)');
	c.fillStyle = r;
	c.fillRect(0, 0, w, h);
	c.fillStyle = '#3b2a1f';
	c.fillRect(0, 560, w, 380);
	const bob = Math.sin(t * 1.4) * 6;
	teaBoxAt(c, 92, 250 + bob, 160);
	cup(c, 320, 520, 52, t);
	statusBar(c, w);
	text(c, 'Reels', 28, 104, 26, INK, 700);
	// the rail of actions
	const rx = w - 46;
	heart(c, rx, 470, 40, RED);
	text(c, '48.2K', rx, 512, 15, INK, 600, 'center');
	bubble(c, rx, 572, 17);
	text(c, '1,204', rx, 612, 15, INK, 600, 'center');
	plane(c, rx, 664, 17);
	text(c, '3,310', rx, 704, 15, INK, 600, 'center');
	avatar(c, 46, 760, 20, TEA, 'K');
	text(c, 'kandyteaco', 78, 767, 18, INK, 600);
	box(c, 196, 744, 76, 32, 9, undefined, INK2);
	text(c, 'Follow', 234, 766, 15, INK, 600, 'center');
	text(c, 'Avurudu gift box, packed at the estate', 24, 812, 16, INK);
	// views, counting up
	const views = 612000 + Math.floor((t % 60) * 340);
	c.fillStyle = INK;
	c.beginPath(); c.moveTo(24, 838); c.lineTo(24, 858); c.lineTo(40, 848); c.closePath(); c.fill();
	text(c, `${fmt(views)} views`, 50, 856, 16, INK, 600);
	// playback bar
	c.fillStyle = 'rgba(242,238,231,0.25)';
	c.fillRect(0, h - 8, w, 4);
	c.fillStyle = INK;
	c.fillRect(0, h - 8, w * ((t % 9) / 9), 4);
};

/** A story with a poll, the votes coming in. */
const post2: Paint = (c, t, w, h) => {
	const g = c.createLinearGradient(0, 0, w, h);
	g.addColorStop(0, '#5b2a1a');
	g.addColorStop(0.55, '#2b1a14');
	g.addColorStop(1, '#0d2a1d');
	c.fillStyle = g;
	c.fillRect(0, 0, w, h);
	// progress segments
	const seg = (t % 15) / 5;
	for (let i = 0; i < 3; i++) {
		box(c, 16 + i * ((w - 40) / 3 + 4), 64, (w - 40) / 3, 4, 2, 'rgba(242,238,231,0.3)');
		const f = clamp(seg - i);
		if (f > 0) box(c, 16 + i * ((w - 40) / 3 + 4), 64, ((w - 40) / 3) * f, 4, 2, INK);
	}
	avatar(c, 44, 108, 18, TEA, 'K');
	text(c, 'kandyteaco', 72, 114, 17, INK, 600);
	text(c, '2h', 176, 114, 15, INK2);
	cup(c, 150, 360, 62, t, '#3a1608');
	cup(c, 310, 380, 56, t + 1, '#9a8a2a');
	// the poll sticker
	const py = 520;
	box(c, 44, py, w - 88, 250, 22, '#fbf7ee');
	text(c, 'Black or green?', w / 2, py + 58, 28, '#13201a', 700, 'center');
	const k = ease(((t % 10) - 1) / 3);
	const opts: Array<[string, number]> = [['Black', 64], ['Green', 36]];
	opts.forEach(([label, pct], i) => {
		const y = py + 94 + i * 70;
		box(c, 70, y, w - 140, 52, 14, '#ece6d8');
		box(c, 70, y, Math.max(28, (w - 140) * (pct / 100) * k), 52, 14, i === 0 ? RED : TEA);
		text(c, label, 90, y + 34, 19, i === 0 || k > 0.5 ? '#fff' : '#13201a', 600);
		text(c, `${Math.round(pct * k)}%`, w - 90, y + 34, 19, '#13201a', 700, 'right');
	});
	text(c, `${fmt(Math.round(1862 * k))} votes`, w / 2, py + 236, 14, '#5b574e', 500, 'center');
	box(c, 24, h - 86, w - 110, 52, 26, undefined, 'rgba(242,238,231,0.55)');
	text(c, 'Send message', 48, h - 53, 16, INK2);
	heart(c, w - 50, h - 60, 30, null);
};

/** A creator's profile and the post they made with the brand. */
const post3: Paint = (c, t, w, h) => {
	c.fillStyle = '#000';
	c.fillRect(0, 0, w, h);
	statusBar(c, w);
	avatar(c, 78, 150, 46, '#c45a3c', 'N', true);
	text(c, 'nimmi.eats', 146, 134, 22, INK, 700);
	tick(c, 268, 127, 10);
	text(c, 'Food & travel · Colombo', 146, 162, 15, INK2);
	const stats: Array<[string, string]> = [['1,140', 'posts'], ['248K', 'followers'], ['612', 'following']];
	stats.forEach(([n, l], i) => {
		text(c, n, 70 + i * 140, 240, 22, INK, 700, 'center');
		text(c, l, 70 + i * 140, 264, 14, INK2, 400, 'center');
	});
	box(c, 24, 290, w - 48, 44, 10, '#1d1d24');
	text(c, 'Following', w / 2, 319, 16, INK, 600, 'center');
	text(c, 'Paid partnership with kandyteaco', 24, 372, 15, INK2, 500);
	// the post: morning tea with the box
	const iy = 388, ih = 400;
	const g = c.createLinearGradient(0, iy, 0, iy + ih);
	g.addColorStop(0, '#e9d6b8');
	g.addColorStop(1, '#a8805a');
	c.fillStyle = g;
	c.fillRect(0, iy, w, ih);
	c.fillStyle = '#7a5235';
	c.fillRect(0, iy + ih * 0.66, w, ih * 0.34);
	teaBoxAt(c, 60, iy + 70, 130);
	cup(c, 300, iy + 250, 58, t);
	const liked = (t % 5) > 1.2;
	heart(c, 40, iy + ih + 42, 32, liked ? RED : null);
	bubble(c, 96, iy + ih + 42, 14);
	text(c, `${fmt(24900 + Math.floor((t % 90) * 23))} likes`, 24, iy + ih + 96, 18, INK, 600);
	text(c, 'Morning ritual, sorted.', 24, iy + ih + 126, 17, INK);
};

/** A sponsored post that starts a WhatsApp chat, and the lead it brings in. */
const post4: Paint = (c, t, w, h) => {
	c.fillStyle = '#000';
	c.fillRect(0, 0, w, h);
	statusBar(c, w);
	avatar(c, 46, 112, 22, TEA, 'K');
	text(c, 'kandyteaco', 82, 108, 18, INK, 600);
	text(c, 'Sponsored', 82, 130, 14, INK2);
	const iy = 154, ih = 470;
	const g = c.createLinearGradient(0, iy, 0, iy + ih);
	g.addColorStop(0, TEA);
	g.addColorStop(1, TEA_DEEP);
	c.fillStyle = g;
	c.fillRect(0, iy, w, ih);
	c.strokeStyle = GOLD;
	c.lineWidth = 2;
	c.strokeRect(18, iy + 18, w - 36, ih - 36);
	text(c, 'AVURUDU OFFER', w / 2, iy + 70, 18, GOLD, 600, 'center');
	text(c, '20% off', w / 2, iy + 140, 64, CREAM, 700, 'center');
	text(c, 'gift boxes, this week only', w / 2, iy + 178, 18, CREAM, 400, 'center');
	teaBoxAt(c, w / 2 - 70, iy + 210, 140);
	// call to action
	box(c, 0, iy + ih, w, 64, 0, '#1f2a24');
	text(c, 'Send WhatsApp message', 24, iy + ih + 40, 18, INK, 600);
	c.strokeStyle = INK;
	c.lineWidth = 2.5;
	c.beginPath(); c.moveTo(w - 38, iy + ih + 24); c.lineTo(w - 26, iy + ih + 33); c.lineTo(w - 38, iy + ih + 42); c.stroke();
	heart(c, 40, iy + ih + 110, 30, null);
	bubble(c, 94, iy + ih + 110, 13);
	text(c, '3,204 likes · 286 comments', 24, iy + ih + 160, 16, INK2);
	// a new lead slides in
	const k = (t % 6) / 6;
	const show = ease(k / 0.1) * (1 - ease((k - 0.75) / 0.1));
	if (show > 0.01) {
		const y = 40 + (1 - show) * -90;
		c.globalAlpha = show;
		box(c, 16, y, w - 32, 70, 16, 'rgba(30,30,36,0.96)', 'rgba(242,238,231,0.18)');
		c.fillStyle = GREEN;
		c.beginPath(); c.arc(50, y + 35, 14, 0, Math.PI * 2); c.fill();
		text(c, 'New lead · WhatsApp', 76, y + 30, 16, INK, 600);
		text(c, 'Saved to Nawora CRM', 76, y + 52, 14, INK2);
		c.globalAlpha = 1;
	}
};

const COMMENTS: Array<[string, string, string, boolean]> = [
	['D', 'dilan.k', 'Do you deliver to Galle?', false],
	['K', 'kandyteaco', 'Yes, island-wide in 2 days.', true],
	['S', 'sachi_r', 'Ordered two gift boxes!', false],
	['A', 'amaya.p', 'Best tea I have had this year', false],
	['K', 'kasun.w', 'Price for 10 boxes?', false],
	['K', 'kandyteaco', 'Sent you a WhatsApp message.', true],
	['M', 'malsha.d', 'That packaging though', false],
	['R', 'ruwan.b', 'Gifted these to my team', false],
];
/** Comments arriving under a post, answered by the brand. */
const post5: Paint = (c, t, w, h) => {
	c.fillStyle = '#000';
	c.fillRect(0, 0, w, h);
	statusBar(c, w);
	hills(c, 0, 70, w, 200, t);
	box(c, 0, 250, w, h - 250, 24, '#121217');
	box(c, w / 2 - 30, 264, 60, 5, 3, 'rgba(242,238,231,0.3)');
	text(c, 'Comments', w / 2, 306, 19, INK, 700, 'center');
	const step = (t % 16) / 2;
	const n = Math.floor(step);
	const f = ease((step - n) / 0.4);
	for (let k = 0; k < 6; k++) {
		const ci = (n + k) % COMMENTS.length;
		const [l, name, msg, brandReply] = COMMENTS[ci];
		const y = 350 + k * 92 - f * 92;
		if (y < 320 || y > h - 120) continue;
		c.globalAlpha = Math.min(1, (y - 320) / 40, (h - 120 - y) / 60);
		avatar(c, 46, y + 10, 20, brandReply ? TEA : ['#5b6cff', '#c45a3c', '#8a5cf0', '#2f8f6a'][ci % 4], l);
		text(c, name, 80, y + 4, 15, INK, 600);
		if (brandReply) tick(c, 80 + c.measureText(name).width + 12, y - 1, 7);
		text(c, msg, 80, y + 28, 16, INK);
		heart(c, w - 34, y + 12, 16, ci % 3 === 0 ? RED : null, INK3);
	}
	c.globalAlpha = 1;
	box(c, 16, h - 80, w - 32, 52, 26, '#1d1d24');
	text(c, 'Add a comment', 40, h - 47, 16, INK3);
};

/** A creator going live with the product: what their phone shows. */
const creator: Paint = (c, t, w, h) => {
	const g = c.createLinearGradient(0, 0, 0, h);
	g.addColorStop(0, '#d8b48a');
	g.addColorStop(0.55, '#9c6b45');
	g.addColorStop(1, '#3a2416');
	c.fillStyle = g;
	c.fillRect(0, 0, w, h);
	const glow = c.createRadialGradient(w * 0.3, 260, 20, w * 0.3, 260, 360);
	glow.addColorStop(0, 'rgba(255,240,220,0.5)');
	glow.addColorStop(1, 'rgba(255,240,220,0)');
	c.fillStyle = glow;
	c.fillRect(0, 0, w, h);
	c.fillStyle = '#5a3a24';
	c.fillRect(0, 600, w, h - 600);
	teaBoxAt(c, 70, 330 + Math.sin(t * 0.8) * 4, 150);
	cup(c, 320, 590, 58, t);
	// live badge, viewers, recording time
	box(c, 20, 60, 64, 30, 6, RED);
	text(c, 'LIVE', 52, 81, 15, '#fff', 700, 'center');
	box(c, 92, 60, 92, 30, 6, 'rgba(0,0,0,0.45)');
	text(c, `${(2.4 + Math.sin(t * 0.3) * 0.05).toFixed(1)}K`, 150, 81, 15, '#fff', 600, 'center');
	c.strokeStyle = '#fff';
	c.lineWidth = 2;
	c.beginPath(); c.ellipse(112, 75, 9, 6, 0, 0, Math.PI * 2); c.stroke();
	const sec = 14 + Math.floor(t % 46);
	c.fillStyle = `rgba(225,37,27,${0.5 + 0.5 * Math.sin(t * 6)})`;
	c.beginPath(); c.arc(w - 128, 75, 6, 0, Math.PI * 2); c.fill();
	text(c, `REC 00:${String(sec).padStart(2, '0')}`, w - 24, 81, 16, '#fff', 600, 'right');
	// comments drifting up from the bottom
	const lines = ['sachi_r  that colour!', 'dilan.k  price?', 'amaya.p  ordering now', 'kasun.w  island-wide?', 'nethmi  so good'];
	const s = (t % 10) / 2;
	for (let k = 0; k < 4; k++) {
		const idx = (Math.floor(s) + k) % lines.length;
		const y = h - 170 - k * 40 - (s % 1) * 40;
		c.globalAlpha = clamp(1 - k * 0.28 - (s % 1) * 0.28);
		box(c, 18, y - 24, 250, 32, 16, 'rgba(0,0,0,0.4)');
		text(c, lines[idx], 32, y - 2, 15, '#fff', 500);
	}
	c.globalAlpha = 1;
	// hearts floating up the right side
	for (let k = 0; k < 9; k++) {
		const f = (t * 0.32 + k / 9) % 1;
		const x = w - 60 + Math.sin(f * 9 + k) * 22;
		const y = h - 150 - f * 520;
		c.globalAlpha = Math.sin(f * Math.PI);
		heart(c, x, y, 26 + (k % 3) * 6, [RED, PINK, '#fff'][k % 3]);
	}
	c.globalAlpha = 1;
	c.strokeStyle = '#fff';
	c.lineWidth = 5;
	c.beginPath(); c.arc(w / 2, h - 70, 32, 0, Math.PI * 2); c.stroke();
	c.fillStyle = RED;
	box(c, w / 2 - 13, h - 83, 26, 26, 6, RED);
};

const CHANNELS: Array<[string, number, string]> = [
	['Instagram', 712, PINK], ['Facebook', 538, '#5b8def'], ['TikTok', 296, INK], ['Google Ads', 248, AMBER], ['Creators', 126, GOLD],
];
const DAY_LEADS = [62, 78, 85, 96, 110, 104, 126, 138, 150, 158, 166, 182, 228, 237]; // sums to 1,920
/** The campaign dashboard: one launch across every channel, and what it earned. */
const campaign: Paint = (c, t, w, h) => {
	chrome(c, w, h, 'Campaigns', 'Avurudu launch · Kandy Tea Co.', t);
	const loop = t % 12;
	const kpis: Array<[string, string, string]> = [
		['Reach', '1.24M', '+38%'], ['Engagement', '6.8%', '+2.1 pts'], ['Leads', fmt(Math.round(1920 * ease(loop / 2.5))), '+64%'],
		['Cost per lead', 'LKR 142', '-22%'], ['ROAS', '4.6×', 'LKR 1.25M'],
	];
	const tw = (w - 60 - 4 * 12) / 5;
	kpis.forEach(([l, v, d], i) => {
		const x = 30 + i * (tw + 12);
		box(c, x, 76, tw, 96, 12, i === 4 ? 'rgba(225,37,27,0.14)' : PANEL, i === 4 ? 'rgba(225,37,27,0.5)' : undefined);
		text(c, l, x + 16, 102, 14, INK2);
		text(c, v, x + 16, 140, 28, INK, 600);
		text(c, d, x + 16, 162, 13, i === 4 ? INK2 : GREEN, 500);
	});
	// leads per day
	box(c, 30, 188, 560, 382, 12, PANEL);
	text(c, 'Leads per day', 50, 220, 16, INK, 600);
	text(c, 'Spend LKR 272,640', 570, 220, 14, INK3, 400, 'right');
	const max = 240, bx = 56, by = 540, bw = 30, gap = 6.5;
	DAY_LEADS.forEach((v, i) => {
		const k = ease((loop - 0.2 - i * 0.08) / 0.8);
		const bh = (v / max) * 270 * k;
		box(c, bx + i * (bw + gap), by - bh, bw, bh, 5, i >= 12 ? RED : 'rgba(242,238,231,0.32)');
	});
	// running total
	c.strokeStyle = GREEN;
	c.lineWidth = 2.5;
	c.beginPath();
	let sum = 0;
	DAY_LEADS.forEach((v, i) => {
		sum += v;
		const x = bx + i * (bw + gap) + bw / 2, y = by - (sum / 1920) * 270;
		const k = clamp((loop - 1.2) / 1.6) * DAY_LEADS.length;
		if (i > k) return;
		if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
	});
	c.stroke();
	text(c, 'Day 1', bx, by + 22, 12, INK3);
	text(c, 'Day 14', bx + 13 * (bw + gap) + bw, by + 22, 12, INK3, 400, 'right');
	// leads by channel
	box(c, 606, 188, 324, 382, 12, PANEL);
	text(c, 'Leads by channel', 626, 220, 16, INK, 600);
	CHANNELS.forEach(([n, v, col], i) => {
		const y = 262 + i * 50;
		const k = ease((loop - 0.6 - i * 0.12) / 1);
		text(c, n, 626, y, 15, INK2);
		text(c, fmt(Math.round(v * k)), 910, y, 15, INK, 600, 'right');
		box(c, 626, y + 10, 284, 8, 4, 'rgba(242,238,231,0.08)');
		box(c, 626, y + 10, Math.max(8, 284 * (v / 712) * k), 8, 4, col);
	});
	// every lead goes to the CRM
	const f = (t % 3) / 3;
	box(c, 626, 516, 284, 38, 19, 'rgba(61,220,132,0.12)', 'rgba(61,220,132,0.45)');
	c.fillStyle = GREEN;
	c.beginPath(); c.arc(646 + f * 244, 535, 5, 0, Math.PI * 2); c.fill();
	text(c, 'Every lead → Nawora CRM', 768, 541, 14, GREEN, 600, 'center');
};

/** A search for the client's product: an AI answer that cites them, and the top result. */
const search: Paint = (c, t, w, h) => {
	c.fillStyle = '#0e0f13';
	c.fillRect(0, 0, w, h);
	const loop = t % 12;
	const q = 'ceylon tea gift box';
	const typed = q.slice(0, Math.floor(clamp(loop / 1.6) * q.length));
	box(c, 30, 24, w - 60, 52, 26, '#1b1c22', 'rgba(242,238,231,0.12)');
	c.strokeStyle = INK2;
	c.lineWidth = 2.5;
	c.beginPath(); c.arc(62, 48, 9, 0, Math.PI * 2); c.moveTo(69, 55); c.lineTo(76, 62); c.stroke();
	text(c, typed, 92, 57, 19, INK);
	if (loop < 1.8 && Math.sin(t * 10) > 0) { c.fillStyle = INK; font(c, 19); c.fillRect(92 + c.measureText(typed).width + 3, 38, 2, 24); }
	['All', 'Images', 'Shopping', 'Maps'].forEach((s, i) => text(c, s, 60 + i * 96, 108, 15, i === 0 ? INK : INK3, i === 0 ? 600 : 400));
	c.fillStyle = INK;
	c.fillRect(48, 118, 46, 2);
	const show = ease((loop - 1.9) / 0.8);
	c.globalAlpha = show;
	// the AI answer
	box(c, 30, 136, 620, 200, 16, 'rgba(138,180,255,0.07)', 'rgba(138,180,255,0.25)');
	c.fillStyle = LINK;
	c.beginPath();
	const sx = 58, sy = 166;
	c.moveTo(sx, sy - 12); c.quadraticCurveTo(sx + 2, sy - 2, sx + 12, sy); c.quadraticCurveTo(sx + 2, sy + 2, sx, sy + 12);
	c.quadraticCurveTo(sx - 2, sy + 2, sx - 12, sy); c.quadraticCurveTo(sx - 2, sy - 2, sx, sy - 12);
	c.fill();
	text(c, 'AI overview', 80, 172, 16, INK, 600);
	const lines = [
		'For a Ceylon tea gift box, Kandy Tea Co. packs single-estate',
		'teas at source, with island-wide delivery in two days. Their',
		'Avurudu gift box is a popular choice for corporate gifting.',
	];
	lines.forEach((s, i) => text(c, s, 52, 210 + i * 28, 16, i === 0 ? INK : INK2));
	box(c, 52, 288, 150, 30, 15, 'rgba(138,180,255,0.16)');
	text(c, 'kandyteaco.lk', 127, 308, 14, LINK, 600, 'center');
	box(c, 212, 288, 120, 30, 15, 'rgba(242,238,231,0.06)');
	text(c, '+2 sources', 272, 308, 14, INK3, 500, 'center');
	// the first result, and its climb
	const ry = 360;
	box(c, 30, ry, 620, 118, 14, 'rgba(242,238,231,0.03)');
	avatar(c, 60, ry + 34, 14, TEA, 'K');
	text(c, 'Kandy Tea Co.', 86, ry + 30, 15, INK, 600);
	text(c, 'kandyteaco.lk › gift-boxes', 86, ry + 50, 13, INK3);
	text(c, 'Ceylon Tea Gift Boxes · Packed at the Estate', 46, ry + 84, 20, LINK, 500);
	text(c, 'Single-estate black and green teas in a gift box. Island-wide delivery.', 46, ry + 108, 14, INK2);
	box(c, 560, ry + 16, 76, 30, 15, 'rgba(61,220,132,0.14)');
	text(c, '#1 ↑4', 598, ry + 36, 14, GREEN, 700, 'center');
	for (let i = 0; i < 2; i++) {
		const y = ry + 140 + i * 46;
		box(c, 46, y, 220 - i * 40, 10, 5, 'rgba(242,238,231,0.12)');
		box(c, 46, y + 18, 480 - i * 60, 8, 4, 'rgba(242,238,231,0.06)');
	}
	// what it brings in
	box(c, 670, 136, 260, 196, 16, PANEL);
	text(c, 'Organic clicks', 690, 168, 15, INK2);
	text(c, '+218%', 690, 212, 34, GREEN, 600);
	c.strokeStyle = GREEN;
	c.lineWidth = 2.5;
	c.beginPath();
	for (let i = 0; i <= 20; i++) {
		const x = 690 + i * 11, y = 310 - Math.pow(i / 20, 1.7) * 70 - Math.sin(i * 1.3) * 4;
		if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
	}
	c.stroke();
	box(c, 670, 348, 260, 130, 16, PANEL);
	text(c, 'Business profile', 690, 380, 15, INK2);
	text(c, '4.9', 690, 428, 34, INK, 600);
	for (let i = 0; i < 5; i++) {
		const cx = 760 + i * 30, cy = 416;
		c.fillStyle = AMBER;
		c.beginPath();
		for (let k = 0; k < 10; k++) {
			const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 5 : 12;
			c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
		}
		c.closePath();
		c.fill();
	}
	text(c, '312 reviews', 690, 458, 14, INK3);
	c.globalAlpha = 1;
};

/* design station -------------------------------------------------------------- */

/* the brand artboard: the real mark, built dot by dot, and the identity around it */

let wordPaths: [Path2D, Path2D] | null = null;
const words = () => (wordPaths ??= [new Path2D(WORDMARK), new Path2D(WORDMARK_TAG)]);

const THREAD_ORDER = LOGO_THREAD_ORDER;

/** Draws the mark at (x, y), cell size `cell`; `k` (0..1) builds it dot by dot in thread order. */
export function drawMark(c: Ctx, x: number, y: number, cell: number, k = 1, ghosts = true) {
	const full = cell * LOGO_DOT_FILL;
	if (ghosts) {
		c.fillStyle = 'rgba(250,248,245,0.16)';
		LOGO_RADII.forEach((r, i) => {
			if (r > 0) return;
			c.beginPath();
			c.arc(x + (i % 7 + 0.5) * cell, y + (Math.floor(i / 7) + 0.5) * cell, full * LOGO_GHOST, 0, Math.PI * 2);
			c.fill();
		});
	}
	const n = THREAD_ORDER.length;
	THREAD_ORDER.forEach((i, j) => {
		const grow = clamp(k * (n + 4) - j, 0, 1);
		if (grow <= 0) return;
		const pop = grow < 1 ? ease(grow) * (1 + 0.25 * Math.sin(grow * Math.PI)) : 1;
		c.fillStyle = i === LOGO_RED_INDEX ? LOGO_RED : LOGO_PAPER;
		c.beginPath();
		c.arc(x + (i % 7 + 0.5) * cell, y + (Math.floor(i / 7) + 0.5) * cell, Math.max(0.1, full * LOGO_RADII[i] * pop), 0, Math.PI * 2);
		c.fill();
	});
}

/** Draws the wordmark with its left edge at x, baseline at y, `width` wide. */
export function drawWordmark(c: Ctx, x: number, y: number, width: number, color = LOGO_PAPER, tag = true) {
	const k = width / (WORDMARK_X1 - WORDMARK_X0);
	const [word, sub] = words();
	c.save();
	c.translate(x - WORDMARK_X0 * k, y);
	c.scale(k, k);
	c.fillStyle = color;
	c.fill(word);
	if (tag) {
		c.globalAlpha *= 0.74;
		c.fill(sub);
	}
	c.restore();
}

const ARCHIVO = 'Archivo, "Helvetica Neue", Arial, sans-serif';
const PLEX = '"IBM Plex Mono", ui-monospace, monospace';

const brand: Paint = (c, t, w, h) => {
	c.fillStyle = LOGO_INK;
	c.fillRect(0, 0, w, h);
	c.strokeStyle = 'rgba(250,248,245,0.045)';
	c.lineWidth = 1;
	for (let x = 0; x < w; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
	for (let y = 0; y < h; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
	c.font = `500 15px ${PLEX}`;
	c.fillStyle = 'rgba(250,248,245,0.45)';
	c.textAlign = 'left';
	c.fillText('BRAND IDENTITY · NAWORA INNOVATIONS', 40, 48);
	c.textAlign = 'right';
	c.fillText('ARTBOARD 01 · MARK', w - 40, 48);

	// the mark on its construction grid, built in the order the thread runs
	const loop = t % 14;
	const build = clamp(loop / 5);
	const cell = 64, ox = 70, oy = 110;
	c.strokeStyle = 'rgba(250,248,245,0.1)';
	for (let i = 0; i <= 7; i++) {
		c.beginPath(); c.moveTo(ox + i * cell, oy); c.lineTo(ox + i * cell, oy + 7 * cell); c.stroke();
		c.beginPath(); c.moveTo(ox, oy + i * cell); c.lineTo(ox + 7 * cell, oy + i * cell); c.stroke();
	}
	// the diagonal's guide and two construction circles
	c.strokeStyle = 'rgba(225,37,27,0.55)';
	c.setLineDash([7, 7]);
	c.beginPath(); c.moveTo(ox + 2.5 * cell, oy + 0.5 * cell); c.lineTo(ox + 4.5 * cell, oy + 6.5 * cell); c.stroke();
	c.beginPath(); c.arc(ox + 3.5 * cell, oy + 3.5 * cell, cell * 3.5, 0, Math.PI * 2); c.stroke();
	c.setLineDash([]);
	drawMark(c, ox, oy, cell, build);
	if (build >= 1) {
		// the halftone: dots shrink toward the ends of the diagonal
		const show = clamp((loop - 5.4) / 0.6);
		c.globalAlpha = show;
		const notes: Array<[number, string]> = [[3 * 7 + 3, 'r 1.00'], [1 * 7 + 3, 'r 0.36'], [6 * 7 + 4, 'r 0.64']];
		notes.forEach(([i, label]) => {
			const cx = ox + (i % 7 + 0.5) * cell, cy = oy + (Math.floor(i / 7) + 0.5) * cell;
			c.strokeStyle = 'rgba(225,37,27,0.9)';
			c.beginPath(); c.arc(cx, cy, cell * LOGO_DOT_FILL * LOGO_RADII[i] + 5, 0, Math.PI * 2); c.stroke();
			c.beginPath(); c.moveTo(cx + cell * 0.45, cy); c.lineTo(ox + 7 * cell + 22, cy); c.stroke();
			c.font = `500 15px ${PLEX}`;
			c.fillStyle = LOGO_PAPER;
			c.textAlign = 'left';
			c.fillText(label, ox + 7 * cell + 28, cy + 5);
		});
		// the red dot: where every project starts
		const red = ox + 6.5 * cell, ry = oy + 0.5 * cell;
		const pulse = (t * 1.2) % 1;
		c.strokeStyle = `rgba(225,37,27,${0.8 * (1 - pulse)})`;
		c.lineWidth = 2;
		c.beginPath(); c.arc(red, ry, cell * 0.5 + pulse * cell * 0.8, 0, Math.PI * 2); c.stroke();
		c.lineWidth = 1;
		c.globalAlpha = 1;
	}
	c.font = `500 14px ${PLEX}`;
	c.fillStyle = 'rgba(250,248,245,0.45)';
	c.textAlign = 'left';
	c.fillText('7 × 7 GRID · 14.29 UNIT · HALFTONE DIAGONAL', ox, oy + 7 * cell + 40);

	// the wordmark, its colours as dots, and the typefaces
	const rx = 690;
	drawWordmark(c, rx, 190, 450);
	c.font = `500 14px ${PLEX}`;
	c.fillStyle = 'rgba(250,248,245,0.45)';
	c.fillText('COLOUR', rx, 300);
	const sw: Array<[string, string, string]> = [['Red', LOGO_RED, '#E1251B'], ['Ink', '#13203a', '#081120'], ['Paper', LOGO_PAPER, '#FAF8F5'], ['Gold', LOGO_GOLD, '#C9A227']];
	sw.forEach(([name, col, hex], i) => {
		const x = rx + 22 + i * 118, y = 352;
		c.fillStyle = col;
		c.beginPath(); c.arc(x, y, 24, 0, Math.PI * 2); c.fill();
		c.strokeStyle = 'rgba(250,248,245,0.25)';
		c.beginPath(); c.arc(x, y, 24, 0, Math.PI * 2); c.stroke();
		c.font = `600 16px ${ARCHIVO}`;
		c.fillStyle = LOGO_PAPER;
		c.fillText(name, x - 22, y + 52);
		c.font = `400 13px ${PLEX}`;
		c.fillStyle = 'rgba(250,248,245,0.5)';
		c.fillText(hex, x - 22, y + 72);
	});
	c.font = `500 14px ${PLEX}`;
	c.fillStyle = 'rgba(250,248,245,0.45)';
	c.fillText('TYPE', rx, 486);
	c.font = `600 104px ${ARCHIVO}`;
	c.fillStyle = LOGO_PAPER;
	c.fillText('Aa', rx - 4, 600);
	c.font = `600 24px ${ARCHIVO}`;
	c.fillText('Archivo', rx + 160, 548);
	c.font = `400 17px ${ARCHIVO}`;
	c.fillStyle = 'rgba(250,248,245,0.7)';
	c.fillText('Headlines and body', rx + 160, 576);
	c.font = `400 16px ${PLEX}`;
	c.fillStyle = 'rgba(250,248,245,0.7)';
	c.fillText('IBM Plex Mono · labels', rx + 160, 604);
};

const wire: Paint = (c, t, w, h) => {
	c.fillStyle = '#0c0c10';
	c.fillRect(0, 0, w, h);
	const loop = t % 9;
	const blocks: Array<[number, number, number, number, string]> = [
		[30, 24, w - 60, 46, 'Header'],
		[30, 90, w * 0.55, 200, 'Hero'],
		[w * 0.55 + 46, 90, w * 0.45 - 76, 200, 'Image'],
		[30, 310, (w - 90) / 3, 150, 'Product'],
		[30 + (w - 90) / 3 + 15, 310, (w - 90) / 3, 150, 'Product'],
		[30 + ((w - 90) / 3 + 15) * 2, 310, (w - 90) / 3, 150, 'Product'],
		[30, 480, w - 60, 90, 'Footer'],
	];
	blocks.forEach(([x, y, bw, bh, label], i) => {
		const k = ease((loop - i * 0.45) / 0.6);
		if (k <= 0) return;
		c.globalAlpha = k;
		c.setLineDash([8, 6]);
		box(c, x, y + (1 - k) * 18, bw, bh, 10, 'rgba(242,238,231,0.04)', 'rgba(242,238,231,0.35)');
		c.setLineDash([]);
		text(c, label, x + 16, y + (1 - k) * 18 + 30, 16, INK2, 500);
		c.globalAlpha = 1;
	});
	// a designer's cursor
	const cx = 200 + Math.sin(t * 0.9) * 220 + 200, cy = 260 + Math.cos(t * 0.7) * 160;
	c.fillStyle = '#fff';
	c.beginPath();
	c.moveTo(cx, cy); c.lineTo(cx, cy + 26); c.lineTo(cx + 7, cy + 19); c.lineTo(cx + 18, cy + 19);
	c.closePath();
	c.fill();
	box(c, cx + 18, cy + 22, 64, 26, 13, RED);
	text(c, 'Design', cx + 50, cy + 40, 13, '#fff', 600, 'center');
};

/* print station: paper artwork (static) --------------------------------------- */

const card: Paint = (c, _t, w, h) => {
	c.fillStyle = '#123527';
	c.fillRect(0, 0, w, h);
	c.strokeStyle = '#c9a227';
	c.lineWidth = 3;
	c.beginPath();
	c.ellipse(130, h / 2, 44, 70, -0.6, 0, Math.PI * 2);
	c.stroke();
	c.beginPath(); c.moveTo(90, h / 2 + 50); c.quadraticCurveTo(130, h / 2, 170, h / 2 - 50); c.stroke();
	text(c, 'Kandy Tea Co.', 230, h / 2 - 6, 54, '#f4ecd8', 700);
	text(c, 'SINGLE-ESTATE CEYLON TEA', 232, h / 2 + 40, 20, '#c9a227', 600);
	text(c, 'Sample design', w - 40, h - 30, 16, 'rgba(244,236,216,0.5)', 400, 'right');
};

const letter: Paint = (c, _t, w, h) => {
	c.fillStyle = '#f6f3ec';
	c.fillRect(0, 0, w, h);
	c.fillStyle = '#123527';
	c.fillRect(0, 0, w, 90);
	text(c, 'Kandy Tea Co.', 40, 58, 30, '#f4ecd8', 700);
	c.fillStyle = '#c9a227';
	c.fillRect(0, 90, w, 6);
	for (let i = 0; i < 16; i++) {
		c.fillStyle = 'rgba(30,40,35,0.14)';
		c.fillRect(40, 150 + i * 30, w - 80 - (i % 4 === 3 ? 160 : 0), 9);
	}
	text(c, 'Peradeniya Road, Kandy · kandyteaco.lk', 40, h - 34, 14, '#5b574e');
};

const brochure: Paint = (c, _t, w, h) => {
	c.fillStyle = '#f4efe4';
	c.fillRect(0, 0, w, h);
	const pw = w / 3;
	[['#2c5a43', 'Our estates'], ['#c9a227', 'The harvest'], ['#123527', 'Order today']].forEach(([col, title], i) => {
		box(c, i * pw + 24, 24, pw - 48, h * 0.5, 10, col);
		text(c, title, i * pw + 24, h * 0.5 + 70, 30, '#123527', 700);
		for (let k = 0; k < 6; k++) {
			c.fillStyle = 'rgba(30,40,35,0.14)';
			c.fillRect(i * pw + 24, h * 0.5 + 100 + k * 24, pw - 60 - (k % 3) * 30, 8);
		}
	});
	c.strokeStyle = 'rgba(0,0,0,0.12)';
	c.beginPath(); c.moveTo(pw, 0); c.lineTo(pw, h); c.moveTo(pw * 2, 0); c.lineTo(pw * 2, h); c.stroke();
};

const cardBack: Paint = (c, _t, w, h) => {
	c.fillStyle = '#f4ecd8';
	c.fillRect(0, 0, w, h);
	c.fillStyle = '#c9a227';
	c.fillRect(0, h - 14, w, 14);
	text(c, 'Nadeesha Perera', 56, 118, 40, '#123527', 700);
	text(c, 'Estate manager', 58, 158, 22, '#2c5a43', 500);
	text(c, '+94 81 000 0000', 58, 262, 20, '#3d3a33');
	text(c, 'hello@kandyteaco.lk', 58, 294, 20, '#3d3a33');
	text(c, 'Peradeniya Road, Kandy', 58, 326, 20, '#3d3a33');
	c.strokeStyle = '#c9a227';
	c.lineWidth = 2.5;
	c.beginPath();
	c.ellipse(w - 120, 150, 34, 54, -0.6, 0, Math.PI * 2);
	c.stroke();
};

/** The front of a tea box: the packaging on the print table. */
const teaBox: Paint = (c, _t, w, h) => {
	c.fillStyle = '#123527';
	c.fillRect(0, 0, w, h);
	c.strokeStyle = '#c9a227';
	c.lineWidth = 3;
	c.strokeRect(22, 22, w - 44, h - 44);
	c.beginPath();
	c.ellipse(w / 2, h * 0.3, 52, 84, -0.6, 0, Math.PI * 2);
	c.stroke();
	c.beginPath(); c.moveTo(w / 2 - 46, h * 0.3 + 60); c.quadraticCurveTo(w / 2, h * 0.3, w / 2 + 46, h * 0.3 - 60); c.stroke();
	text(c, 'Kandy', w / 2, h * 0.58, 58, '#f4ecd8', 700, 'center');
	text(c, 'Tea Co.', w / 2, h * 0.58 + 58, 58, '#f4ecd8', 700, 'center');
	text(c, 'CEYLON BLACK TEA', w / 2, h * 0.58 + 112, 20, '#c9a227', 600, 'center');
	text(c, '100 g', w / 2, h - 52, 22, 'rgba(244,236,216,0.7)', 500, 'center');
};

/* small floating chips -------------------------------------------------------- */

export const CHIPS: Array<[string, string]> = [
	// in the order of the spots they float at: design, build, the ring, proof and print
	['Brand kit ✓', GREEN], ['24 frames · Figma', INK],
	['VAT 18%', INK], ['200 OK', GREEN], ['✓ Paid', GREEN],
	['EPF 8%', INK], ['ETF 3%', INK], ['LKR 4.81M', INK], ['Low stock', RED], ['PO-20481', AMBER], ['+18.6%', GREEN],
	['Won ✓', GREEN], ['Loyalty 5%', INK], ['Quote sent', AMBER],
	// marketing, at the grow station
	['+1,240 followers', GREEN], ['New lead · FB form', AMBER], ['Reel · 612K views', INK],
	['Rank #1 · Google', GREEN], ['ROAS 4.6×', GREEN], ['WhatsApp enquiry', GREEN],
];

/** Width of a chip's canvas for its label, so long labels fit. */
function chipWidth(label: string) {
	const c = document.createElement('canvas').getContext('2d')!;
	font(c, 36, 500);
	return Math.ceil(c.measureText(label).width + 84 / 2 + 22 + 34);
}

function chip(label: string, color: string): Paint {
	return (c, _t, w, h) => {
		c.clearRect(0, 0, w, h);
		box(c, 4, 4, w - 8, h - 8, (h - 8) / 2, 'rgba(14,12,14,0.88)', 'rgba(242,238,231,0.22)');
		c.fillStyle = color;
		c.beginPath();
		c.arc(h / 2 + 2, h / 2, 9, 0, Math.PI * 2);
		c.fill();
		text(c, label, h / 2 + 22, h / 2 + 13, 36, INK, 500);
	};
}

/* registry -------------------------------------------------------------------- */

const LIVE: Record<string, [Paint, number, number]> = {
	payroll: [payroll, 960, 600],
	pos: [pos, 960, 600],
	margin: [margin, 960, 600],
	erp: [erp, 960, 600],
	stock: [stock, 960, 600],
	crm: [crm, 960, 600],
	code: [code, 960, 600],
	terminal: [terminal, 960, 600],
	web: [web, 960, 600],
	phone: [phone, 450, 940],
	brand: [brand, 1200, 720],
	wire: [wire, 960, 600],
	post0: [post0, 450, 940],
	post1: [post1, 450, 940],
	post2: [post2, 450, 940],
	post3: [post3, 450, 940],
	post4: [post4, 450, 940],
	post5: [post5, 450, 940],
	creator: [creator, 450, 940],
	campaign: [campaign, 960, 600],
	search: [search, 960, 600],
};
const STATIC: Record<string, [Paint, number, number]> = {
	card: [card, 700, 400],
	letter: [letter, 500, 707],
	brochure: [brochure, 900, 640],
	cardback: [cardBack, 700, 400],
	teabox: [teaBox, 400, 660],
};

/** Makes the canvas painter for one screen. `scale` lowers the resolution on small devices. */
export function painter(kind: string, scale = 1): Painter {
	let entry = LIVE[kind] ?? STATIC[kind];
	let live = kind in LIVE;
	if (!entry && kind.startsWith('chip:')) {
		const [label, color] = CHIPS[Number(kind.slice(5))];
		entry = [chip(label, color), chipWidth(label), 84];
		live = false;
	}
	const [paint, w, h] = entry;
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(w * scale);
	canvas.height = Math.round(h * scale);
	const c = canvas.getContext('2d')!;
	return {
		canvas,
		live,
		draw(t: number) {
			c.setTransform(scale, 0, 0, scale, 0, 0);
			paint(c, t, w, h);
		},
	};
}
