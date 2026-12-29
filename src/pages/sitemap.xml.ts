import type { APIRoute } from 'astro';

import { getBlogs, getTagCounts } from '@/lib/blogs';

export const GET: APIRoute = async ({ site }) => {
	const blogs = await getBlogs();

	const pages: { path: string; lastmod?: Date }[] = [
		{ path: '/' },
		{ path: '/about' },
		{ path: '/blogs' },
		...blogs.map(({ id, data }) => ({ path: `/blogs/${id}`, lastmod: data.lastmod ?? data.date })),
		...getTagCounts(blogs).map(([tag]) => ({ path: `/tags/${tag}` })),
	];

	const urls = pages.map(({ path, lastmod }) => {
		const loc = `<loc>${new URL(path, site)}</loc>`;
		return `<url>${loc}${lastmod ? `<lastmod>${lastmod.toISOString()}</lastmod>` : ''}</url>`;
	});

	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
		{ headers: { 'Content-Type': 'application/xml' } },
	);
};
