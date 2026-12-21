/**
 * Layout of the home hero's 3D story, shared by the page markup
 * (ThreadHero.astro), the DOM choreography (thread-hero.ts) and the WebGL
 * scene (scene.ts). Pure data: no three.js here, so the page can import it.
 *
 * The story opens on the Nawora mark, whose red dot becomes the spark. Seen
 * from above, the thread then runs up the left stroke, down the diagonal and
 * up the right stroke of a capital N. The camera rides it past six stations,
 * and at the end the letter it wrote condenses back into the mark.
 *
 *   x: left/right   y: up   z: toward the viewer (the story runs toward -z)
 */

export type V3 = [number, number, number];

/** One beat of the story, as a share of the hero's scroll (0..1). */
export interface Beat {
	id: string;
	short: string;
	start: number;
	end: number;
	/** where the words sit: bottom left, bottom right or centred */
	side: 'l' | 'r' | 'c';
}

export const BEATS: Beat[] = [
	{ id: 'intro', short: 'Start', start: 0, end: 0.045, side: 'l' },
	{ id: 'idea', short: 'The idea', start: 0.05, end: 0.115, side: 'l' },
	{ id: 'design', short: 'Design', start: 0.12, end: 0.225, side: 'l' },
	{ id: 'build', short: 'Build', start: 0.23, end: 0.33, side: 'r' },
	{ id: 'grow', short: 'Grow', start: 0.335, end: 0.455, side: 'l' },
	{ id: 'run', short: 'Run', start: 0.465, end: 0.57, side: 'l' },
	{ id: 'decide', short: 'Decide', start: 0.575, end: 0.665, side: 'r' },
	{ id: 'proof', short: 'Proof', start: 0.675, end: 0.765, side: 'l' },
	{ id: 'print', short: 'Print', start: 0.775, end: 0.86, side: 'r' },
	{ id: 'finale', short: 'One team', start: 0.875, end: 1, side: 'l' },
];

/* the mark ------------------------------------------------------------------- */

const SPARK_X = -24;
/** Size of one cell of the mark in the cold open; its red dot sits on the spark. */
export const LOGO_CELL = 0.46;
/** Where cell i (0..48, row by row) of the opening mark sits: upright, facing the camera. */
export function logoCell(i: number): V3 {
	return [SPARK_X - (6 - (i % 7)) * LOGO_CELL, -Math.floor(i / 7) * LOGO_CELL, 0];
}
/**
 * In the finale the mark is laid out on the floor under the whole letter. At
 * this size the thread's two upright strokes run in the gaps between the
 * mark's paired columns, and the ring sits on its centre dot.
 */
export const FINALE_CELL = 9.6;
export function finaleCell(i: number): V3 {
	return [-28.8 + (i % 7) * FINALE_CELL, 0, -58.8 + Math.floor(i / 7) * FINALE_CELL];
}

/* stations ------------------------------------------------------------------- */

export const SPARK: V3 = [SPARK_X, 0, 0];
export const DESIGN: V3 = [-24, 0, -21];
export const BUILD: V3 = [-24, 0, -45];
export const RING: V3 = [0, 1.6, -30];
/** The thread dips to this height through the ring, under the camera's eye line. */
export const RING_FLOOR = -0.7;
export const PROOF: V3 = [13.5, 1.8, -13];
export const PRINT: V3 = [24, 0, -30];
export const END: V3 = [24, 0.5, -58];

/** The thread's control points: up the left stroke, down the diagonal, up the right. */
export const THREAD: V3[] = [
	[-24, 0, 0],
	[-23.3, 0.35, -5],
	[-24.6, 0.9, -10.5],
	[-23.2, 0.7, -16],
	[-24.2, 0.1, -21],
	[-25.0, 0.4, -25.5],
	[-23.6, -0.3, -31],
	[-24.2, -0.7, -37.5],
	[-24.0, -0.9, -43.5],
	[-24.6, -0.2, -50],
	[-24.0, 0.5, -56],
	[-22.0, 0.7, -60.5],
	[-17.5, 0.5, -55],
	[-11.5, 1.0, -47.5],
	[-5.5, 0.5, -37.5],
	[0, RING_FLOOR, -30],
	[5.5, 0.5, -23],
	[10, 1.6, -17],
	[14, 1.9, -12],
	[18.5, 0.9, -5.5],
	[22.6, 0.3, 0.2],
	[24.8, 0.1, -4.5],
	[23.4, 0.3, -13],
	[24.6, 0.8, -22],
	[23.6, 0.6, -30.5],
	[24.4, 0.2, -40],
	[23.8, 0.6, -49],
	END,
];

