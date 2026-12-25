/**
 * Job application form (/careers/apply/).
 *
 * Checks the details, then opens WhatsApp with the whole application written out, the same
 * way the contact form hands an enquiry over (scripts/form.ts). A wa.me link cannot carry a
 * file, so the page asks the applicant to attach their CV in the chat. Nothing is sent to or
 * stored on our servers: the applicant sends the message themselves from their own WhatsApp.
 */

const form = document.querySelector<HTMLFormElement>('[data-apply-form]');

if (form) {
	const status = document.querySelector<HTMLElement>('[data-apply-status]');
	const roleSelect = form.elements.namedItem('role') as HTMLSelectElement;
	const roleNote = form.querySelector<HTMLElement>('[data-apply-role]');

	const MESSAGES: Record<string, string> = {
		role: 'Choose the role you are applying for, or “General application”.',
		name: 'Add your full name.',
		phone: 'Add a number we can call you on, including the country code.',
		email: 'Add the part after the @, for example you@example.com',
		location: 'Add the city or district you live in.',
		experience: 'Choose how much work experience you have.',
		qualification: 'Add your highest qualification, for example BSc in IT.',
		notice: 'Tell us when you could start.',
		consent: 'Please tick this so we can use your details to assess your application.',
	};

	const one = (s: string) => s.replace(/\s+/g, ' ').trim();
	const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
	const valueOf = (name: string) => one(field(name)?.value ?? '');
	const selected = () => roleSelect.selectedOptions[0];

	/** The chosen role as 'Title (REF)', or 'General application'. */
	function roleLabel(): string {
		const opt = selected();
		if (!opt || !opt.value) return '';
		const title = opt.dataset.title ?? one(opt.text);
		return opt.dataset.ref ? `${title} (${opt.dataset.ref})` : title;
	}

	function showRole() {
		const opt = selected();
		if (!roleNote) return;
		if (opt && opt.value && opt.dataset.meta) {
			roleNote.textContent = opt.dataset.meta;
			roleNote.hidden = false;
		} else {
			roleNote.textContent = '';
			roleNote.hidden = true;
		}
	}

	// /careers/apply/?role=<slug> arrives from a role page with the role already chosen.
	const wanted = new URLSearchParams(window.location.search).get('role');
	if (wanted && Array.from(roleSelect.options).some((o) => o.value === wanted)) roleSelect.value = wanted;
	showRole();
	roleSelect.addEventListener('change', showRole);

	/* ----------------------------------------------------------- validation */
	const wrapOf = (el: Element) => el.closest<HTMLElement>('.nw-field');

	function clearError(el: HTMLElement) {
		const wrap = wrapOf(el);
		if (!wrap) return;
		wrap.classList.remove('is-invalid');
		el.removeAttribute('aria-invalid');
		el.removeAttribute('aria-describedby');
		wrap.querySelector('.nw-err')?.remove();
	}

	function showError(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
		const wrap = wrapOf(el);
		if (!wrap || wrap.querySelector('.nw-err')) return;
		wrap.classList.add('is-invalid');
		el.setAttribute('aria-invalid', 'true');
		const span = document.createElement('span');
		span.className = 'nw-err';
		span.id = `${el.id}_err`;
		span.textContent = MESSAGES[el.name] ?? 'Please check this field.';
		wrap.appendChild(span);
		el.setAttribute('aria-describedby', span.id);
	}

	function problems(): Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> {
		const bad: Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> = [];
		for (const el of Array.from(form!.elements) as Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
			if (!el.name || el.type === 'submit' || el.type === 'button') continue;
			clearError(el);
			const empty = el.type === 'checkbox' ? !(el as HTMLInputElement).checked : !el.value.trim();
			if (el.required && empty) bad.push(el);
			else if (el.type === 'email' && el.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value.trim())) bad.push(el);
			else if (el.type === 'tel' && el.value && el.value.replace(/\D/g, '').length < 9) bad.push(el);
		}
		return bad;
	}

	/* -------------------------------------------------------------- message */
	const line = (label: string, value: string) => (value ? `*${label}:* ${value}` : '');

	/** The application as a WhatsApp message. */
	function whatsappMessage(): string {
		const about = (field('message')?.value ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
		const lines = [
			`*Job application: ${selected()?.dataset.company ?? 'Nawora Group'}*`,
			'',
			line('Role', roleLabel()),
			'',
			line('Name', valueOf('name')),
			line('Phone', valueOf('phone')),
			line('Email', valueOf('email')),
			line('Location', valueOf('location')),
			'',
			line('Experience', one(field('experience')?.value ?? '')),
			line('Current role', valueOf('current')),
			line('Qualification', valueOf('qualification')),
			line('Can start', one(field('notice')?.value ?? '')),
			line('Expected salary (LKR)', valueOf('salary')),
			line('Links', valueOf('links')),
			...(about ? ['', '*In my own words:*', about] : []),
			'',
			'_My CV is attached below. Sent from ' + window.location.host + window.location.pathname + '_',
		];
		// Collapse runs of blank lines left by the optional fields.
		return lines.filter((l, i) => l !== '' || (i > 0 && lines[i - 1] !== '')).join('\n');
	}

	const hasConsent = () => {
		const w = window as unknown as { wp_has_consent?: (c: string) => boolean; gtag?: (...a: unknown[]) => void };
		return w.wp_has_consent ? w.wp_has_consent('statistics') : document.documentElement.dataset.consentStatistics === 'allow';
	};

	function say(html: string, kind: 'error' | 'success') {
		if (!status) return;
		status.innerHTML = `<p class="nw-alert ${kind === 'error' ? 'nw-alert--error' : 'nw-alert--success'}">${html}</p>`;
		const alert = status.querySelector<HTMLElement>('.nw-alert');
		if (alert) {
			alert.setAttribute('tabindex', '-1');
			alert.focus();
		}
		status.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}

	form.addEventListener('submit', (e) => {
		e.preventDefault();
		const bad = problems();
		if (bad.length) {
			bad.forEach(showError);
			if (status) status.innerHTML = '<p class="nw-alert nw-alert--error">Some details need checking. The fields below are marked.</p>';
			bad[0].focus();
			return;
		}

		const number = form.getAttribute('data-wa');
		if (!number) return;
		const url = `https://wa.me/${number}?text=${encodeURIComponent(whatsappMessage())}`;
		const win = window.open(url, '_blank');
		if (win) {
			try {
				win.opener = null;
			} catch {
				/* cross-origin: nothing to clear */
			}
		} else {
			window.location.href = url;
		}

		const w = window as unknown as { gtag?: (...a: unknown[]) => void };
		if (hasConsent() && typeof w.gtag === 'function') w.gtag('event', 'generate_lead', { event_category: 'job_application' });

		say(
			`WhatsApp is opening with your application. <strong>Attach your CV as a PDF in the chat and tap Send</strong> to finish. ` +
				`Nothing opened? <a href="${url}" target="_blank" rel="noopener">Open WhatsApp</a>.`,
			'success'
		);
	});

	// Clear a field's error as soon as it is fixed.
	form.addEventListener('input', (e) => {
		const t = e.target as HTMLElement | null;
		if (t && (t as HTMLInputElement).name) clearError(t);
	});
	form.addEventListener('change', (e) => {
		const t = e.target as HTMLElement | null;
		if (t && (t as HTMLInputElement).name) clearError(t);
	});
}

export {};
