import type { APIRoute } from 'astro';
import { absoluteUrl, SITEMAP_PATH } from '../config/site.ts';

export const GET: APIRoute = () =>
	new Response(`User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl(SITEMAP_PATH)}\n`, {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
