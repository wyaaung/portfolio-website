import { palette, type Scheme } from './palette.ts';

/** One scheme's favicon colours: paper layers in ink, the top layer in the accent. */
const colours = (scheme: Scheme) =>
	`path{fill:${palette.paper[scheme]};stroke:${palette.ink[scheme]}}` +
	`.a{fill:${palette['accent-soft'][scheme]};stroke:${palette.accent[scheme]}}`;

/** Three stacked layers, coloured by `style`. */
const drawing = (style: string) =>
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>' +
	`path{stroke-width:1.6;stroke-linejoin:round}${style}</style>` +
	'<path d="M16 28 4 22l12-6 12 6z"/><path d="M16 21.5 4 15.5l12-6 12 6z"/>' +
	'<path class="a" d="M16 15 4 9l12-6 12 6z"/></svg>';

/**
 * The favicon adapter: three stacked layers, served at /favicon.svg. It follows the system scheme,
 * since a favicon can't see the page's chosen theme.
 */
export const faviconSvg = drawing(
	`${colours('light')}@media (prefers-color-scheme:dark){${colours('dark')}}`,
);

/** The same drawing in the light scheme only, for /favicon.ico: a bitmap can't follow the scheme. */
export const lightFaviconSvg = drawing(colours('light'));

/** An ICO file's header, then its one image's directory entry. */
const HEADER = 6;
const ENTRY = 16;

/**
 * An ICO file holding one square PNG `size` px a side (below 256), for /favicon.ico: some clients
 * and crawlers ask for it whatever the page's <link rel="icon"> says. Every browser that reads ICO
 * reads a PNG in it.
 */
export function ico(png: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
	const file = new Uint8Array(HEADER + ENTRY + png.length);
	const view = new DataView(file.buffer);
	view.setUint16(2, 1, true); // An icon, not a cursor.
	view.setUint16(4, 1, true); // One image.
	view.setUint8(HEADER, size); // Width and height.
	view.setUint8(HEADER + 1, size);
	view.setUint16(HEADER + 4, 1, true); // Colour planes.
	view.setUint16(HEADER + 6, 32, true); // Bits per pixel.
	view.setUint32(HEADER + 8, png.length, true);
	view.setUint32(HEADER + 12, HEADER + ENTRY, true); // Where the PNG starts.
	file.set(png, HEADER + ENTRY);
	return file;
}
