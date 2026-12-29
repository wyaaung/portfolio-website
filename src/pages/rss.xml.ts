import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { absoluteUrl, RSS_PATH, SITE } from '../config/site.ts';
import { TAGS } from '../config/tags.ts';
import { author } from '../data/author.ts';
import type { BlogEntry } from '../lib/blog.ts';
import { getBlogs } from '../lib/content.ts';
import { PAGES } from '../lib/page-meta.ts';
import { blogPath } from '../lib/paths.ts';

/** A Blog as an item of the feed. */
const item = (blog: BlogEntry) => ({
	title: blog.data.title,
	description: blog.data.description,
	pubDate: blog.data.published,
	// Absolute, so the feed takes it as written: no trailing slash, as the Blog's canonical URL.
	link: absoluteUrl(blogPath(blog)),
	categories: blog.data.tags.map((tag) => TAGS[tag].label),
});

export const GET: APIRoute = async () => {
	const { all: blogs } = await getBlogs();
	return rss({
		title: author.name,
		description: PAGES.blogs.description,
		// The channel links to home, `https://<site>/`, as home's canonical URL does.
		site: SITE.url,
		xmlns: { atom: 'http://www.w3.org/2005/Atom' },
		customData: [
			`<language>${SITE.locale.toLowerCase()}</language>`,
			`<atom:link href="${absoluteUrl(RSS_PATH)}" rel="self" type="application/rss+xml"/>`,
		].join(''),
		items: blogs.map(item),
	});
};
