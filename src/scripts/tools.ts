import { rupees, salary, vat, whatsappNumber } from '../lib/rates';

/** Copy buttons: data-copy holds the selector of the field to copy. */
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
	const label = button.textContent;
	button.addEventListener('click', async () => {
		const field = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(button.dataset.copy!);
		if (!field) return;
		let copied = true;
		try {
			await navigator.clipboard.writeText(field.value);
		} catch {
			field.focus();
			field.select(); // the browser refused: leave the text selected, ready for Ctrl+C
			copied = false;
		}
		button.textContent = copied ? 'Copied' : 'Selected: press Ctrl+C';
		setTimeout(() => (button.textContent = label), 2200);
	});
});

const LIMIT = 1e12;
const amount = (form: HTMLFormElement, name: string) => {
	const n = Number.parseFloat(String(new FormData(form).get(name) ?? '').replace(/[^\d.]/g, ''));
	return Number.isFinite(n) ? Math.min(n, LIMIT) : 0;
};
const show = (form: HTMLFormElement, values: Record<string, number>) => {
	form.querySelectorAll<HTMLElement>('[data-out]').forEach((el) => (el.textContent = rupees(values[el.dataset.out!])));
};

document.querySelectorAll<HTMLFormElement>('[data-tool]').forEach((form) => {
	form.addEventListener('submit', (e) => e.preventDefault());
	const update = {
		salary: () => show(form, salary(amount(form, 'pay'), amount(form, 'other'))),
		vat: () => show(form, vat(amount(form, 'amount'), new FormData(form).get('mode') === 'remove' ? 'remove' : 'add')),
		whatsapp: whatsapp(form),
	}[form.dataset.tool as 'salary' | 'vat' | 'whatsapp'];
	form.addEventListener('input', update);
	// Thousands separators once the person has finished typing.
	form.querySelectorAll<HTMLInputElement>('input[inputmode="decimal"]').forEach((input) =>
		input.addEventListener('change', () => (input.value = amount(form, input.name).toLocaleString('en-US', { maximumFractionDigits: 2 })))
	);
	update(); // a browser may have kept what was typed before a reload
});

function whatsapp(form: HTMLFormElement) {
	const box = form.querySelector<HTMLElement>('[data-qr]');
	const link = form.querySelector<HTMLInputElement>('#t_link');
	const help = form.querySelector<HTMLElement>('[data-help]');
	if (!box || !link || !help) return () => {};
	const empty = box.innerHTML;
	const hint = help.textContent;
	const buttons = form.querySelectorAll<HTMLButtonElement>('button');
	let svg = '';

	form.querySelectorAll<HTMLButtonElement>('[data-save]').forEach((b) => b.addEventListener('click', () => save(svg, b.dataset.save!)));

	return async () => {
		const data = new FormData(form);
		const typed = String(data.get('phone') ?? '').trim();
		const number = whatsappNumber(typed);
		const message = String(data.get('message') ?? '').trim();
		const url = number ? `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}` : '';
		link.value = url;
		buttons.forEach((b) => (b.disabled = !url));
		const wrong = !number && typed.replace(/\D/g, '').length >= 9;
		help.textContent = wrong ? 'Check the number: a Sri Lankan mobile number has 10 digits, such as 077 123 4567.' : hint;
		help.classList.toggle('is-wrong', wrong);
		if (!url) {
			svg = '';
			box.innerHTML = empty;
			return;
		}
		const { default: qrcode } = await import('qrcode-generator');
		if (link.value !== url) return; // something newer was typed while the library loaded
		const qr = qrcode(0, 'M');
		qr.addData(url);
		qr.make();
		svg = qr.createSvgTag({ cellSize: 8, margin: 32, scalable: true });
		box.innerHTML = svg;
		const drawn = box.querySelector('svg');
		drawn?.setAttribute('role', 'img');
		drawn?.setAttribute('aria-label', 'QR code that opens a WhatsApp chat');
	};
}

function download(blob: Blob, name: string) {
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** The PNG is drawn from the SVG's own path, so no image has to load (the site's CSP blocks blob: images). */
function save(svg: string, type: string) {
	if (!svg) return;
	if (type === 'svg') return download(new Blob([svg], { type: 'image/svg+xml' }), 'whatsapp-qr.svg');
	const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
	const box = Number(el.getAttribute('viewBox')!.split(' ')[2]);
	const canvas = document.createElement('canvas');
	const scale = Math.ceil(1024 / box);
	canvas.width = canvas.height = box * scale;
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#fff';
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.scale(scale, scale);
	ctx.fillStyle = '#000';
	ctx.fill(new Path2D(el.querySelector('path')!.getAttribute('d')!));
	canvas.toBlob((blob) => blob && download(blob, 'whatsapp-qr.png'), 'image/png');
}
