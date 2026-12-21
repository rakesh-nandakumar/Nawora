/**
 * The interfaces shown on the hero's floating screens, painted on 2D canvases
 * that the 3D scene uses as textures. Each painter loops on its own clock, so
 * a screen keeps working while the camera looks at it.
 *
 * Sample figures are consistent with each other: the payslip adds up, the
 * receipt totals, the margin and the profit agree.
 */

const INK = '#f2eee7';
const INK2 = 'rgba(242,238,231,0.64)';
const INK3 = 'rgba(242,238,231,0.36)';
const LINE = 'rgba(242,238,231,0.10)';
const RED = '#ff3a26';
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
	// app mark: a small dotted N
	for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
		const on = i === 0 || i === 2 || i === 1 && (j === 1 || j === 2);
		if (!on) continue;
		c.fillStyle = i === 1 ? RED : INK;
		c.beginPath();
		c.arc(30 + i * 7, 18 + j * 7, 2.2, 0, Math.PI * 2);
		c.fill();
	}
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

/* design station -------------------------------------------------------------- */

/** The Nawora initial as a dot grid: 5 columns × 7 rows. */
const N_DOTS = (() => {
	const out: Array<[number, number]> = [];
	for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
		const diag = Math.abs(col - (r * 4) / 6) < 0.55;
		if (col === 0 || col === 4 || diag) out.push([col, r]);
	}
	return out;
})();

const brand: Paint = (c, t, w, h) => {
	c.fillStyle = '#0c0c10';
	c.fillRect(0, 0, w, h);
	// artboard grid
	c.strokeStyle = 'rgba(242,238,231,0.05)';
	c.lineWidth = 1;
	for (let x = 0; x < w; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
	for (let y = 0; y < h; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
	text(c, 'Brand identity · Artboard 01', 34, 46, 16, INK3, 500);
	// construction circles and the dotted N, dot by dot
	const ox = 120, oy = 150, step = 62;
	c.strokeStyle = 'rgba(255,58,38,0.35)';
	c.setLineDash([6, 6]);
	c.beginPath(); c.arc(ox + 2 * step, oy + 3 * step, 3.6 * step, 0, Math.PI * 2); c.stroke();
	c.beginPath(); c.rect(ox - 30, oy - 30, 4 * step + 60, 6 * step + 60); c.stroke();
	c.setLineDash([]);
	const shown = Math.floor(((t % 10) / 5) * N_DOTS.length);
	N_DOTS.forEach(([col, r], i) => {
		const on = i < shown;
		c.fillStyle = on ? (col > 0 && col < 4 ? RED : INK) : 'rgba(242,238,231,0.08)';
		c.beginPath();
		c.arc(ox + col * step, oy + r * step, on ? 20 : 18, 0, Math.PI * 2);
		c.fill();
	});
	text(c, 'Nawora', ox - 20, oy + 6 * step + 110, 64, INK, 700);
	text(c, 'I N N O V A T I O N S', ox - 16, oy + 6 * step + 146, 18, INK2, 500);
	// swatches
	const sx = 640;
	text(c, 'Colour', sx, 120, 15, INK3, 500);
	[['Signal red', '#FF3A26', RED], ['Paper', '#F2EEE7', INK], ['Night', '#08080B', '#08080b'], ['Leaf', '#3DDC84', GREEN]].forEach(([n, hex, col], i) => {
		const x = sx + (i % 2) * 260, y = 140 + Math.floor(i / 2) * 140;
		box(c, x, y, 110, 110, 14, col, LINE);
		text(c, n, x + 126, y + 44, 20, INK, 500);
		text(c, hex, x + 126, y + 72, 16, INK3);
	});
	// type specimen
	text(c, 'Type', sx, 470, 15, INK3, 500);
	text(c, 'Aa', sx, 600, 130, INK, 300);
	text(c, 'Geist Light 300', sx + 200, 540, 22, INK, 300);
	text(c, 'Geist Regular 400', sx + 200, 574, 22, INK, 400);
	text(c, 'Geist Semibold 600', sx + 200, 608, 22, INK, 600);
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
	['+18.6%', GREEN], ['EPF 8%', INK], ['ETF 3%', INK], ['VAT 18%', INK], ['✓ Paid', GREEN],
	['LKR 4.81M', INK], ['PO-20481', AMBER], ['Low stock', RED], ['Won ✓', GREEN], ['200 OK', GREEN],
	['APIT', INK], ['Loyalty 5%', INK], ['GRN #3317', INK], ['Quote sent', AMBER],
];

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
		entry = [chip(label, color), 300, 84];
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
