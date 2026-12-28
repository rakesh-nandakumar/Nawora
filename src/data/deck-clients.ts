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

/** Shown until there are clients in the list. Sectors from the Industries page, with the site's own photos. */
export const DECK_SECTORS = [
	{ name: 'Retail and grocery', photo: '/images/insights/how-to-choose-a-pos-system-sri-lanka.webp' },
	{ name: 'Manufacturing', photo: '/images/uploads/2026/10/lean-consultation-factory-floor.webp' },
	{ name: 'Restaurants and cafés', photo: '/images/deck/dishes-table.webp' },
	{ name: 'Distribution', photo: '/images/uploads/2026/10/erp-warehouse-stock-review.webp' },
	{ name: 'Logistics and courier', photo: '/images/insights/courier-integration-ecommerce-sri-lanka.webp' },
	{ name: 'Associations and clubs', photo: '/images/uploads/2026/10/membership-event-registration-desk.webp' },
	{ name: 'Online stores', photo: '/images/uploads/2026/10/online-store-order-packing.webp' },
	{ name: 'Education and training', photo: '/images/uploads/2026/10/corporate-training-workshop.webp' },
	{ name: 'Professional services', photo: '/images/uploads/2026/10/client-project-planning-meeting.webp' },
];
