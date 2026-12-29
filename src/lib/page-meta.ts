import { absoluteUrl, GLOSSARY_PATH, SITE } from '../config/site.ts';
import { TAGS } from '../config/tags.ts';
import { author, sameAs } from '../data/author.ts';
import { pages } from '../data/profile.ts';
import type { BlogEntry, Blogs } from './blog.ts';
import { BLOGS_PATH, blogPath, pathOf, TAGS_PATH } from './paths.ts';

/**
 * What each page publishes about itself, declared once: the fixed pages in PAGES, and each Blog's and
 * Tag's page through blogPage and tagPage. The head tags, the JSON-LD, the breadcrumb trail and the
 * Cards are all derived from that. No `astro:*` import, so it runs in plain Node.
 */

/** The text on a page's Card: a title, and a name or a job under it. A type, so it can be Astro props. */
export type Card = {
	title: string;
	byline: string;
};

/** A Card's size in pixels: the OG route renders it at this size, and Base declares it in og:image. */
export const CARD_SIZE = { width: 1200, height: 630 } as const;

/** One step of a breadcrumb trail. */
export interface Crumb {
	name: string;
	path: string;
}

/** The structured data a page leads with, before its breadcrumbs. */
type Subject = { kind: 'site' } | { kind: 'profile' } | { kind: 'blog'; blog: BlogEntry };

/** What one page publishes about itself. Only this module makes one. */
export interface PageMeta {
	/** The canonical path: '/', '/about', '/blogs/<id>'. */
	readonly path: string;
	/** Without the site name; undefined on the home page only. */
	readonly title: string | undefined;
	readonly description: string;
	/** Kept out of search results: the 404 page. */
	readonly noindex: boolean;
	/** Its Card's route under /og: 'home', 'blogs', 'blogs/<id>'. Pages may share a Card. */
	readonly cardRoute: string;
	readonly card: Card;
	/** Home first and this page last. A page outside the hierarchy (the 404 page) has only itself. */
	readonly trail: readonly Crumb[];
	/** What its JSON-LD leads with; only headOf reads it. */
	readonly subject: Subject | undefined;
}

type Declaration = {
	path: string;
	title?: string;
	description: string;
	/** The page above it in the trail. Only home and the 404 page have none. */
	parent?: PageMeta;
	noindex?: boolean;
	subject?: Subject;
} & ({ card: Card } | { sharesCardOf: PageMeta });

// The Card's URL scheme: a page's Card is at cardPath(its route), where the OG route
// (src/pages/og/[...route].png.ts) renders it. Home's path is '/', so its route needs a name. Two
// other places write '/og/*': Base's speculation rules, and public/_headers, which has it cached.
const cardRouteOf = (path: string) => (path === '/' ? 'home' : path.slice(1));
const cardPath = (route: string) => `/og/${route}.png`;

function declare(page: Declaration): PageMeta {
	const crumb = { name: page.title ?? 'Home', path: page.path };
	return {
		path: page.path,
		title: page.title,
		description: page.description,
		noindex: page.noindex ?? false,
		cardRoute: 'card' in page ? cardRouteOf(page.path) : page.sharesCardOf.cardRoute,
		card: 'card' in page ? page.card : page.sharesCardOf.card,
		trail: [...(page.parent?.trail ?? []), crumb],
		subject: page.subject,
	};
}

/** Under the Author's own name on a Card, in place of the name again. */
const JOB = `${author.jobTitle}, ${author.employer.name}`;

const home = declare({
	path: '/',
	description: `${author.name} is a software engineer at ${author.employer.name} working on an edge-functions platform across GCP and Azure, identity for internal apps and a shared content platform.`,
	card: { title: author.name, byline: JOB },
	subject: { kind: 'site' },
});

const blogs = declare({
	path: BLOGS_PATH,
	title: 'Blogs',
	// The one description of the Blogs: the Blogs page's meta tags and the RSS channel both use it.
	description:
		'Architecture write-ups on edge platforms, sandboxing untrusted code, identity and Kubernetes: how each system works, its trade-offs and its limits.',
	card: { title: 'Blogs on platform engineering, edge and identity', byline: author.name },
	parent: home,
});

