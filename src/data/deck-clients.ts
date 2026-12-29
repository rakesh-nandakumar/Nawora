/**
 * The clients shown on the "Our clients" slide of both presentations
 * (/slide/innovations/ and /slide/media/): one list for both.
 *
 * TO ADD A CLIENT: put the logo in public/images/clients/ and add a line, for example
 *   { name: 'Client name', logo: '/images/clients/client-name.webp' },
 * Without a logo, the name is shown in type. The logos travel slowly across the slide, in two rows when
 * there are eight or more, so any number fits.
 *
 * While the list is empty, the slide shows the sectors below instead, so the decks can be
 * presented before the client list is ready.
 */
export interface DeckClient {
	name: string;
	logo?: string;
}

export const DECK_CLIENTS: DeckClient[] = [];

/** Shown until there are clients in the list. Sectors from the Industries page, with the site's own photos,
    cut to the size they are shown at (864 x 684): larger files make the slide stutter as it opens. */
export const DECK_SECTORS = [
	{ name: 'Retail and grocery', photo: '/images/deck/sectors/retail-grocery.webp' },
	{ name: 'Manufacturing', photo: '/images/deck/sectors/manufacturing.webp' },
	{ name: 'Restaurants and cafés', photo: '/images/deck/sectors/restaurants-cafes.webp' },
	{ name: 'Distribution', photo: '/images/deck/sectors/distribution.webp' },
	{ name: 'Logistics and courier', photo: '/images/deck/sectors/logistics-courier.webp' },
	{ name: 'Associations and clubs', photo: '/images/deck/sectors/associations-clubs.webp' },
	{ name: 'Online stores', photo: '/images/deck/sectors/online-stores.webp' },
	{ name: 'Education and training', photo: '/images/deck/sectors/education-training.webp' },
	{ name: 'Professional services', photo: '/images/deck/sectors/professional-services.webp' },
];
