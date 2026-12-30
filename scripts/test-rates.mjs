// Checks the sums behind the free tools. Run: npm run test:rates
import assert from 'node:assert/strict';
import { apit, salary, vat, whatsappNumber } from '../src/lib/rates.ts';

const near = (a, b, within = 0.01) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);

/** The Act's yearly bands, worked out separately from the IRD's monthly shortcut. */
function yearly(income) {
	let left = Math.max(0, income - 1_800_000), tax = 0;
	for (const [size, rate] of [[1e6, 0.06], [5e5, 0.18], [5e5, 0.24], [5e5, 0.3], [Infinity, 0.36]]) {
		const part = Math.min(left, size);
		tax += part * rate;
		left -= part;
	}
	return tax;
}
for (let m = 0; m <= 2_000_000; m += 777) near(apit(m) * 12, yearly(m * 12), 2);
assert.equal(apit(150_000), 0);
near(apit(200_000), 3_000);
near(apit(400_000), 50_000);

const s = salary(200_000, 50_000);
near(s.epf, 16_000); near(s.tax, 8_000); near(s.net, 226_000); near(s.cost, 280_000);

near(vat(1000, 'add').total, 1180);
near(vat(1180, 'remove').before, 1000);
near(vat(1180, 'remove').vat, 180);

assert.equal(whatsappNumber('077 123 4567'), '94771234567');
assert.equal(whatsappNumber('+94 77 123 4567'), '94771234567');
assert.equal(whatsappNumber('0094771234567'), '94771234567');
assert.equal(whatsappNumber('771234567'), '94771234567');
assert.equal(whatsappNumber('+44 7400 123456'), '447400123456');
assert.equal(whatsappNumber('+94 77 123 456'), null); // a digit short
assert.equal(whatsappNumber(''), null);
console.log('rates: all checks passed');
