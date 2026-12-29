import type { APIRoute } from 'astro';
import { ico, lightFaviconSvg } from '../lib/favicon.ts';
import { pngOf } from '../lib/png.ts';

const SIZE = 32;

/** /favicon.ico: the favicon drawn at 32 px, for clients that ask for it rather than the SVG. */
export const GET: APIRoute = async () =>
	new Response(ico(await pngOf(lightFaviconSvg, SIZE), SIZE), {
		headers: { 'Content-Type': 'image/x-icon' },
	});
