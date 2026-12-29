import { describe, expect, it } from 'vitest';
import { absoluteUrl, SITE } from '../config/site.ts';
import { author, sameAs } from '../data/author.ts';
import { readBlogs } from './blog.ts';
import { blogPage, cards, headOf, PAGES, type PageMeta, sitePages } from './page-meta.ts';
import { blogEntry } from './test-support.ts';

const blogs = readBlogs([
	blogEntry('first', { tags: ['edge', 'security'], published: new Date('2026-01-01') }),
	blogEntry('second', { updated: new Date('2026-07-01') }),
]);
const pages = sitePages(blogs);

// How Base renders a page: at its own path, with a stand-in for the portrait's URL.
const render = (page: PageMeta, pathname = page.path) =>
	headOf(page, { pathname, portrait: async () => '/portrait.jpg' });

const nodes = (jsonLd: string | undefined): Record<string, unknown>[] =>
	jsonLd ? JSON.parse(jsonLd)['@graph'] : [];

const pageAt = (path: string) => {
	const page = pages.find((page) => page.path === path);
	if (!page) throw new Error(`No page at ${path}.`);
	return page;
};

describe('sitePages', () => {
	it('lists the fixed pages, then a page for each Blog and each Tag that has one', () => {
		expect(pages.map((page) => page.path)).toEqual([
			'/',
			'/blogs',
			'/tags',
			'/about',
			'/glossary',
			'/404',
			'/blogs/second',
			'/blogs/first',
			'/tags/edge',
			'/tags/security',
		]);
	});

	it('keeps every description within the 160 characters a Blog may use', () => {
		for (const page of pages) expect(page.description.length, page.path).toBeLessThanOrEqual(160);
	});

	it('gives a Blog and a Tag their title, description and place under the Blogs', async () => {
		const blog = pageAt('/blogs/second');
		const tag = pageAt('/tags/security');
		expect(blog).toMatchObject({ title: 'Title of second', description: 'About second.' });
		expect(blog.trail.map((crumb) => crumb.name)).toEqual(['Home', 'Blogs', 'Title of second']);
		expect(tag.trail.map((crumb) => crumb.name)).toEqual(['Home', 'Blogs', 'Tags', 'Security']);

		const head = await render(blog);
		expect(head.type).toBe('article');
		expect(head.article).toEqual({
			published: '2026-06-01T00:00:00.000Z',
			modified: '2026-07-01T00:00:00.000Z',
			author: absoluteUrl('/about'),
		});
	});
});

describe('cards', () => {
	const routes = cards(blogs).map(({ route }) => route);

	it('gives every page a Card, with words on it', () => {
		for (const page of pages) {
			expect(routes).toContain(page.cardRoute);
			expect(page.card.byline).not.toBe('');
			expect(page.card.title).not.toBe('');
		}
	});

	it("puts every page's og:image at one of the OG route's static paths", async () => {
		const imagePaths = routes.map((route) => `/og/${route}.png`);
		for (const page of pages) {
			expect(imagePaths).toContain(new URL((await render(page)).image).pathname);
		}
		expect((await render(pageAt('/blogs/first'))).image).toBe(absoluteUrl('/og/blogs/first.png'));
		// The 404 page shares the home Card rather than having one of its own.
		expect((await render(PAGES.notFound)).image).toBe(absoluteUrl('/og/home.png'));
	});

	it('says no name twice: under the Author’s own name is the job', () => {
		for (const { card } of cards(blogs)) {
			const names = [card.title, card.byline].filter((text) => text.includes(author.name));
			expect(names, card.title).toHaveLength(1);
		}
	});

	it('writes the Blogs Card, a Blog Card and a Tag Card', () => {
		const byRoute = new Map(cards(blogs).map(({ route, card }) => [route, card]));
		expect(byRoute.get('blogs')).toEqual({
			title: 'Blogs on platform engineering, edge and identity',
			byline: author.name,
		});
		expect(byRoute.get('blogs/first')).toEqual({ title: 'Title of first', byline: author.name });
		expect(byRoute.get('tags/edge')).toEqual({ title: 'Edge computing', byline: author.name });
	});
});

describe('headOf', () => {
	it("ends each page's breadcrumbs at its canonical path", async () => {
		for (const page of pages) {
			const head = await render(page);
			expect(absoluteUrl(page.trail.at(-1)?.path ?? '')).toBe(head.canonical);

			const list = nodes(head.jsonLd).find((node) => node['@type'] === 'BreadcrumbList');
			const items = (list?.itemListElement ?? []) as { item: string }[];
			// A BreadcrumbList appears exactly when there is a trail to show.
			expect(items.length).toBe(page.trail.length > 1 ? page.trail.length : 0);
			if (items.length > 0) expect(items.at(-1)?.item).toBe(head.canonical);
		}
	});

	it('names the site in the title, and the job title on the home page', async () => {
		expect((await render(PAGES.home)).title).toBe('Wai Yan Aung · Software Engineer');
		expect((await render(PAGES.about)).title).toBe('About · Wai Yan Aung');
		expect((await render(PAGES.about)).ogTitle).toBe('About');
	});

	it('resolves the portrait only for pages whose structured data shows the Person', async () => {
		const asked: string[] = [];
		for (const page of pages) {
			await headOf(page, {
				pathname: page.path,
				portrait: async () => {
					asked.push(page.path);
					return '/portrait.jpg';
				},
			});
		}
		expect(asked).toEqual(['/', '/about']);
	});

	it('holds a page to its own path, but serves the 404 page anywhere', async () => {
		await expect(render(PAGES.about, '/blogs')).rejects.toThrow(
			'/blogs was given the metadata of /about',
		);
		await expect(render(PAGES.about, '/about.html')).resolves.toBeDefined();
		const lost = await render(PAGES.notFound, '/no/such/page');
		expect(lost).toMatchObject({ noindex: true, canonical: absoluteUrl('/404') });
		expect(lost.jsonLd).toBeUndefined();
	});

	it('keeps only the 404 page out of search results', async () => {
		for (const page of pages) {
			expect((await render(page)).noindex, page.path).toBe(page.path === '/404');
		}
	});
});