/** The fixed pages. A Blog's page comes from blogPage, a Tag's from tagPage. */
export const PAGES = {
	home,
	blogs,
	tags: declare({
		path: TAGS_PATH,
		title: 'Tags',
		description: 'Every blog, grouped by topic.',
		card: { title: 'Every blog, grouped by topic', byline: author.name },
		parent: blogs,
	}),
	about: declare({
		path: '/about',
		title: 'About',
		description: pages.about.description,
		card: { title: `About ${author.name}`, byline: JOB },
		parent: home,
		subject: { kind: 'profile' },
	}),
	cv: declare({
		path: '/cv',
		title: 'CV',
		description: pages.cv.description,
		card: { title: `CV of ${author.name}`, byline: JOB },
		parent: home,
	}),
	glossary: declare({
		path: GLOSSARY_PATH,
		title: 'Glossary',
		description:
			'What the technical words and short forms on this site mean, each in a line of plain words.',
		card: { title: 'Glossary', byline: author.name },
		parent: home,
	}),
	notFound: declare({
		path: '/404',
		title: 'Page not found',
		description: 'This page doesn’t exist.',
		sharesCardOf: home,
		noindex: true,
	}),
} as const satisfies Record<string, PageMeta>;

/** A Blog's page. */
export function blogPage(blog: BlogEntry): PageMeta {
	const { title, description } = blog.data;
	return declare({
		path: blogPath(blog),
		title,
		description,
		card: { title, byline: author.name },
		parent: blogs,
		subject: { kind: 'blog', blog },
	});
}

/**
 * A Tag's page. Only a TagPage from the Blogs has one, so this page is always built. It sits under
 * the Tags page.
 */
export function tagPage(tag: { path: string; label: string; description: string }): PageMeta {
	return declare({
		path: tag.path,
		title: tag.label,
		description: tag.description,
		card: { title: tag.label, byline: author.name },
		parent: PAGES.tags,
	});
}

/** Every page the site builds: the fixed pages, then each Blog's and each Tag's. */
export function sitePages(blogs: Blogs): PageMeta[] {
	return [...Object.values(PAGES), ...blogs.all.map(blogPage), ...blogs.tags.map(tagPage)];
}

/** The OG route's static paths: each Card once, at `/og/<route>.png`. */
export function cards(blogs: Blogs): { route: string; card: Card }[] {
	const byRoute = new Map(sitePages(blogs).map((page) => [page.cardRoute, page.card]));
	return [...byRoute].map(([route, card]) => ({ route, card }));
}

/** Everything Base writes into <head> for one page. */
interface Head {
	/** <title>: the page title and the site name, or the name and job title on the home page. */
	title: string;
	description: string;
	/** Absolute; also og:url. */
	canonical: string;
	noindex: boolean;
	type: 'website' | 'article' | 'profile';
	/** og:title and og:image:alt: the page title, or the full title on the home page. */
	ogTitle: string;
	/** og:image, absolute. Always one of the Cards the OG route renders. */
	image: string;
	/** On a Blog only: its article:* tags. */
	article: { published: string; modified: string | undefined; author: string } | undefined;
	/** A JSON-LD graph, safe to inline in <script>; undefined when the page has none. */
	jsonLd: string | undefined;
}

/** What only the renderer knows. Base fills this seam from Astro.url and astro:assets. */
interface Rendering {
	/** The URL path the page is rendered at. Every page but 404 must be rendered at its own path. */
	pathname: string;
	/** The portrait's URL. Called only when the structured data shows the Person. */
	portrait: () => Promise<string>;
}

