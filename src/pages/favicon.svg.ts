import type { APIRoute } from 'astro';
import { faviconSvg } from '../lib/favicon.ts';

/** /favicon.svg, drawn from the palette at build time. */
export const GET: APIRoute = () =>
	new Response(faviconSvg, { headers: { 'Content-Type': 'image/svg+xml' } });