/* the ring of live screens ---------------------------------------------------- */

export const RING_RADIUS = 6.5;
export const SCREEN_W = 3.6;
export const SCREEN_H = 2.25;

/** Unit direction of the diagonal stroke the thread follows through the ring. */
export const DIAG = Math.atan2(60, 48) * (180 / Math.PI); // ~51.3 degrees

export interface RingScreen { kind: string; angle: number; y: number; tilt: number }

/**
 * Six screens in two arcs, leaving gaps where the thread enters and leaves.
 * The camera meets them in this order: the day's running (payroll, POS,
 * orders) on one side, then the decisions (margin, stock, pipeline) on the other.
 */
export const RING_SCREENS: RingScreen[] = [
	{ kind: 'payroll', angle: DIAG + 135, y: 1.9, tilt: 0.05 },
	{ kind: 'pos', angle: DIAG + 90, y: 1.35, tilt: -0.04 },
	{ kind: 'erp', angle: DIAG + 45, y: 1.95, tilt: 0.05 },
	{ kind: 'margin', angle: DIAG - 45, y: 1.95, tilt: 0.05 },
	{ kind: 'stock', angle: DIAG - 90, y: 1.35, tilt: -0.04 },
	{ kind: 'crm', angle: DIAG - 135, y: 1.9, tilt: 0.05 },
];

export function ringPoint(angleDeg: number, radius = RING_RADIUS, y = RING[1]): V3 {
	const a = (angleDeg * Math.PI) / 180;
	return [RING[0] + Math.cos(a) * radius, y, RING[2] + Math.sin(a) * radius];
}

/* design and build stations --------------------------------------------------- */

/** The brand artboard, to the right of the thread, facing the camera's side. */
export const ARTBOARD: V3 = [-19.4, 2.1, -21];
export const WIREFRAME: V3 = [-20.6, 0.1, -26.5];

/** Three monitors in an arc above the thread, then a phone to the side. */
export const BUILD_SCREENS: Array<{ kind: string; pos: V3; face: V3 }> = [
	{ kind: 'code', pos: [-28.1, 2.4, -46.2], face: [-24, 2.2, -39] },
	{ kind: 'web', pos: [-24, 2.6, -47.6], face: [-24, 2.4, -39] },
	{ kind: 'terminal', pos: [-19.9, 2.4, -46.2], face: [-24, 2.2, -39] },
];
export const PHONE: V3 = [-19.9, 0.8, -44.4];

/* grow station: social, creators, ads and search, at the top of the letter ------- */

/** A ring light standing on the thread where it turns: the camera flies through it. */
export const PORTAL: V3 = [-17.5, 0.5, -55];
export const PORTAL_RADIUS = 2.1;
export const GROW: V3 = [-21, 0.8, -55];
/** The campaign dashboard, on the outside of the bend, facing the way the camera comes. */
export const CAMPAIGN: { pos: V3; face: V3 } = { pos: [-26.6, 2.3, -61.2], face: [-22.6, 1.8, -52.6] };
/** A creator's phone in its own small ring light, on a tripod left of the thread. */
export const CREATOR: { pos: V3; face: V3 } = { pos: [-28.4, 1.2, -56.4], face: [-23.4, 1.6, -50.2] };
/** Search results, beside the diagonal just past the ring light. */
export const SEARCH: { pos: V3; face: V3 } = { pos: [-8.6, 2.3, -49.6], face: [-14.2, 1.7, -53.2] };

/* print station --------------------------------------------------------------- */

/** The press: a glowing slot across the thread from the table it prints onto. */
export const PRINT_SLOT: V3 = [25.6, 2.5, -31];
/** Where the fresh sheets land, at the near edge of the table. */
export const PRINT_STACK: V3 = [22.3, -1.25, -29.3];
/** A designer's table of finished work, left of the thread. */
export const PRINT_TABLE: V3 = [20.6, -1.25, -30.6];

/* labels pinned to points in the scene ---------------------------------------- */

export interface Callout { beat: string; at: V3; label: string }

const ringLabel = (i: number, label: string): Callout => {
	const s = RING_SCREENS[i];
	return { beat: i < 3 ? 'run' : 'decide', at: ringPoint(s.angle, RING_RADIUS - 0.2, s.y + SCREEN_H / 2 + 0.25), label };
};

