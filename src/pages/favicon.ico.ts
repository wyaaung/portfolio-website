import type { APIRoute } from 'astro';
import { ico, lightFaviconSvg } from '../lib/favicon.ts';
import { pngOf } from '../lib/png.ts';

const SIZE = 32;

export const GET: APIRoute = async () =>
	new Response(ico(await pngOf(lightFaviconSvg, SIZE), SIZE), {
		headers: { 'Content-Type': 'image/x-icon' },
	});
