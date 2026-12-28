/**
 * The clients shown on the "Our clients" slide of both presentations
 * (/slide/innovations/ and /slide/media/): one list for both.
 *
 * TO ADD A CLIENT: put the logo in public/images/clients/ and add a line, for example
 *   { name: 'Client name', logo: '/images/clients/client-name.webp' },
 * Without a logo, the name is shown in type. The wall sizes itself to fit any number of clients.
 *
 * While the list is empty, the slide shows the sectors below instead, so the decks can be
 * presented before the client list is ready.
 */
export interface DeckClient {
	name: string;
	logo?: string;
}

export const DECK_CLIENTS: DeckClient[] = [];

/** From the Industries page. */
export const DECK_SECTORS = [
	'Manufacturing',
	'Retail & grocery',
	'Pharmacy & FMCG',
	'Logistics & courier',
	'Travel & tourism',
	'Associations & clubs',
	'Education & training',
	'Professional services',
	'Construction',
	'Restaurants & cafés',
	'Salons & spas',
	'Clinics',
];