export const CALLOUTS: Callout[] = [
	{ beat: 'design', at: [ARTBOARD[0] - 0.1, ARTBOARD[1] + 1.5, ARTBOARD[2] + 2.2], label: 'Logo construction grid' },
	{ beat: 'design', at: [ARTBOARD[0] - 0.1, ARTBOARD[1] - 0.7, ARTBOARD[2] - 2.4], label: 'Nawora red · #E1251B' },
	{ beat: 'design', at: [WIREFRAME[0], WIREFRAME[1] + 1.3, WIREFRAME[2]], label: 'Wireframes first' },
	{ beat: 'build', at: [-28.1, 3.9, -46.2], label: 'invoice.ts · VAT 18%' },
	{ beat: 'build', at: [-19.9, 3.9, -46.2], label: '128 tests passed' },
	{ beat: 'build', at: [PHONE[0], PHONE[1] + 1.15, PHONE[2]], label: 'iOS & Android' },
	{ beat: 'grow', at: [CAMPAIGN.pos[0], CAMPAIGN.pos[1] + 1.5, CAMPAIGN.pos[2]], label: 'ROAS 4.6× · 1,920 leads' },
	{ beat: 'grow', at: [CREATOR.pos[0], CREATOR.pos[1] + 0.95, CREATOR.pos[2]], label: 'Creator collab · 248K followers' },
	{ beat: 'grow', at: [PORTAL[0], PORTAL[1] + PORTAL_RADIUS + 0.35, PORTAL[2]], label: 'Video & content, shot in-house' },
	{ beat: 'grow', at: [SEARCH.pos[0], SEARCH.pos[1] + 1.5, SEARCH.pos[2]], label: 'Rank #1 · Google & AI search' },
	ringLabel(0, 'Net pay · LKR 160,150'),
	ringLabel(1, 'Total · LKR 6,821.00'),
	ringLabel(2, '1,284 orders today'),
	ringLabel(3, 'Net margin · 18.6%'),
	ringLabel(4, 'PO-20481 sent'),
	ringLabel(5, 'Won · LKR 7.2M'),
	{ beat: 'print', at: [PRINT_SLOT[0], PRINT_SLOT[1] + 0.6, PRINT_SLOT[2]], label: 'Printed in-house' },
	{ beat: 'print', at: [PRINT_TABLE[0] + 0.9, PRINT_TABLE[1] + 0.35, PRINT_TABLE[2] + 0.7], label: 'Business cards · 350gsm' },
	{ beat: 'print', at: [PRINT_TABLE[0] + 1.6, PRINT_TABLE[1] + 1.15, PRINT_TABLE[2] - 0.9], label: 'Packaging' },
	{ beat: 'print', at: [PRINT_TABLE[0] - 0.2, PRINT_TABLE[1] + 0.3, PRINT_TABLE[2] - 1.3], label: 'Brochure · tri-fold' },
	// the finale recap, read from high above
	{ beat: 'finale', at: [DESIGN[0], 0.5, DESIGN[2]], label: 'Design' },
	{ beat: 'finale', at: [BUILD[0], 0.5, BUILD[2]], label: 'Build' },
	{ beat: 'finale', at: [GROW[0], 0.5, GROW[2]], label: 'Grow' },
	{ beat: 'finale', at: [RING[0], 0.5, RING[2]], label: 'Run' },
	{ beat: 'finale', at: [PROOF[0], 0.5, PROOF[2]], label: 'Proof' },
	{ beat: 'finale', at: [PRINT[0], 0.5, PRINT[2]], label: 'Print' },
];

/* the proof constellation ----------------------------------------------------- */

export const INDUSTRIES = ['Retail', 'Hospitality', 'Healthcare', 'Logistics', 'Manufacturing', 'Education'];

export function industryHub(i: number): V3 {
	const a = (i / INDUSTRIES.length) * Math.PI * 2 + 0.4;
	return [PROOF[0] + Math.cos(a) * 3.6, PROOF[1] + Math.sin(a * 2) * 0.9 + (i % 2 ? 0.8 : -0.6), PROOF[2] + Math.sin(a) * 3.6];
}

INDUSTRIES.forEach((label, i) => {
	const h = industryHub(i);
	CALLOUTS.push({ beat: 'proof', at: [h[0], h[1] + 0.55, h[2]], label });
});