/** The head tags for `page`. Throws if a page other than 404 is rendered at another page's path. */
export async function headOf(page: PageMeta, { pathname, portrait }: Rendering): Promise<Head> {
	// The 404 page is served at whatever path was missing, so it alone isn't held to its own.
	if (page.path !== PAGES.notFound.path && pathOf(pathname) !== page.path) {
		throw new Error(`${pathname} was given the metadata of ${page.path}.`);
	}
	const fullTitle = page.title
		? `${page.title} · ${author.name}`
		: `${author.name} · ${author.jobTitle}`;
	const canonical = absoluteUrl(page.path);
	const image = absoluteUrl(cardPath(page.cardRoute));
	const { lead, type, article } = await subjectHead(page.subject, canonical, image, portrait);
	const nodes = page.trail.length > 1 ? [...lead, breadcrumbs(page.trail)] : lead;

	return {
		title: fullTitle,
		description: page.description,
		canonical,
		noindex: page.noindex,
		type,
		ogTitle: page.title ?? fullTitle,
		image,
		article,
		jsonLd: nodes.length > 0 ? graph(...nodes) : undefined,
	};
}

/** What a page's subject puts in its head: the JSON-LD it leads with, og:type, and article:*. */
async function subjectHead(
	subject: Subject | undefined,
	canonical: string,
	image: string,
	portrait: Rendering['portrait'],
): Promise<{ lead: Thing[]; type: Head['type']; article: Head['article'] }> {
	switch (subject?.kind) {
		case 'site':
			return { lead: [website(), person(await portrait())], type: 'website', article: undefined };
		case 'profile':
			return {
				lead: [profilePage(canonical, await portrait())],
				type: 'profile',
				article: undefined,
			};
		case 'blog': {
			const blog = subject.blog.data;
			return {
				lead: [blogPosting(blog, canonical, image)],
				type: 'article',
				article: {
					published: blog.published.toISOString(),
					modified: blog.updated?.toISOString(),
					author: absoluteUrl(PAGES.about.path),
				},
			};
		}
		case undefined:
			return { lead: [], type: 'website', article: undefined };
	}
}

/*
 * The JSON-LD: schema.org structured data, which only headOf publishes. Every page's nodes are
 * about one Person and one WebSite, each known by its @id. A page that points at either names it
 * there too, as readers of the markup, Google's among them, take one page at a time.
 */

/** One schema.org node. */
type Thing = Record<string, unknown>;

/** The Person in brief, for a node that points at them. `person` gives the rest. */
const personRef: Thing = {
	'@type': 'Person',
	'@id': absoluteUrl('/#person'),
	name: author.name,
	url: absoluteUrl('/'),
};

/** The WebSite in brief. `website` gives the rest. */
const websiteRef: Thing = {
	'@type': 'WebSite',
	'@id': absoluteUrl('/#website'),
	name: author.name,
	url: absoluteUrl('/'),
};

function person(imageUrl: string): Thing {
	return {
		...personRef,
		alternateName: author.alternateName,
		image: absoluteUrl(imageUrl),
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
}

function website(): Thing {
	return { ...websiteRef, inLanguage: SITE.locale, publisher: personRef };
}

/** The about page: the Person, as the page's main entity. */
function profilePage(url: string, imageUrl: string): Thing {
	return {
		'@type': 'ProfilePage',
		url,
		name: `About ${author.name}`,
		mainEntity: person(imageUrl),
	};
}

function breadcrumbs(items: readonly Crumb[]): Thing {
	return {
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: item.name,
			item: absoluteUrl(item.path),
		})),
	};
}

/** A Blog at `url`, whose Card is at `image`; both absolute. */
function blogPosting(blog: BlogEntry['data'], url: string, image: string): Thing {
	const { title, description, published, updated, tags } = blog;
	return {
		'@type': 'BlogPosting',
		keywords: tags.map((tag) => TAGS[tag].label),
		headline: title,
		description,
		url,
		mainEntityOfPage: url,
		image,
		datePublished: published.toISOString(),
		dateModified: (updated ?? published).toISOString(),
		articleSection: 'Blogs',
		inLanguage: SITE.locale,
		author: personRef,
		publisher: personRef,
		isPartOf: websiteRef,
	};
}

function graph(...nodes: Thing[]): string {
	// Escape "<" so a value can never close the surrounding <script> element.
	return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(
		/</g,
		'\\u003c',
	);
}