describe('headOf: JSON-LD', () => {
	const personId = absoluteUrl('/#person');
	const websiteId = absoluteUrl('/#website');

	const person = {
		'@type': 'Person',
		'@id': personId,
		name: author.name,
		alternateName: author.alternateName,
		url: absoluteUrl('/'),
		image: absoluteUrl('/portrait.jpg'),
		jobTitle: author.jobTitle,
		worksFor: { '@type': 'Organization', name: author.employer.name, url: author.employer.url },
		alumniOf: {
			'@type': 'CollegeOrUniversity',
			name: author.education.school,
			url: author.education.url,
		},
		knowsAbout: author.knowsAbout,
		sameAs,
	};

	const breadcrumbs = (...trail: [name: string, path: string][]) => ({
		'@type': 'BreadcrumbList',
		itemListElement: trail.map(([name, path], index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name,
			item: absoluteUrl(path),
		})),
	});

	const personInBrief = {
		'@type': 'Person',
		'@id': personId,
		name: author.name,
		url: absoluteUrl('/'),
	};

	const jsonLdOf = async (page: PageMeta) => nodes((await render(page)).jsonLd);

	it('publishes the WebSite and the Person on the home page, and no breadcrumbs', async () => {
		expect(await jsonLdOf(PAGES.home)).toEqual([
			{
				'@type': 'WebSite',
				'@id': websiteId,
				url: absoluteUrl('/'),
				name: author.name,
				inLanguage: SITE.locale,
				publisher: personInBrief,
			},
			person,
		]);
	});

	it('publishes the Person as the About page’s main entity', async () => {
		expect(await jsonLdOf(PAGES.about)).toEqual([
			{
				'@type': 'ProfilePage',
				url: absoluteUrl('/about'),
				name: `About ${author.name}`,
				mainEntity: person,
			},
			breadcrumbs(['Home', '/'], ['About', '/about']),
		]);
	});

	it('publishes a Blog as a BlogPosting, modified when it was published unless it was updated', async () => {
		const posting = (id: string, modified: string) => ({
			'@type': 'BlogPosting',
			headline: `Title of ${id}`,
			description: `About ${id}.`,
			url: absoluteUrl(`/blogs/${id}`),
			mainEntityOfPage: absoluteUrl(`/blogs/${id}`),
			image: absoluteUrl(`/og/blogs/${id}.png`),
			articleSection: 'Blogs',
			inLanguage: SITE.locale,
			author: personInBrief,
			publisher: personInBrief,
			isPartOf: {
				'@type': 'WebSite',
				'@id': websiteId,
				name: author.name,
				url: absoluteUrl('/'),
			},
			dateModified: modified,
		});
		expect(await jsonLdOf(pageAt('/blogs/first'))).toEqual([
			{
				...posting('first', '2026-01-01T00:00:00.000Z'),
				keywords: ['Edge computing', 'Security'],
				datePublished: '2026-01-01T00:00:00.000Z',
			},
			breadcrumbs(['Home', '/'], ['Blogs', '/blogs'], ['Title of first', '/blogs/first']),
		]);
		expect((await jsonLdOf(pageAt('/blogs/second')))[0]).toEqual({
			...posting('second', '2026-07-01T00:00:00.000Z'),
			keywords: ['Edge computing'],
			datePublished: '2026-06-01T00:00:00.000Z',
		});
	});

	it('lists every page of the trail in the BreadcrumbList, Home first', async () => {
		expect(await jsonLdOf(pageAt('/tags/security'))).toEqual([
			breadcrumbs(
				['Home', '/'],
				['Blogs', '/blogs'],
				['Tags', '/tags'],
				['Security', '/tags/security'],
			),
		]);
	});

	it('names every node a page points at on that page, as readers of the markup take one page at a time', async () => {
		/** Every object in a JSON-LD value that has an `@id`. */
		const identified = (value: unknown): Record<string, unknown>[] => {
			if (typeof value !== 'object' || value === null) return [];
			const inside = Object.values(value).flatMap(identified);
			return '@id' in value ? [value as Record<string, unknown>, ...inside] : inside;
		};
		for (const page of pages) {
			const found = identified(await jsonLdOf(page));
			const named = new Set(found.filter((node) => node.name).map((node) => node['@id']));
			for (const node of found) expect(named, page.path).toContain(node['@id']);
		}
	});

	it('keeps a value from closing the <script> it is inlined in', async () => {
		const title = 'Closing </script><script>alert(1)</script>';
		const { jsonLd } = await render(blogPage(blogEntry('unsafe', { title })));
		expect(jsonLd).not.toContain('<');
		expect(nodes(jsonLd)[0]).toMatchObject({ headline: title });
	});
});
