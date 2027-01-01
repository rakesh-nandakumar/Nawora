/** Search and topic filters on /blog/. The address keeps them (?q=pos&topic=…), so a view can be shared. */
const root = document.querySelector<HTMLElement>('[data-blog]');

if (root) {
	const tools = root.querySelector<HTMLElement>('.nw-blog-tools')!;
	const input = root.querySelector<HTMLInputElement>('#nw-blog-q')!;
	const chips = [...root.querySelectorAll<HTMLButtonElement>('.nw-blog-topic')];
	const cards = [...root.querySelectorAll<HTMLLIElement>('.nw-insights__grid > li')];
	const count = root.querySelector<HTMLElement>('.nw-blog-count')!;
	const empty = root.querySelector<HTMLElement>('.nw-blog-empty')!;
	const params = new URLSearchParams(location.search);
	let topic = chips.some((c) => c.dataset.topic === params.get('topic')) ? params.get('topic')! : '';

	const apply = () => {
		const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
		let shown = 0;
		for (const card of cards) {
			const match = (!topic || card.dataset.topic === topic) && words.every((w) => card.dataset.search!.includes(w));
			card.hidden = !match;
			// A card that was filtered out never scrolled into view, so it must not wait to be revealed.
			if (match && (words.length || topic)) card.querySelectorAll('.nw-reveal, .nw-reveal--img').forEach((el) => el.classList.add('is-in'));
			if (match) shown++;
		}
		for (const c of chips) c.setAttribute('aria-pressed', String(c.dataset.topic === topic));
		const filtered = words.length > 0 || topic !== '';
		count.textContent = filtered ? `${shown} ${shown === 1 ? 'article' : 'articles'} found` : '';
		empty.hidden = shown > 0;

		const next = new URLSearchParams();
		if (input.value.trim()) next.set('q', input.value.trim());
		if (topic) next.set('topic', topic);
		const query = next.toString();
		history.replaceState(null, '', query ? `?${query}` : location.pathname);
	};

	const pick = (value: string) => {
		topic = value;
		apply();
	};

	input.value = params.get('q') ?? '';
	tools.hidden = false;
	input.addEventListener('input', apply);
	for (const c of chips) c.addEventListener('click', () => pick(c.dataset.topic!));
	root.addEventListener('click', (event) => {
		const label = (event.target as Element).closest<HTMLAnchorElement>('[data-pick-topic]');
		if (!label) return;
		event.preventDefault();
		pick(label.dataset.pickTopic!);
		tools.scrollIntoView({ block: 'start' });
	});
	root.querySelector('.nw-blog-clear')!.addEventListener('click', () => {
		input.value = '';
		pick('');
		input.focus();
	});
	if (input.value || topic) apply();
}
