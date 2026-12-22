/**
 * The story as a film: where the camera is in the story at each second, and
 * what the narrator says when. The timeline (film.json) is made with the
 * soundtrack by scripts/pitch (see its README), so the picture, the voice and
 * the music share one clock: chapter arrivals, slow passes while each chapter
 * is explained, and the red dot landing on the music's big hit.
 */
import data from './film.json';

export interface Line { t: number; len: number; text: string }

export const FILM = data as {
	bpm: number;
	/** Seconds: the story is over and the page is let go. */
	end: number;
	/** Seconds: the red dot lands. */
	impact: number;
	/** Seconds: the music has rung out. */
	musicEnd: number;
	/** [seconds, progress 0..1] */
	keys: [number, number][];
	/** When the camera settles at each chapter. */
	chapters: { id: string; t: number }[];
	lines: Line[];
};

export const AUDIO_SRC = '/audio/nawora-pitch.mp3';

// A smooth curve through the keys that never runs backwards (monotone cubic, Fritsch–Butland
// tangents): the camera eases between chapters and drifts slowly while each one is explained.
const K = FILM.keys;
const slopes = K.slice(1).map((k, i) => (k[1] - K[i][1]) / (k[0] - K[i][0]));
const tangents = K.map((_, i) => {
	if (i === 0) return slopes[0] * 0.5; // the first scroll sets it moving gently
	if (i === K.length - 1) return 0; // it comes to rest on the mark
	const d0 = slopes[i - 1], d1 = slopes[i];
	if (d0 * d1 <= 0) return 0;
	const h0 = K[i][0] - K[i - 1][0], h1 = K[i + 1][0] - K[i][0];
	return (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
});

let seg = 0;
/** Story progress (0..1) at t seconds into the film. */
export function progressAt(t: number) {
	if (t <= K[0][0]) return K[0][1];
	if (t >= K[K.length - 1][0]) return K[K.length - 1][1];
	if (t < K[seg][0] || t > K[seg + 1][0]) {
		seg = 0;
		while (seg < K.length - 2 && t > K[seg + 1][0]) seg++;
	}
	const [t0, p0] = K[seg], [t1, p1] = K[seg + 1];
	const h = t1 - t0, s = (t - t0) / h, s2 = s * s, s3 = s2 * s;
	return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * h * tangents[seg] + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * h * tangents[seg + 1];
}

/** The line being said at t, if any (held a moment after it ends, for reading). */
export function lineAt(t: number): Line | null {
	for (let i = FILM.lines.length - 1; i >= 0; i--) {
		const l = FILM.lines[i];
		if (t >= l.t - 0.05) return t <= l.t + l.len + 0.6 ? l : null;
	}
	return null;
}

/** When the film reaches a chapter (a moment before its arrival, so its approach is seen). */
export function chapterAt(id: string) {
	const c = FILM.chapters.find((x) => x.id === id);
	return c ? Math.max(0, c.t - 1.2) : 0;
}

/** m:ss */
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
