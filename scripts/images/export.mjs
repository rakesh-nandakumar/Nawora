/**
 * Crops and resizes the masters made by generate.mjs into the files the site uses.
 *   node scripts/images/export.mjs [name …]      (every master that exists when no names are given)
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const here = import.meta.dirname;
const root = path.join(here, '../..');
const masters = process.env.MASTERS ?? path.join(here, '.masters');
const { images } = JSON.parse(fs.readFileSync(path.join(here, 'prompts.json'), 'utf8'));

// Sizes the model can draw that are not quite the shape the page needs.
const CROP = { '1280x832': [1280, 800], '1344x768': [1344, 756] };
const DECK = {
	creator: [900, 1125], 'dish-black-plate': [900, 900], 'dish-fries': [900, 900], 'dishes-table': [900, 1125],
	gimbal: [900, 1125], 'podcast-camera': [1400, 935], 'product-set': [900, 1125], 'product-shoot': [1400, 935],
	'ring-light': [1400, 935],
};
/** Sector tiles in the decks, cut from pictures used elsewhere. */
const SECTORS = {
	'retail-grocery': 'grocery-checkout',
	manufacturing: 'factory-floor',
	'restaurants-cafes': 'restaurant-service',
	distribution: 'erp-operations',
	'logistics-courier': 'logistics-dispatch',
	'associations-clubs': 'membership-desk',
	'online-stores': 'online-seller',
	'education-training': 'training-workshop',
	'professional-services': 'planning-meeting',
};

const save = async (from, file, width, height, quality = 80) => {
	const to = path.join(root, file);
	fs.mkdirSync(path.dirname(to), { recursive: true });
	await sharp(from).resize(width, height, { fit: 'cover', position: 'centre' }).webp({ quality }).toFile(to);
};

const asked = process.argv.slice(2);
const names = (asked.length ? asked : Object.keys(images)).filter((n) => fs.existsSync(path.join(masters, `${n}.png`)));

for (const name of names) {
	const job = images[name];
	const from = path.join(masters, `${name}.png`);
	if (job.out === 'photo') {
		const [w, h] = CROP[job.size.join('x')] ?? job.size;
		await save(from, `public/images/photos/${name}.webp`, w, h);
		for (const width of [400, 768, 1024].filter((x) => x < w)) {
			const height = Math.round((width * h) / w);
			await save(from, `public/images/photos/${name}-${width}x${height}.webp`, width, height);
		}
	} else if (job.out === 'company') {
		await save(from, `public/images/companies/${job.company}.webp`, 1120, 896);
		await save(from, `public/images/companies/${job.company}-640.webp`, 640, 512);
	} else if (job.out === 'deck') {
		await save(from, `public/images/deck/${job.deck}.webp`, ...DECK[job.deck]);
	} else if (job.out === 'post') {
		// the blog background: thumbnails.mjs lays the headline over it
		await save(from, `scripts/images/backgrounds/${name.replace(/^post-/, '')}.webp`, 1200, 675, 86);
	}
}
for (const [sector, name] of Object.entries(SECTORS)) {
	const from = path.join(masters, `${name}.png`);
	if (names.includes(name)) await save(from, `public/images/deck/sectors/${sector}.webp`, 864, 684);
}
console.log(`exported ${names.length} pictures`);
